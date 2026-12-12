package com.bdstudios.editor.ui

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class WebAssetRoutesTest {
    @Test
    fun mapsEditorRouteToStaticExportHtml() {
        assertEquals(listOf("editor.html", "editor/index.html"), WebAssetRoutes.candidatePaths("/editor"))
    }

    @Test
    fun mapsRootAndTrailingSlashRoutes() {
        assertEquals(listOf("index.html"), WebAssetRoutes.candidatePaths("/"))
        assertEquals(listOf("setting.html", "setting/index.html"), WebAssetRoutes.candidatePaths("/setting"))
        assertEquals(listOf("setting.html", "setting/index.html"), WebAssetRoutes.candidatePaths("/setting/"))
    }

    @Test
    fun keepsExistingStaticAssetExtensions() {
        assertEquals(listOf("_next/static/chunks/app.js"), WebAssetRoutes.candidatePaths("/_next/static/chunks/app.js"))
        assertEquals(listOf("onnxruntime/ort-wasm-simd-threaded.wasm"), WebAssetRoutes.candidatePaths("/onnxruntime/ort-wasm-simd-threaded.wasm"))
    }

    @Test
    fun rejectsTraversalAndBackslashPaths() {
        assertTrue(WebAssetRoutes.candidatePaths("/../editor").isEmpty())
        assertTrue(WebAssetRoutes.candidatePaths("/assets\\editor.html").isEmpty())
    }

    @Test
    fun returnsBrowserRequiredMimeTypes() {
        assertEquals("application/wasm", WebAssetRoutes.mimeType("ffmpeg/core/ffmpeg-core.wasm"))
        assertEquals("text/javascript", WebAssetRoutes.mimeType("onnxruntime/ort-wasm-simd-threaded.mjs"))
        assertEquals("text/html", WebAssetRoutes.mimeType("editor.html"))
        assertEquals(null, WebAssetRoutes.textEncoding("ffmpeg/core/ffmpeg-core.wasm"))
    }
}
