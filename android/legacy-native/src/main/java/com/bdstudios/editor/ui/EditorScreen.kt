package com.bdstudios.editor.ui

import android.app.Activity
import android.content.ContentValues
import android.content.Context
import android.content.ContextWrapper
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Checkbox
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.util.UnstableApi
import androidx.media3.transformer.CompositionPlayer
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import androidx.media3.transformer.Composition
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.Transformer
import com.bdstudios.editor.media.AnimationPreset
import com.bdstudios.editor.media.ClipAsset
import com.bdstudios.editor.media.EditSettings
import com.bdstudios.editor.media.ImportedAudio
import com.bdstudios.editor.media.ProjectFilter
import com.bdstudios.editor.media.ProjectRatio
import com.bdstudios.editor.media.ProjectStore
import com.bdstudios.editor.media.buildProjectComposition
import com.bdstudios.editor.media.readAudioAsset
import com.bdstudios.editor.media.readClipAsset
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream

private val Accent = Color(0xFFB76CFF)
private val Cyan = Color(0xFF70D6FF)
private val SurfaceDark = Color(0xFF15151A)
private val Ink = Color(0xFF08080A)

private val editorTools = listOf(
    "Trim", "Musik", "Filter", "Animasi", "Teks", "Overlay", "Kecepatan", "Subtitle",
    "Peningkat HD", "Latar Belakang", "Volume", "Playback", "Mirror", "Potong"
)

private fun toolLabel(key: String, isEnglish: Boolean): String = if (!isEnglish) key else when (key) {
    "Musik" -> "Music"
    "Animasi" -> "Animation"
    "Teks" -> "Text"
    "Kecepatan" -> "Speed"
    "Peningkat HD" -> "HD Enhance"
    "Latar Belakang" -> "Background"
    "Potong" -> "Crop"
    else -> key
}

