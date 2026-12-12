package com.bdstudios.editor.media

import android.content.Context
import android.net.Uri
import org.json.JSONArray
import org.json.JSONObject

internal data class StoredProject(val clips: List<ClipAsset>, val music: ImportedAudio?, val settings: EditSettings)

internal object ProjectStore {
    private const val PREFS = "bd_studios_editor_cache"
    private const val KEY_PROJECT = "project_v2"

    fun load(context: Context): StoredProject? = runCatching {
        val raw = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_PROJECT, null) ?: return null
        val root = JSONObject(raw)
        val clipsJson = root.optJSONArray("clips") ?: JSONArray()
        val clips = buildList {
            for (index in 0 until clipsJson.length()) {
                val item = clipsJson.optJSONObject(index) ?: continue
                val uri = item.optString("uri").takeIf(String::isNotBlank)?.let(Uri::parse) ?: continue
                val duration = item.optLong("duration", 3_000L).coerceAtLeast(1_000L)
                add(ClipAsset(
                    id = item.optString("id").ifBlank { "clip-$index" },
                    uri = uri,
                    title = item.optString("title", "Media"),
                    isImage = item.optBoolean("image", false),
                    durationMs = duration,
                    trimStartMs = item.optLong("trimStart", 0L),
                    trimEndMs = item.optLong("trimEnd", duration),
                    speed = item.optDouble("speed", 1.0).toFloat().coerceIn(0.25f, 4f),
                    animation = runCatching { AnimationPreset.valueOf(item.optString("animation", "NONE")) }.getOrDefault(AnimationPreset.NONE),
                    sourceWidth = item.optInt("sourceWidth", 0).coerceAtLeast(0),
                    sourceHeight = item.optInt("sourceHeight", 0).coerceAtLeast(0)
                ))
            }
        }
        val musicObject = root.optJSONObject("music")
        val music = musicObject?.let { item ->
            val uri = item.optString("uri").takeIf(String::isNotBlank)?.let(Uri::parse) ?: return@let null
            ImportedAudio(uri, item.optString("title", "Audio"), item.optLong("duration", 1_000L))
        }
        val ratio = ProjectRatio.options.firstOrNull { it.label == root.optString("ratio", "16:9") }
            ?: ProjectRatio.options.first { it.label == "16:9" }
        val filter = runCatching { ProjectFilter.valueOf(root.optString("filter", "NORMAL")) }.getOrDefault(ProjectFilter.NORMAL)
        val backgroundImage = root.optString("backgroundImage").takeIf(String::isNotBlank)?.let(Uri::parse)
        val overlayImage = root.optString("overlayImage").takeIf(String::isNotBlank)?.let(Uri::parse)
        StoredProject(clips, music, EditSettings(
            outputHeight = root.optInt("outputHeight", 720).coerceIn(480, 1080),
            ratio = ratio,
            filter = filter,
            mirror = root.optBoolean("mirror", false),
            enhanceOnExport = root.optBoolean("enhance", false),
            backgroundColor = root.optInt("backgroundColor", 0xff000000.toInt()),
            backgroundImage = backgroundImage,
            cropZoom = root.optDouble("cropZoom", 1.0).toFloat().coerceIn(1f, 3f),
            cropOffsetX = root.optDouble("cropX", 0.0).toFloat(),
            cropOffsetY = root.optDouble("cropY", 0.0).toFloat(),
            clipVolume = root.optDouble("clipVolume", 1.0).toFloat().coerceIn(0f, 2f),
            musicVolume = root.optDouble("musicVolume", 0.35).toFloat().coerceIn(0f, 2f),
            textOverlay = root.optString("text"),
            subtitleText = root.optString("subtitle"),
            overlayImage = overlayImage,
            reverse = root.optBoolean("reverse", false)
        ))
    }.getOrNull()

    fun save(context: Context, clips: List<ClipAsset>, music: ImportedAudio?, settings: EditSettings) {
        runCatching {
            val root = JSONObject()
            val clipsJson = JSONArray()
            clips.forEach { clip ->
                clipsJson.put(JSONObject()
                    .put("id", clip.id).put("uri", clip.uri.toString()).put("title", clip.title)
                    .put("image", clip.isImage).put("duration", clip.durationMs)
                    .put("trimStart", clip.trimStartMs).put("trimEnd", clip.trimEndMs)
                    .put("speed", clip.speed.toDouble()).put("animation", clip.animation.name)
                    .put("sourceWidth", clip.sourceWidth).put("sourceHeight", clip.sourceHeight))
            }
            root.put("clips", clipsJson)
            music?.let { root.put("music", JSONObject().put("uri", it.uri.toString()).put("title", it.title).put("duration", it.durationMs)) }
            root.put("outputHeight", settings.outputHeight).put("ratio", settings.ratio.label)
                .put("filter", settings.filter.name).put("mirror", settings.mirror)
                .put("enhance", settings.enhanceOnExport).put("backgroundColor", settings.backgroundColor)
                .put("backgroundImage", settings.backgroundImage?.toString().orEmpty())
                .put("cropZoom", settings.cropZoom.toDouble()).put("cropX", settings.cropOffsetX.toDouble())
                .put("cropY", settings.cropOffsetY.toDouble()).put("clipVolume", settings.clipVolume.toDouble())
                .put("musicVolume", settings.musicVolume.toDouble()).put("text", settings.textOverlay)
                .put("subtitle", settings.subtitleText).put("overlayImage", settings.overlayImage?.toString().orEmpty())
                .put("reverse", settings.reverse)
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY_PROJECT, root.toString()).apply()
        }
    }
}
