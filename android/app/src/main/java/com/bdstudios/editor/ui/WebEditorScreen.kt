package com.bdstudios.editor.ui

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.io.OutputStream

private const val LOCAL_WEB_HOST = "appassets.androidplatform.net"
private const val LOCAL_WEB_ORIGIN = "https://$LOCAL_WEB_HOST"
private const val JS_BRIDGE_NAME = "BDStudiosAndroid"

@Composable
fun BundledWebScreen(
    startPath: String,
    onBack: () -> Unit
) {
    val startUrl = remember(startPath) {
        "$LOCAL_WEB_ORIGIN/${startPath.trimStart('/')}"
    }
    val currentOnBack by rememberUpdatedState(onBack)
    var webView by remember { mutableStateOf<WebView?>(null) }
    var pendingFileCallback by remember { mutableStateOf<ValueCallback<Array<Uri>>?>(null) }
    var isLoading by remember { mutableStateOf(true) }
    var loadProgress by remember { mutableIntStateOf(0) }
    var loadError by remember { mutableStateOf<String?>(null) }
    var downloadStatus by remember { mutableStateOf<String?>(null) }

    val filePicker = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val callback = pendingFileCallback
        pendingFileCallback = null
        callback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data))
    }

    BackHandler(enabled = true) {
        val view = webView
        if (view?.canGoBack() == true) view.goBack() else currentOnBack()
    }

    DisposableEffect(webView) {
        onDispose {
            pendingFileCallback?.onReceiveValue(null)
            pendingFileCallback = null
            webView?.apply {
                stopLoading()
                removeJavascriptInterface(JS_BRIDGE_NAME)
                webChromeClient = null
                destroy()
            }
            webView = null
        }
    }

    Box(modifier = Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        AndroidView(
            modifier = Modifier.fillMaxSize(),
            factory = { viewContext ->
                val assetLoader = createBundledAssetLoader(viewContext)
                WebView(viewContext).apply {
                    webView = this
                    setBackgroundColor(android.graphics.Color.rgb(8, 8, 10))
                    settings.apply {
                        javaScriptEnabled = true
                        domStorageEnabled = true
                        allowFileAccess = false
                        allowContentAccess = true
                        javaScriptCanOpenWindowsAutomatically = false
                        setSupportMultipleWindows(false)
                        mediaPlaybackRequiresUserGesture = false
                        mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) safeBrowsingEnabled = true
                    }
                    CookieManager.getInstance().setAcceptThirdPartyCookies(this, false)
                    addJavascriptInterface(
                        WebEditorBridge(
                            context = viewContext,
                            webView = this,
                            onStatus = { message -> downloadStatus = message },
                            onExit = { currentOnBack() }
                        ),
                        JS_BRIDGE_NAME
                    )

                    webChromeClient = object : WebChromeClient() {
                        override fun onProgressChanged(view: WebView?, newProgress: Int) {
                            loadProgress = newProgress.coerceIn(0, 100)
                            isLoading = newProgress < 100
                        }

                        override fun onConsoleMessage(message: android.webkit.ConsoleMessage): Boolean {
                            if (message.messageLevel() == android.webkit.ConsoleMessage.MessageLevel.ERROR &&
                                message.sourceId().contains(LOCAL_WEB_HOST)
                            ) {
                                val detail = "${message.message()} (${message.sourceId().substringAfter(LOCAL_WEB_HOST)}:${message.lineNumber()})"
                                webView?.post {
                                    if (loadError == null) {
                                        loadError = "Kesalahan JavaScript: ${detail.take(260)}"
                                        isLoading = false
                                    }
                                }
                            }
                            return true
                        }

                        override fun onShowFileChooser(
                            webView: WebView?,
                            filePathCallback: ValueCallback<Array<Uri>>?,
                            fileChooserParams: FileChooserParams?
                        ): Boolean {
                            pendingFileCallback?.onReceiveValue(null)
                            if (filePathCallback == null || fileChooserParams == null) return false
                            pendingFileCallback = filePathCallback
                            return try {
                                filePicker.launch(fileChooserParams.createIntent())
                                true
                            } catch (_: Exception) {
                                pendingFileCallback = null
                                filePathCallback.onReceiveValue(null)
                                false
                            }
                        }
                    }

                    webViewClient = object : WebViewClient() {
                        override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? {
                            val uri = request?.url ?: return null
                            if (uri.scheme == "https" && uri.host.equals(LOCAL_WEB_HOST, ignoreCase = true)) {
                                return assetLoader.shouldInterceptRequest(uri) ?: localNotFoundResponse()
                            }
                            if (uri.scheme == "http" || uri.scheme == "https") return blockedNetworkResponse()
                            return null
                        }

                        override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                            val uri = request?.url ?: return false
                            if (uri.scheme == "https" && uri.host.equals(LOCAL_WEB_HOST, ignoreCase = true)) {
                                if (uri.path.isNullOrEmpty() || uri.path == "/") {
                                    currentOnBack()
                                    return true
                                }
                                return false
                            }
                            if (uri.scheme == "http" || uri.scheme == "https" || uri.scheme == "mailto" || uri.scheme == "tel") {
                                runCatching { viewContext.startActivity(Intent(Intent.ACTION_VIEW, uri)) }
                                return true
                            }
                            return true
                        }

                        override fun onReceivedHttpError(
                            view: WebView?,
                            request: WebResourceRequest?,
                            errorResponse: WebResourceResponse?
                        ) {
                            val uri = request?.url ?: return
                            val status = errorResponse?.statusCode ?: return
                            if (uri.host.equals(LOCAL_WEB_HOST, ignoreCase = true) &&
                                uri.path.orEmpty().startsWith("/_next/") && status >= 400
                            ) {
                                view?.post {
                                    if (loadError == null) {
                                        loadError = "Aset Editor gagal dimuat (HTTP $status): ${uri.path}"
                                        isLoading = false
                                    }
                                }
                            }
                        }

                        override fun onPageStarted(view: WebView?, url: String?, favicon: android.graphics.Bitmap?) {
                            isLoading = true
                            loadError = null
                        }

                        override fun onPageFinished(view: WebView?, url: String?) {
                            isLoading = false
                            loadProgress = 100
                            installWebPageHooks(view)
                        }

                        @Suppress("DEPRECATION")
                        override fun onReceivedError(view: WebView?, errorCode: Int, description: String?, failingUrl: String?) {
                            if (failingUrl == view?.url) {
                                loadError = description ?: "Halaman lokal tidak dapat dimuat"
                                isLoading = false
                            }
                        }

                        override fun onReceivedError(view: WebView?, request: WebResourceRequest?, error: WebResourceError?) {
                            if (request?.isForMainFrame == true) {
                                loadError = error?.description?.toString() ?: "Halaman lokal tidak dapat dimuat"
                                isLoading = false
                            }
                        }
                    }

                    setDownloadListener { url, _, contentDisposition, mimeType, _ ->
                        if (url.startsWith("blob:", ignoreCase = true)) {
                            // Normal export clicks are handled by the JS bridge; keep a WebView fallback.
                            val fallbackName = contentDisposition?.substringAfter("filename=")?.trim('"')
                                ?.takeIf { it.isNotBlank() } ?: "bd-studios-export"
                            evaluateJavascript(
                                WebEditorBridge.blobDownloadScript(url, fallbackName, mimeType ?: "application/octet-stream"),
                                null
                            )
                        }
                    }
                    loadUrl(startUrl)
                }
            },
            update = { view ->
                view.setBackgroundColor(android.graphics.Color.rgb(8, 8, 10))
                if (view.url == null) view.loadUrl(startUrl)
            }
        )

        if (isLoading && loadError == null) {
            LinearProgressIndicator(
                progress = { loadProgress / 100f },
                modifier = Modifier.fillMaxWidth().align(Alignment.TopCenter)
            )
        }

        if (loadError != null) {
            Column(
                modifier = Modifier.align(Alignment.Center).padding(28.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text("Halaman BD Studios tidak dapat dimuat", style = MaterialTheme.typography.titleMedium)
                Text(loadError.orEmpty(), textAlign = TextAlign.Center, style = MaterialTheme.typography.bodySmall)
                Button(onClick = {
                    loadError = null
                    isLoading = true
                    loadProgress = 0
                    webView?.loadUrl(startUrl)
                }) { Text("Coba lagi") }
                TextButton(onClick = onBack) { Text("Kembali ke aplikasi") }
            }
        }

        downloadStatus?.let { message ->
            androidx.compose.material3.Surface(
                modifier = Modifier.align(Alignment.BottomCenter).fillMaxWidth().padding(12.dp),
                color = MaterialTheme.colorScheme.surface,
                shadowElevation = 6.dp,
                shape = MaterialTheme.shapes.medium
            ) {
                TextButton(onClick = { downloadStatus = null }) {
                    Text(message, modifier = Modifier.fillMaxWidth(), textAlign = TextAlign.Center)
                }
            }
        }
    }
}