@Composable
fun EditorScreen(
    isDark: Boolean,
    isEnglish: Boolean,
    card: Color,
    foreground: Color,
    muted: Color,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val clips = remember { mutableStateListOf<ClipAsset>() }
    var selectedId by rememberSaveable { mutableStateOf<String?>(null) }
    var music by remember { mutableStateOf<ImportedAudio?>(null) }
    var settings by remember { mutableStateOf(EditSettings()) }
    var activeTool by rememberSaveable { mutableStateOf<String?>(null) }
    var replaceId by remember { mutableStateOf<String?>(null) }
    var projectLoaded by remember { mutableStateOf(false) }
    var exportDialog by remember { mutableStateOf(false) }
    var exportHeight by remember { mutableIntStateOf(720) }
    var isExporting by remember { mutableStateOf(false) }
    var exportMessage by remember { mutableStateOf<String?>(null) }
    var exportError by remember { mutableStateOf<String?>(null) }
    var exportedUri by remember { mutableStateOf<Uri?>(null) }
    var isFullscreen by remember { mutableStateOf(false) }
    var activeTransformer by remember { mutableStateOf<Transformer?>(null) }
    var exportEnhance by remember { mutableStateOf(false) }
    val selectedIndex = clips.indexOfFirst { it.id == selectedId }
    val selectedClip = clips.getOrNull(selectedIndex)

    LaunchedEffect(Unit) {
        ProjectStore.load(context)?.let { stored ->
            clips.clear()
            clips.addAll(stored.clips)
            music = stored.music
            settings = stored.settings
            selectedId = stored.clips.firstOrNull()?.id
        }
        projectLoaded = true
    }
    LaunchedEffect(projectLoaded, clips.toList(), music, settings) {
        if (projectLoaded) ProjectStore.save(context, clips.toList(), music, settings)
    }

    val multiMediaPicker = rememberLauncherForActivityResult(
        ActivityResultContracts.PickMultipleVisualMedia()
    ) { uris ->
        if (uris.isNotEmpty()) {
            scope.launch {
                val imported = uris.mapNotNull { uri ->
                    keepUriPermission(context, uri)
                    runCatching { readClipAsset(context, uri) }.getOrNull()
                }
                if (imported.isNotEmpty()) {
                    val insertionIndex = if (selectedIndex >= 0) selectedIndex + 1 else clips.size
                    clips.addAll(insertionIndex.coerceIn(0, clips.size), imported)
                    selectedId = imported.first().id
                    exportError = null
                }
            }
        }
    }
    val singleMediaPicker = rememberLauncherForActivityResult(
        ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) {
            scope.launch {
                keepUriPermission(context, uri)
                val replacement = runCatching { readClipAsset(context, uri) }.getOrNull()
                if (replacement != null) {
                    val targetIndex = clips.indexOfFirst { it.id == replaceId }
                    if (targetIndex >= 0) clips[targetIndex] = clips[targetIndex].copy(
                        uri = replacement.uri,
                        title = replacement.title,
                        isImage = replacement.isImage,
                        durationMs = replacement.durationMs,
                        trimStartMs = 0L,
                        trimEndMs = replacement.durationMs,
                        sourceWidth = replacement.sourceWidth,
                        sourceHeight = replacement.sourceHeight
                    ) else {
                        clips.add(replacement)
                        selectedId = replacement.id
                    }
                }
                replaceId = null
            }
        } else replaceId = null
    }
    val audioPicker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        if (uri != null) {
            scope.launch {
                keepUriPermission(context, uri)
                music = runCatching { readAudioAsset(context, uri) }.getOrNull()
            }
        }
    }
    val imagePicker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        if (uri != null) {
            keepUriPermission(context, uri)
            settings = if (activeTool == "Overlay") settings.copy(overlayImage = uri)
            else settings.copy(backgroundImage = uri)
        }
    }

    val composition = remember(clips.toList(), music, settings) {
        if (clips.isEmpty()) null else runCatching {
            buildProjectComposition(clips.toList(), music, settings, context = context, includeBackground = false)
        }.getOrNull()
    }

    DisposableEffect(isExporting) {
        val activity = context.findActivity()
        if (isExporting) activity?.window?.addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        onDispose {
            if (isExporting) activity?.window?.clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(if (isDark) Ink else Color(0xFFF8F7FB))
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Button(
                onClick = onBack,
                colors = ButtonDefaults.buttonColors(containerColor = card, contentColor = foreground),
                shape = RoundedCornerShape(14.dp)
            ) { Text(if (isEnglish) "‹  Back" else "‹  Kembali", fontWeight = FontWeight.SemiBold) }
            Text("Editor", color = foreground, fontWeight = FontWeight.Bold, fontSize = 18.sp)
            Button(
                onClick = {
                    exportHeight = settings.outputHeight
                    exportDialog = true
                },
                enabled = clips.isNotEmpty() && !isExporting,
                colors = ButtonDefaults.buttonColors(containerColor = Accent, contentColor = Color.White),
                shape = RoundedCornerShape(14.dp)
            ) { Text(if (isEnglish) "EXPORT" else "EKSPOR", fontWeight = FontWeight.Bold) }
        }

        Column(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 12.dp)
        ) {
            PreviewPanel(
                playerComposition = composition,
                ratio = settings.ratio,
                isDark = isDark,
                clipsEmpty = clips.isEmpty(),
                isFullscreen = isFullscreen,
                onFullscreen = { isFullscreen = true },
                onExitFullscreen = { isFullscreen = false }
            )
            Spacer(Modifier.height(12.dp))
            TimelinePanel(
                clips = clips,
                selectedId = selectedId,
                card = card,
                foreground = foreground,
                muted = muted,
                isEnglish = isEnglish,
                onSelect = { selectedId = it },
                onAddMedia = {
                    multiMediaPicker.launch(
                        PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageAndVideo)
                    )
                },
                onReplace = {
                    if (selectedClip != null) {
                        replaceId = selectedClip.id
                        singleMediaPicker.launch(
                            PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageAndVideo)
                        )
                    }
                },
                onDelete = {
                    if (selectedIndex >= 0) {
                        clips.removeAt(selectedIndex)
                        selectedId = clips.getOrNull((selectedIndex - 1).coerceAtLeast(0))?.id
                    }
                },
                onClear = {
                    clips.clear()
                    music = null
                    selectedId = null
                }
            )
            Spacer(Modifier.height(12.dp))
            ToolBar(
                activeTool = activeTool,
                card = card,
                foreground = foreground,
                isEnglish = isEnglish,
                onToggle = { activeTool = if (activeTool == it) null else it }
            )
            activeTool?.let { tool ->
                Spacer(Modifier.height(10.dp))
                ToolPanel(
                    tool = tool,
                    selectedClip = selectedClip,
                    settings = settings,
                    music = music,
                    card = card,
                    foreground = foreground,
                    muted = muted,
                    isDark = isDark,
                    isEnglish = isEnglish,
                    onClip = { updated ->
                        val index = clips.indexOfFirst { it.id == updated.id }
                        if (index >= 0) clips[index] = updated
                    },
                    onPickImage = { imagePicker.launch("image/*") },
                    onSettings = { settings = it },
                    onMusic = { audioPicker.launch("audio/*") },
                    onRemoveMusic = { music = null },
                    onTrim = { updated ->
                        if (selectedIndex >= 0) clips[selectedIndex] = updated
                    }
                )
            }
            Spacer(Modifier.height(14.dp))
            ExportHint(card = card, foreground = foreground, muted = muted, isEnglish = isEnglish)
            Spacer(Modifier.height(18.dp))
        }
    }

    if (exportDialog) {
        ExportDialog(
            outputHeight = exportHeight,
            enhanceOnExport = exportEnhance,
            isExporting = isExporting,
            foreground = foreground,
            onHeight = { exportHeight = it },
            onEnhanceOnExport = { exportEnhance = it },
            onDismiss = { if (!isExporting) exportDialog = false },
            onStart = {
                val currentComposition = composition
                if (currentComposition == null) {
                    exportError = "Tambahkan gambar atau video terlebih dahulu."
                } else {
                    settings = settings.copy(outputHeight = exportHeight)
                    val exportComposition = runCatching {
                        buildProjectComposition(
                            clips.toList(), music,
                            settings.copy(outputHeight = exportHeight, enhanceOnExport = exportEnhance),
                            context = context,
                            includeEnhancement = exportEnhance
                        )
                    }.getOrElse {
                        exportError = it.message ?: "Komposisi tidak dapat disiapkan."
                        null
                    }
                    if (exportComposition != null) {
                        exportDialog = false
                        exportError = null
                        exportMessage = null
                        exportedUri = null
                        isExporting = true
                        val outputFile = File(context.cacheDir, "bd-studios-${System.currentTimeMillis()}.mp4")
                        val transformer = Transformer.Builder(context)
                            .setVideoMimeType(MimeTypes.VIDEO_H264)
                            .setAudioMimeType(MimeTypes.AUDIO_AAC)
                            .addListener(object : Transformer.Listener {
                                override fun onCompleted(composition: Composition, exportResult: ExportResult) {
                                    scope.launch {
                                        val saved = withContext(Dispatchers.IO) {
                                            saveExportToGallery(context, outputFile)
                                        }
                                        activeTransformer = null
                                        isExporting = false
                                        if (saved != null) {
                                            outputFile.delete()
                                            exportedUri = saved
                                            val location = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) "Movies/BD Studios" else "penyimpanan video aplikasi"
                                            exportMessage = "Ekspor selesai. Video tersimpan di $location. Segera DOWNLOAD hasil video karena tidak tersimpan di SERVER. Pastikan layar tetap menyala selama proses rendering berlangsung."
                                        } else {
                                            exportError = "Ekspor selesai, tetapi penyimpanan ke galeri gagal. File sementara: ${outputFile.absolutePath}"
                                        }
                                    }
                                }

                                override fun onError(
                                    composition: Composition,
                                    exportResult: ExportResult,
                                    exportException: ExportException
                                ) {
                                    outputFile.delete()
                                    activeTransformer = null
                                    isExporting = false
                                    exportError = "Ekspor gagal: ${exportException.message ?: "format media tidak didukung"}"
                                }
                            })
                            .build()
                        activeTransformer = transformer
                        runCatching { transformer.start(exportComposition, outputFile.absolutePath) }
                            .onFailure {
                                activeTransformer = null
                                isExporting = false
                                exportError = "Tidak dapat memulai ekspor: ${it.message}"
                            }
                    }
                }
            },
            onCancelExport = {
                activeTransformer?.cancel()
                isExporting = false
                exportDialog = false
            }
        )
    }

    if (isExporting) {
        AlertDialog(
            onDismissRequest = { },
            confirmButton = {
                TextButton(onClick = {
                    activeTransformer?.cancel()
                    isExporting = false
                }) { Text("Batalkan") }
            },
            title = { Text("Mengekspor video") },
            text = {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    CircularProgressIndicator(color = Accent)
                    Spacer(Modifier.height(12.dp))
                    Text("Layar dijaga tetap menyala selama proses ini.")
                }
            }
        )
    }

    if (exportMessage != null) {
        AlertDialog(
            onDismissRequest = { exportMessage = null },
            confirmButton = { TextButton(onClick = { exportMessage = null }) { Text("Selesai") } },
            title = { Text("Video siap") },
            text = { Text(exportMessage.orEmpty()) }
        )
    }

    if (exportError != null) {
        AlertDialog(
            onDismissRequest = { exportError = null },
            confirmButton = { TextButton(onClick = { exportError = null }) { Text("Tutup") } },
            title = { Text("Pemberitahuan") },
            text = { Text(exportError.orEmpty()) }
        )
    }
}

