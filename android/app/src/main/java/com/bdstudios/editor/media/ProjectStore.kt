package com.bdstudios.editor.media

import android.content.Context
import android.net.Uri
import org.json.JSONArray
import org.json.JSONObject

internal data class StoredProject(
    val clips: List<ClipAsset>,
    val music: ImportedAudio?,
    val settings: EditSettings
)

internal object ProjectStore {
    private const val PREFS = "bd_studios_editor_cache"
    private const val KEY_PROJECT = "project_v1"

    fun load(context: Context): StoredProject? = runCatching {
        val raw = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_PROJECT, null)
            ?: return null
        val root = JSONObject(raw)
        val clipsJson = root.optJSONArray("clips") ?: JSONArray()
        val clips = buildList {
            for (index in 0 until clipsJson.length()) {
                val item = clipsJson.optJSONObject(index) ?: continue
                val uri = item.optString("uri").takeIf(String::isNotBlank)?.let(Uri::parse) ?: continue
                add(
                    ClipAsset(
                        id = item.optString("id").ifBlank { "clip-$index" },
                        uri = uri,
                        title = item.optString("title", "Media"),
                        isImage = item.optBoolean("image", false),
                        durationMs = item.optLong("duration", 3_000L).coerceAtLeast(1_000L),
                        trimStartMs = item.optLong("trimStart", 0L),
                        trimEndMs = item.optLong("trimEnd", item.optLong("duration", 3_000L))
                    )
                )
            }
        }
        val musicObject = root.optJSONObject("music")
        val music = musicObject?.let { item ->
            val uri = item.optString("uri").takeIf(String::isNotBlank)?.let(Uri::parse) ?: return@let null
            ImportedAudio(uri, item.optString("title", "Audio"), item.optLong("duration", 1_000L))
        }
        val ratioLabel = root.optString("ratio", "16:9")
        val ratio = ProjectRatio.options.firstOrNull { it.label == ratioLabel } ?: ProjectRatio.options.first { it.label == "16:9" }
        val filter = runCatching { ProjectFilter.valueOf(root.optString("filter", "NORMAL")) }.getOrDefault(ProjectFilter.NORMAL)
        StoredProject(
            clips = clips,
            music = music,
            settings = EditSettings(
                outputHeight = root.optInt("outputHeight", 720).coerceIn(480, 1080),
                ratio = ratio,
                filter = filter,
                mirror = root.optBoolean("mirror", false)
            )
        )
    }.getOrNull()

    fun save(context: Context, clips: List<ClipAsset>, music: ImportedAudio?, settings: EditSettings) {
        runCatching {
            val root = JSONObject()
            val clipsJson = JSONArray()
            clips.forEach { clip ->
                clipsJson.put(
                    JSONObject()
                        .put("id", clip.id)
                        .put("uri", clip.uri.toString())
                        .put("title", clip.title)
                        .put("image", clip.isImage)
                        .put("duration", clip.durationMs)
                        .put("trimStart", clip.trimStartMs)
                        .put("trimEnd", clip.trimEndMs)
                )
            }
            root.put("clips", clipsJson)
            if (music != null) {
                root.put(
                    "music",
                    JSONObject()
                        .put("uri", music.uri.toString())
                        .put("title", music.title)
                        .put("duration", music.durationMs)
                )
            }
            root.put("outputHeight", settings.outputHeight)
                .put("ratio", settings.ratio.label)
                .put("filter", settings.filter.name)
                .put("mirror", settings.mirror)
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_PROJECT, root.toString())
                .apply()
        }
    }
}