private fun createBundledAssetLoader(context: Context): WebViewAssetLoader = WebViewAssetLoader.Builder()
    .setDomain(LOCAL_WEB_HOST)
    .addPathHandler("/", WebViewAssetLoader.PathHandler { requestedPath ->
        val packagedFile = WebAssetRoutes.candidatePaths(requestedPath).firstNotNullOfOrNull { relativePath ->
            runCatching { relativePath to context.assets.open("web/$relativePath") }.getOrNull()
        } ?: return@PathHandler localNotFoundResponse()
        val (relativePath, stream) = packagedFile
        val headers = mapOf(
            "Cache-Control" to "no-store",
            "Cross-Origin-Opener-Policy" to "same-origin",
            "Cross-Origin-Embedder-Policy" to "require-corp",
            "Cross-Origin-Resource-Policy" to "same-origin",
            "Access-Control-Allow-Origin" to "https://$LOCAL_WEB_HOST"
        )
        WebResourceResponse(
            WebAssetRoutes.mimeType(relativePath),
            WebAssetRoutes.textEncoding(relativePath),
            200,
            "OK",
            headers,
            stream
        )
    })
    .build()

private fun localNotFoundResponse() = WebResourceResponse(
    "text/plain",
    "UTF-8",
    404,
    "Not Found",
    mapOf("Cache-Control" to "no-store"),
    ByteArrayInputStream("Bundled editor asset not found".toByteArray())
)