@Composable
@OptIn(UnstableApi::class)
private fun PreviewPanel(
    playerComposition: Composition?,
    ratio: ProjectRatio,
    isDark: Boolean,
    clipsEmpty: Boolean,
    isFullscreen: Boolean,
    onFullscreen: () -> Unit,
    onExitFullscreen: () -> Unit
) {
    val context = LocalContext.current
    val previewAspectRatio = ratio.width?.toFloat()?.div(ratio.height?.toFloat() ?: 1f) ?: (16f / 9f)
    val player = remember { CompositionPlayer.Builder(context).build() }
    LaunchedEffect(playerComposition) {
        if (playerComposition != null) {
            runCatching { player.setComposition(playerComposition) }
            player.playWhenReady = false
            player.prepare()
        } else {
            player.pause()
        }
    }
    DisposableEffect(player) {
        onDispose { player.release() }
    }
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .height(230.dp)
            .clip(RoundedCornerShape(18.dp))
            .background(if (isDark) Color.Black else Color(0xFFE5E3E9)),
        contentAlignment = Alignment.Center
    ) {
        Surface(
            modifier = Modifier.aspectRatio(previewAspectRatio),
            color = Color.Black,
            shape = RoundedCornerShape(16.dp)
        ) {
            Box(Modifier.fillMaxSize()) {
                if (clipsEmpty || isFullscreen) {
                    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        Text(
                            if (clipsEmpty) "Tambahkan gambar atau video untuk mulai" else "",
                            color = Color.White
                        )
                    }
                } else {
                    AndroidView(
                        modifier = Modifier.fillMaxSize(),
                        factory = { viewContext ->
                            PlayerView(viewContext).apply {
                                this.player = player
                                useController = true
                                resizeMode = AspectRatioFrameLayout.RESIZE_MODE_FIT
                                setShowBuffering(PlayerView.SHOW_BUFFERING_WHEN_PLAYING)
                            }
                        },
                        update = { it.player = player }
                    )
                }
            }
        }
        TextButton(
            onClick = if (isFullscreen) onExitFullscreen else onFullscreen,
            modifier = Modifier.align(Alignment.TopEnd)
        ) { Text(if (isFullscreen) "Tutup layar penuh" else "Layar penuh", color = Color.White) }
    }
    if (isFullscreen) {
        Dialog(
            onDismissRequest = onExitFullscreen,
            properties = DialogProperties(usePlatformDefaultWidth = false)
        ) {
            Surface(Modifier.fillMaxSize(), color = Color.Black) {
                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    AndroidView(
                        modifier = Modifier
                            .aspectRatio(previewAspectRatio),
                        factory = { viewContext ->
                            PlayerView(viewContext).apply {
                                this.player = player
                                useController = true
                                resizeMode = AspectRatioFrameLayout.RESIZE_MODE_FIT
                            }
                        },
                        update = { it.player = player }
                    )
                    TextButton(
                        onClick = onExitFullscreen,
                        modifier = Modifier.align(Alignment.TopEnd).padding(12.dp)
                    ) { Text("Kembali", color = Color.White) }
                }
            }
        }
    }
}

