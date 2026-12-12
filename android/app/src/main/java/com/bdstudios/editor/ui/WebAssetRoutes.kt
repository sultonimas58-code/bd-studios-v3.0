package com.bdstudios.editor.ui

/** Maps clean Next.js export URLs to the corresponding packaged file. */
internal object WebAssetRoutes {
    fun candidatePaths(requestPath: String): List<String> {
        val path = requestPath.substringBefore('?').substringBefore('#')
        if ('\\' in path || '\u0000' in path) return emptyList()

        val segments = path.split('/').filter(String::isNotEmpty)
        if (segments.any { it == "." || it == ".." }) return emptyList()
        if (segments.isEmpty()) return listOf("index.html")

        val relative = segments.joinToString("/")
        val finalSegment = segments.last()
        return if (finalSegment.contains('.')) {
            listOf(relative)
        } else {
            listOf("$relative.html", "$relative/index.html")
        }
    }

    fun mimeType(assetPath: String): String = when (assetPath.substringAfterLast('.', "").lowercase()) {
        "html", "htm" -> "text/html"
        "js", "mjs", "cjs" -> "text/javascript"
        "css" -> "text/css"
        "wasm" -> "application/wasm"
        "json", "map" -> "application/json"
        "webmanifest" -> "application/manifest+json"
        "svg" -> "image/svg+xml"
        "png" -> "image/png"
        "jpg", "jpeg" -> "image/jpeg"
        "webp" -> "image/webp"
        "gif" -> "image/gif"
        "ico" -> "image/x-icon"
        "woff" -> "font/woff"
        "woff2" -> "font/woff2"
        "ttf" -> "font/ttf"
        "otf" -> "font/otf"
        "mp3" -> "audio/mpeg"
        "mp4", "m4v" -> "video/mp4"
        "txt", "xml", "vtt", "srt" -> "text/plain"
        "pdf" -> "application/pdf"
        else -> "application/octet-stream"
    }

    fun textEncoding(assetPath: String): String? = when (mimeType(assetPath).substringBefore('/')) {
        "text", "application" -> if (mimeType(assetPath) in setOf("application/wasm", "application/octet-stream", "application/pdf")) null else "UTF-8"
        else -> null
    }
}