private fun blockedNetworkResponse() = WebResourceResponse(
    "text/plain",
    "UTF-8",
    403,
    "Blocked",
    mapOf("Cache-Control" to "no-store"),
    ByteArrayInputStream(ByteArray(0))
)

private fun installWebPageHooks(webView: WebView?) {
    val script = """
        (function() {
          if (window.__bdStudiosWebViewHooks) return;
          window.__bdStudiosWebViewHooks = true;
          document.addEventListener('click', function(event) {
            var node = event.target;
            if (node && node.nodeType !== 1) node = node.parentElement;
            var anchor = node && node.closest ? node.closest('a') : null;
            if (!anchor) return;
            try {
              var target = new URL(anchor.href, location.href);
              if (target.origin === location.origin && (target.pathname === '/' || target.pathname === '')) {
                event.preventDefault();
                event.stopImmediatePropagation();
                window.$JS_BRIDGE_NAME.openNativeHome();
                return;
              }
            } catch (_) {}
            if (anchor.hasAttribute('download') && anchor.href.indexOf('blob:') === 0) {
              event.preventDefault();
              event.stopImmediatePropagation();
              window.$JS_BRIDGE_NAME.downloadBlob(anchor.href, anchor.download || 'bd-studios-export', 'application/octet-stream');
            }
          }, true);
        })();
    """.trimIndent()
    webView?.evaluateJavascript(script, null)
}