@Composable
private fun TimelinePanel(
    clips: List<ClipAsset>,
    selectedId: String?,
    card: Color,
    foreground: Color,
    muted: Color,
    isEnglish: Boolean,
    onSelect: (String) -> Unit,
    onAddMedia: () -> Unit,
    onReplace: () -> Unit,
    onDelete: () -> Unit,
    onClear: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(card)
            .padding(12.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("TIMELINE", color = foreground, fontWeight = FontWeight.Bold, fontSize = 13.sp)
            Spacer(Modifier.weight(1f))
            Text(formatTime(clips.sumOf { it.effectiveDurationMs }), color = muted, fontSize = 12.sp)
        }
        Spacer(Modifier.height(8.dp))
        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(18.dp)
        ) {
            val spacing = 12.dp.toPx()
            var x = 0f
            while (x < size.width) {
                val major = (x / spacing).toInt() % 5 == 0
                drawLine(
                    color = if (major) Accent.copy(alpha = 0.7f) else muted.copy(alpha = 0.3f),
                    start = androidx.compose.ui.geometry.Offset(x, if (major) 1f else 6f),
                    end = androidx.compose.ui.geometry.Offset(x, size.height),
                    strokeWidth = if (major) 2f else 1f
                )
                x += spacing
            }
        }
        if (clips.isEmpty()) {
            Text(if (isEnglish) "No media added" else "Belum ada media", color = muted, fontSize = 13.sp)
        } else {
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                itemsIndexed(clips, key = { _, item -> item.id }) { index, item ->
                    val selected = item.id == selectedId
                    Column(
                        modifier = Modifier
                            .width((72 + (item.effectiveDurationMs / 600L).toInt().coerceIn(0, 100)).dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(if (selected) Accent.copy(alpha = 0.18f) else Color.Black.copy(alpha = 0.10f))
                            .clickable { onSelect(item.id) }
                            .then(if (selected) Modifier.background(Accent.copy(alpha = 0.12f), RoundedCornerShape(12.dp)) else Modifier)
                            .padding(9.dp)
                    ) {
                        Text(
                            "${index + 1}  ${if (item.isImage) "GAMBAR" else "VIDEO"}",
                            color = if (selected) Accent else Cyan,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Spacer(Modifier.height(5.dp))
                        Text(
                            item.title,
                            color = foreground,
                            fontSize = 12.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(formatTime(item.effectiveDurationMs), color = muted, fontSize = 10.sp)
                    }
                }
            }
        }
        Spacer(Modifier.height(8.dp))
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(7.dp)
        ) {
            SmallAction("+ Media", onAddMedia)
            SmallAction(if (isEnglish) "Replace" else "Ganti", onReplace)
            SmallAction(if (isEnglish) "Delete" else "Hapus", onDelete)
            SmallAction(if (isEnglish) "Clear all" else "Kosongkan", onClear)
        }
    }
}

@Composable
private fun ToolBar(
    activeTool: String?,
    card: Color,
    foreground: Color,
    isEnglish: Boolean,
    onToggle: (String) -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(7.dp)
    ) {
        editorTools.forEach { tool ->
            val selected = activeTool == tool
            Surface(
                modifier = Modifier
                    .width(78.dp)
                    .height(66.dp)
                    .clickable { onToggle(tool) },
                color = if (selected) Accent else card,
                shape = RoundedCornerShape(14.dp),
                border = if (selected) null else BorderStroke(1.dp, Color.White.copy(alpha = 0.08f))
            ) {
                Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
                    Text(tool.take(1).uppercase(), color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 17.sp)
                    Text(toolLabel(tool, isEnglish), color = Color.White, fontSize = 9.sp, maxLines = 1)
                }
            }
        }
    }
}

@Composable
private fun ToolPanel(
    tool: String,
    selectedClip: ClipAsset?,
    settings: EditSettings,
    music: ImportedAudio?,
    card: Color,
    foreground: Color,
    muted: Color,
    isDark: Boolean,
    isEnglish: Boolean,
    onClip: (ClipAsset) -> Unit,
    onPickImage: () -> Unit,
    onSettings: (EditSettings) -> Unit,
    onMusic: () -> Unit,
    onRemoveMusic: () -> Unit,
    onTrim: (ClipAsset) -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(card)
            .padding(14.dp)
    ) {
        Text(toolLabel(tool, isEnglish), color = foreground, fontSize = 16.sp, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(10.dp))
        when (tool) {
            "Trim" -> {
                if (selectedClip == null) FeatureNote("Pilih klip di timeline untuk mengatur trim.", muted)
                else {
                    val duration = selectedClip.durationMs.coerceAtLeast(1_000L)
                    var startValue by remember(selectedClip.id) { mutableFloatStateOf(selectedClip.trimStartMs.toFloat()) }
                    var endValue by remember(selectedClip.id) { mutableFloatStateOf(selectedClip.effectiveEndMs.toFloat()) }
                    Text("Mulai: ${formatTime(startValue.toLong())}", color = foreground)
                    Slider(
                        value = startValue,
                        onValueChange = { value ->
                            startValue = value.coerceIn(0f, (endValue - 500f).coerceAtLeast(0f))
                        },
                        onValueChangeFinished = {
                            onTrim(selectedClip.copy(trimStartMs = startValue.toLong()))
                        },
                        valueRange = 0f..duration.toFloat()
                    )
                    Text("Akhir: ${formatTime(endValue.toLong())}", color = foreground)
                    Slider(
                        value = endValue,
                        onValueChange = { value ->
                            endValue = value.coerceIn(startValue + 500f, duration.toFloat())
                        },
                        onValueChangeFinished = {
                            onTrim(selectedClip.copy(trimStartMs = startValue.toLong(), trimEndMs = endValue.toLong()))
                        },
                        valueRange = 0f..duration.toFloat()
                    )
                    FeatureNote("Potongan klip diterapkan saat ekspor.", muted)
                }
            }
            "Musik" -> {
                Text(music?.let { "Terpilih: ${it.title}" } ?: "Tambahkan musik dari perangkat.", color = muted)
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    SmallAction("Pilih audio", onMusic)
                    if (music != null) SmallAction("Hapus audio", onRemoveMusic)
                }
                FeatureNote("Media3 menyusun musik sebagai jalur audio tambahan; hasil ekspor tetap perlu diuji pada perangkat.", muted)
            }
            "Filter" -> {
                Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    ProjectFilter.entries.forEach { filter ->
                        ChoiceChip(filter.label, settings.filter == filter, foreground) {
                            onSettings(settings.copy(filter = filter))
                        }
                    }
                }
                FeatureNote("Filter normal, hitam-putih, dan negatif diterapkan pada pipeline ekspor Media3.", muted)
            }
            "Mirror" -> {
                ChoiceChip(if (settings.mirror) "Mirror aktif" else "Mirror nonaktif", settings.mirror, foreground) {
                    onSettings(settings.copy(mirror = !settings.mirror))
                }
                FeatureNote("Pencerminan horizontal diterapkan saat ekspor.", muted)
            }
            "Latar Belakang", "Potong" -> {
                Text(if (tool == "Potong") "Rasio crop/framing" else "Rasio output video", color = foreground)
                Spacer(Modifier.height(7.dp))
                RatioGrid(settings.ratio, foreground) { ratio -> onSettings(settings.copy(ratio = ratio)) }
                if (tool == "Potong") {
                    Text("Zoom crop ${"%.2f".format(settings.cropZoom)}×", color = foreground)
                    Slider(value = settings.cropZoom, onValueChange = { onSettings(settings.copy(cropZoom = it)) }, valueRange = 1f..3f)
                    val offsetLimit = 1f - 1f / settings.cropZoom.coerceAtLeast(1f)
                    Text("Posisi horizontal", color = foreground)
                    Slider(value = settings.cropOffsetX.coerceIn(-offsetLimit, offsetLimit), onValueChange = { onSettings(settings.copy(cropOffsetX = it)) }, valueRange = -offsetLimit..offsetLimit)
                    Text("Posisi vertikal", color = foreground)
                    Slider(value = settings.cropOffsetY.coerceIn(-offsetLimit, offsetLimit), onValueChange = { onSettings(settings.copy(cropOffsetY = it)) }, valueRange = -offsetLimit..offsetLimit)
                } else {
                    Text("Warna latar untuk area di luar media", color = foreground)
                    Spacer(Modifier.height(7.dp))
                    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                        listOf(
                            "Hitam" to 0xff000000.toInt(), "Putih" to 0xffffffff.toInt(),
                            "Ungu" to 0xff6c35a5.toInt(), "Biru" to 0xff1769aa.toInt(),
                            "Merah" to 0xffb3261e.toInt()
                        ).forEach { (name, color) ->
                            ChoiceChip(name, settings.backgroundColor == color && settings.backgroundImage == null, foreground) {
                                onSettings(settings.copy(backgroundColor = color, backgroundImage = null))
                            }
                        }
                    }
                    Spacer(Modifier.height(7.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        SmallAction(if (settings.backgroundImage == null) "Pilih gambar latar" else "Ganti gambar latar", onPickImage)
                        if (settings.backgroundImage != null) {
                            SmallAction("Hapus gambar", { onSettings(settings.copy(backgroundImage = null)) })
                        }
                    }
                    FeatureNote("Latar diterapkan saat ekspor hanya pada ruang letterbox untuk media yang dimensinya terbaca. Belum diuji pada perangkat.", muted)
                }
                Spacer(Modifier.height(8.dp))
                FeatureNote(if (tool == "Potong") "Rasio dan zoom crop diterapkan pada ekspor." else "Ubah rasio output untuk seluruh komposisi.", muted)
            }
            "Peningkat HD" -> FeatureNote(
                "AI dipilih dari dialog Ekspor. Memakai Real-ESRGAN x4 per tile lalu menurunkan hasil ke ukuran output. Proses CPU bisa sangat lambat/berat; belum diuji di perangkat Android.", muted
            )
            "Animasi" -> {
                if (selectedClip == null) FeatureNote("Pilih klip dulu.", muted)
                else {
                    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        AnimationPreset.entries.forEach { preset ->
                            ChoiceChip(preset.label, selectedClip.animation == preset, foreground) {
                                onClip(selectedClip.copy(animation = preset))
                            }
                        }
                    }
                    FeatureNote("Fade, zoom, swirl, dan slide diproses per klip. Keyframe dan transisi antar-klip belum tersedia; cek hasil ekspor di perangkat.", muted)
                }
            }
            "Teks" -> {
                OutlinedTextField(value = settings.textOverlay, onValueChange = { onSettings(settings.copy(textOverlay = it)) }, label = { Text("Teks overlay") }, modifier = Modifier.fillMaxWidth())
                FeatureNote("Teks statis dirender di bagian atas saat ekspor; tidak ada drag/zoom langsung di preview.", muted)
            }
            "Overlay" -> {
                Text(if (settings.overlayImage == null) "Pilih gambar overlay" else "Gambar overlay dipilih", color = foreground)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    SmallAction("Pilih gambar", onPickImage)
                    if (settings.overlayImage != null) SmallAction("Hapus", { onSettings(settings.copy(overlayImage = null)) })
                }
                FeatureNote("Overlay gambar statis ditempatkan di area kanan bawah saat ekspor; drag/zoom langsung melalui preview belum tersedia.", muted)
            }
            "Kecepatan" -> {
                if (selectedClip == null) FeatureNote("Pilih klip di timeline.", muted)
                else {
                    Text("${"%.2f".format(selectedClip.speed)}×", color = foreground)
                    Slider(value = selectedClip.speed, onValueChange = { onClip(selectedClip.copy(speed = it)) }, valueRange = 0.25f..4f)
                    FeatureNote("Kecepatan klip memengaruhi durasi hasil; sinkronisasi audio sumber mengikuti kemampuan Media3.", muted)
                }
            }
            "Subtitle" -> {
                OutlinedTextField(value = settings.subtitleText, onValueChange = { onSettings(settings.copy(subtitleText = it)) }, label = { Text("Subtitle statis") }, modifier = Modifier.fillMaxWidth())
                FeatureNote("Subtitle statis ditempatkan di bawah saat ekspor; impor SRT/VTT dan timing per cue belum tersedia.", muted)
            }
            "Volume" -> {
                Text("Volume video ${"%.0f".format(settings.clipVolume * 100)}%", color = foreground)
                Slider(value = settings.clipVolume, onValueChange = { onSettings(settings.copy(clipVolume = it)) }, valueRange = 0f..2f)
                Text("Volume musik ${"%.0f".format(settings.musicVolume * 100)}%", color = foreground)
                Slider(value = settings.musicVolume, onValueChange = { onSettings(settings.copy(musicVolume = it)) }, valueRange = 0f..2f)
                FeatureNote("Gain audio diterapkan pada jalur ekspor PCM.", muted)
            }
            "Playback" -> FeatureNote("Playback dan pause dasar tersedia di kontrol preview. Reverse video belum diterapkan.", muted)
            else -> FeatureNote("Fitur ini belum tersedia pada build ini.", muted)
        }
    }
}