private class WebEditorBridge(
    private val context: Context,
    private val webView: WebView,
    private val onStatus: (String) -> Unit,
    private val onExit: () -> Unit
) {
    private var output: OutputStream? = null
    private var destinationUri: Uri? = null
    private var legacyFile: File? = null
    private var pendingName = ""
    private var pendingMime = "application/octet-stream"

    @JavascriptInterface
    fun openNativeHome() {
        webView.post { onExit() }
    }

    @JavascriptInterface
    @Synchronized
    fun beginSave(fileName: String, mimeType: String): Boolean {
        cancelSaveLocked()
        return runCatching {
            pendingName = safeFileName(fileName)
            pendingMime = mimeType.takeIf { it.contains('/') } ?: "application/octet-stream"
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val values = android.content.ContentValues().apply {
                    put(MediaStore.MediaColumns.DISPLAY_NAME, pendingName)
                    put(MediaStore.MediaColumns.MIME_TYPE, pendingMime)
                    put(MediaStore.MediaColumns.RELATIVE_PATH, "${Environment.DIRECTORY_DOWNLOADS}/BD Studios")
                    put(MediaStore.MediaColumns.IS_PENDING, 1)
                }
                destinationUri = context.contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                    ?: throw IllegalStateException("Tidak dapat membuat file pada folder Download")
                output = context.contentResolver.openOutputStream(destinationUri!!, "w")
                    ?: throw IllegalStateException("Tidak dapat membuka file untuk ditulis")
            } else {
                val folder = File(context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "BD Studios").apply { mkdirs() }
                legacyFile = File(folder, pendingName)
                output = legacyFile!!.outputStream()
            }
            true
        }.getOrElse {
            cancelSaveLocked()
            false
        }
    }

    @JavascriptInterface
    @Synchronized
    fun writeChunk(base64: String): Boolean = runCatching {
        val bytes = Base64.decode(base64, Base64.DEFAULT)
        output?.write(bytes) ?: throw IllegalStateException("Tujuan unduhan belum dibuka")
        true
    }.getOrDefault(false)

    @JavascriptInterface
    @Synchronized
    fun finishSave(): String {
        output?.flush()
        output?.close()
        output = null
        val location = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val uri = destinationUri ?: throw IllegalStateException("File ekspor tidak ditemukan")
            val values = android.content.ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }
            context.contentResolver.update(uri, values, null, null)
            "Download/BD Studios/$pendingName"
        } else {
            "Android/data/${context.packageName}/files/Download/BD Studios/$pendingName"
        }
        destinationUri = null
        legacyFile = null
        return location
    }

    @JavascriptInterface
    @Synchronized
    fun cancelSave() {
        cancelSaveLocked()
    }

    @JavascriptInterface
    fun reportStatus(message: String) {
        webView.post { onStatus(message.take(220)) }
    }

    @JavascriptInterface
    fun downloadBlob(blobUrl: String, fileName: String, mimeType: String) {
        if (!blobUrl.startsWith("blob:", ignoreCase = true)) return
        val script = blobDownloadScript(blobUrl, fileName, mimeType)
        webView.post { webView.evaluateJavascript(script, null) }
    }

    @Synchronized
    private fun cancelSaveLocked() {
        runCatching { output?.close() }
        output = null
        destinationUri?.let { runCatching { context.contentResolver.delete(it, null, null) } }
        destinationUri = null
        legacyFile?.let { runCatching { it.delete() } }
        legacyFile = null
    }

    companion object {
        fun blobDownloadScript(blobUrl: String, fileName: String, mimeType: String): String {
            val urlJs = JSONObject.quote(blobUrl)
            val nameJs = JSONObject.quote(safeFileName(fileName))
            val mimeJs = JSONObject.quote(mimeType.ifBlank { "application/octet-stream" })
            return """
                (async function() {
                  const native = window.$JS_BRIDGE_NAME;
                  try {
                    const response = await fetch($urlJs);
                    if (!response.ok) throw new Error('Hasil ekspor tidak dapat dibaca');
                    const blob = await response.blob();
                    const name = $nameJs;
                    if (!native.beginSave(name, blob.type || $mimeJs)) throw new Error('Folder Download tidak dapat digunakan');
                    const reader = blob.stream().getReader();
                    while (true) {
                      const part = await reader.read();
                      if (part.done) break;
                      const bytes = part.value;
                      const blockSize = 96 * 1024;
                      for (let offset = 0; offset < bytes.length; offset += blockSize) {
                        const block = bytes.subarray(offset, Math.min(offset + blockSize, bytes.length));
                        let binary = '';
                        for (let i = 0; i < block.length; i++) binary += String.fromCharCode(block[i]);
                        if (!native.writeChunk(btoa(binary))) throw new Error('Penulisan file terhenti');
                      }
                    }
                    const savedAt = native.finishSave();
                    native.reportStatus('Tersimpan di ' + savedAt);
                  } catch (error) {
                    native.cancelSave();
                    native.reportStatus('Gagal menyimpan hasil: ' + (error && error.message ? error.message : 'kesalahan tidak diketahui'));
                  }
                })();
            """.trimIndent()
        }

        private fun safeFileName(input: String): String {
            val leaf = input.substringAfterLast('/').substringAfterLast('\\')
            val safe = leaf.replace(Regex("[^A-Za-z0-9._ -]"), "_").trim().take(120)
            return safe.ifBlank { "bd-studios-export" }
        }
    }
}