@Composable
private fun RatioGrid(selected: ProjectRatio, foreground: Color, onSelect: (ProjectRatio) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        ProjectRatio.options.chunked(4).forEach { rowItems ->
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                rowItems.forEach { ratio ->
                    ChoiceChip(ratio.label, ratio == selected, foreground) { onSelect(ratio) }
                }
            }
        }
    }
}

@Composable
private fun ChoiceChip(text: String, selected: Boolean, foreground: Color, onClick: () -> Unit) {
    OutlinedButton(
        onClick = onClick,
        border = BorderStroke(1.dp, if (selected) Accent else foreground.copy(alpha = 0.25f)),
        colors = ButtonDefaults.outlinedButtonColors(
            containerColor = if (selected) Accent.copy(alpha = 0.22f) else Color.Transparent,
            contentColor = foreground
        ),
        shape = RoundedCornerShape(12.dp)
    ) { Text(text, fontSize = 12.sp) }
}

@Composable
private fun SmallAction(text: String, onClick: () -> Unit) {
    OutlinedButton(
        onClick = onClick,
        colors = ButtonDefaults.outlinedButtonColors(contentColor = MaterialTheme.colorScheme.onSurface),
        border = BorderStroke(1.dp, Accent.copy(alpha = 0.75f)),
        shape = RoundedCornerShape(12.dp)
    ) { Text(text, fontSize = 12.sp, maxLines = 1) }
}

@Composable
private fun FeatureNote(text: String, muted: Color) {
    Text(text, color = muted, fontSize = 12.sp, lineHeight = 17.sp)
}

@Composable
private fun ExportHint(card: Color, foreground: Color, muted: Color, isEnglish: Boolean) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(card)
            .padding(12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Canvas(Modifier.size(24.dp)) {
            drawCircle(Accent.copy(alpha = 0.2f), style = Stroke(width = 3.dp.toPx()))
            drawArc(Cyan, -90f, 250f, false, style = Stroke(width = 3.dp.toPx(), cap = StrokeCap.Round))
        }
        Spacer(Modifier.width(9.dp))
        Column {
            Text(if (isEnglish) "Local preview · MP4 export" else "Pratinjau lokal · Ekspor MP4", color = foreground, fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
            Text(if (isEnglish) "Media is not uploaded or stored on a server." else "Media tidak diunggah atau disimpan ke server.", color = muted, fontSize = 11.sp)
        }
    }
}

@Composable
private fun ExportDialog(
    outputHeight: Int,
    enhanceOnExport: Boolean,
    isExporting: Boolean,
    foreground: Color,
    onHeight: (Int) -> Unit,
    onEnhanceOnExport: (Boolean) -> Unit,
    onDismiss: () -> Unit,
    onStart: () -> Unit,
    onCancelExport: () -> Unit
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Ekspor video") },
        text = {
            Column {
                Text("Resolusi output", color = foreground, fontWeight = FontWeight.SemiBold)
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    ChoiceChip("720p", outputHeight == 720, foreground) { onHeight(720) }
                    ChoiceChip("1080p", outputHeight == 1080, foreground) { onHeight(1080) }
                }
                Spacer(Modifier.height(12.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = enhanceOnExport, onCheckedChange = onEnhanceOnExport)
                    Column {
                        Text("Peningkat HD · Real-ESRGAN ONNX", color = foreground, fontSize = 13.sp)
                        Text("Inferensi lokal per frame; hasil tetap di resolusi output. Render bisa sangat lambat. HDR belum didukung dan jalur Android belum diuji di perangkat.", color = foreground, fontSize = 11.sp)
                    }
                }
                Text("Format: MP4 (H.264 + AAC). AI hanya berjalan saat ekspor.", color = foreground, fontSize = 13.sp)
                Spacer(Modifier.height(8.dp))
                Text("Simpan hasil di Movies/BD Studios. Jaga layar tetap menyala saat render.", color = foreground, fontSize = 13.sp)
            }
        },
        confirmButton = {
            TextButton(onClick = onStart, enabled = !isExporting) { Text("Mulai ekspor") }
        },
        dismissButton = {
            TextButton(onClick = if (isExporting) onCancelExport else onDismiss) { Text(if (isExporting) "Batalkan" else "Kembali") }
        }
    )
}

private fun keepUriPermission(context: Context, uri: Uri) {
    runCatching {
        context.contentResolver.takePersistableUriPermission(uri, android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
}

private fun formatTime(milliseconds: Long): String {
    val totalSeconds = (milliseconds / 1_000L).coerceAtLeast(0L)
    return "%d:%02d".format(totalSeconds / 60L, totalSeconds % 60L)
}

private fun Context.findActivity(): Activity? = when (this) {
    is Activity -> this
    is ContextWrapper -> baseContext.findActivity()
    else -> null
}

private fun saveExportToGallery(context: Context, source: File): Uri? {
    if (!source.exists() || source.length() == 0L) return null
    val name = "BD_Studios_${System.currentTimeMillis()}.mp4"
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        val resolver = context.contentResolver
        val values = ContentValues().apply {
            put(MediaStore.Video.Media.DISPLAY_NAME, name)
            put(MediaStore.Video.Media.MIME_TYPE, "video/mp4")
            put(MediaStore.Video.Media.RELATIVE_PATH, "${Environment.DIRECTORY_MOVIES}/BD Studios")
            put(MediaStore.Video.Media.IS_PENDING, 1)
        }
        val uri = resolver.insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, values) ?: return null
        return try {
            resolver.openOutputStream(uri)?.use { output -> source.inputStream().use { it.copyTo(output) } }
                ?: throw IllegalStateException("Penyimpanan output tidak tersedia")
            values.clear()
            values.put(MediaStore.Video.Media.IS_PENDING, 0)
            resolver.update(uri, values, null, null)
            uri
        } catch (_: Exception) {
            resolver.delete(uri, null, null)
            null
        }
    }

    return runCatching {
        val directory = File(context.getExternalFilesDir(Environment.DIRECTORY_MOVIES), "BD Studios")
        directory.mkdirs()
        val destination = File(directory, name)
        source.copyTo(destination, overwrite = true)
        MediaScannerConnection.scanFile(context, arrayOf(destination.absolutePath), arrayOf("video/mp4"), null)
        Uri.fromFile(destination)
    }.getOrNull()
}
