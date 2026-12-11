package com.bdstudios.editor.media

import android.content.Context
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.provider.OpenableColumns
import androidx.media3.common.MediaItem
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.Presentation
import androidx.media3.effect.RgbFilter
import androidx.media3.effect.ScaleAndRotateTransformation
import androidx.media3.transformer.Composition
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.EditedMediaItemSequence
import androidx.media3.transformer.Effects
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.util.UUID

internal enum class ProjectFilter(val label: String) {
    NORMAL("Normal"),
    GRAYSCALE("Hitam-putih"),
    INVERT("Negatif")
}

internal data class ProjectRatio(
    val label: String,
    val width: Int?,
    val height: Int?
) {
    fun outputSize(baseHeight: Int): Pair<Int, Int>? {
        val ratioWidth = width ?: return null
        val ratioHeight = height ?: return null
        val outHeight = baseHeight.coerceAtLeast(144)
        val outWidth = (outHeight.toDouble() * ratioWidth / ratioHeight).toInt().coerceAtLeast(144)
        return outWidth to outHeight
    }

    companion object {
        val options = listOf(
            ProjectRatio("Bebas", null, null),
            ProjectRatio("1:1", 1, 1),
            ProjectRatio("3:4", 3, 4),
            ProjectRatio("4:5", 4, 5),
            ProjectRatio("16:9", 16, 9),
            ProjectRatio("9:16", 9, 16),
            ProjectRatio("4:3", 4, 3),
            ProjectRatio("2:3", 2, 3),
            ProjectRatio("3:2", 3, 2),
            ProjectRatio("2:1", 2, 1),
            ProjectRatio("1:2", 1, 2),
            ProjectRatio("21:9", 21, 9)
        )
    }
}

internal data class ClipAsset(
    val id: String = UUID.randomUUID().toString(),
    val uri: Uri,
    val title: String,
    val isImage: Boolean,
    val durationMs: Long,
    val trimStartMs: Long = 0L,
    val trimEndMs: Long = durationMs
) {
    val effectiveEndMs: Long
        get() = if (trimEndMs > 0L) trimEndMs.coerceAtMost(durationMs) else durationMs

    val effectiveDurationMs: Long
        get() = (effectiveEndMs - trimStartMs).coerceAtLeast(250L)
}

internal data class EditSettings(
    val outputHeight: Int = 720,
    val ratio: ProjectRatio = ProjectRatio.options.first { it.label == "16:9" },
    val filter: ProjectFilter = ProjectFilter.NORMAL,
    val mirror: Boolean = false
)

internal data class ImportedAudio(val uri: Uri, val title: String, val durationMs: Long)

internal suspend fun readClipAsset(context: Context, uri: Uri): ClipAsset = withContext(Dispatchers.IO) {
    val resolver = context.contentResolver
    val mime = resolver.getType(uri).orEmpty()
    val isImage = mime.startsWith("image/")
    val title = resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
        if (cursor.moveToFirst()) cursor.getString(0) else null
    } ?: uri.lastPathSegment?.substringAfterLast('/')?.takeIf(String::isNotBlank)
        ?: if (isImage) "Gambar" else "Video"

    val duration = if (isImage) 3_000L else readDuration(context, uri).coerceAtLeast(1_000L)
    ClipAsset(uri = uri, title = title, isImage = isImage, durationMs = duration)
}

internal suspend fun readAudioAsset(context: Context, uri: Uri): ImportedAudio = withContext(Dispatchers.IO) {
    val resolver = context.contentResolver
    val title = resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
        if (cursor.moveToFirst()) cursor.getString(0) else null
    } ?: uri.lastPathSegment?.substringAfterLast('/')?.takeIf(String::isNotBlank) ?: "Audio"
    ImportedAudio(uri = uri, title = title, durationMs = readDuration(context, uri).coerceAtLeast(1_000L))
}

private fun readDuration(context: Context, uri: Uri): Long {
    val retriever = MediaMetadataRetriever()
    return try {
        retriever.setDataSource(context, uri)
        retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 5_000L
    } catch (_: Exception) {
        5_000L
    } finally {
        runCatching { retriever.release() }
    }
}

@OptIn(UnstableApi::class)
internal fun buildProjectComposition(
    clips: List<ClipAsset>,
    music: ImportedAudio?,
    settings: EditSettings
): Composition {
    require(clips.isNotEmpty()) { "Tambahkan minimal satu gambar atau video." }

    val editedClips = clips.map { clip ->
        val startMs = clip.trimStartMs.coerceIn(0L, (clip.durationMs - 250L).coerceAtLeast(0L))
        val endMs = clip.effectiveEndMs.coerceIn(startMs + 250L, clip.durationMs.coerceAtLeast(startMs + 250L))
        val mediaBuilder = MediaItem.Builder().setUri(clip.uri)

        if (clip.isImage) {
            mediaBuilder.setImageDurationMs(clip.effectiveDurationMs)
        } else {
            mediaBuilder.setClippingConfiguration(
                MediaItem.ClippingConfiguration.Builder()
                    .setStartPositionMs(startMs)
                    .setEndPositionMs(endMs)
                    .build()
            )
        }

        val videoEffects = buildList {
            settings.ratio.outputSize(settings.outputHeight)?.let { (width, height) ->
                add(Presentation.createForWidthAndHeight(
                    width,
                    height,
                    Presentation.LAYOUT_SCALE_TO_FIT_WITH_CROP
                ))
            }
            if (settings.mirror) {
                add(ScaleAndRotateTransformation.Builder().setScale(-1f, 1f).build())
            }
            when (settings.filter) {
                ProjectFilter.NORMAL -> Unit
                ProjectFilter.GRAYSCALE -> add(RgbFilter.createGrayscaleFilter())
                ProjectFilter.INVERT -> add(RgbFilter.createInvertedFilter())
            }
        }
        val editedBuilder = EditedMediaItem.Builder(mediaBuilder.build())
            .setEffects(Effects(emptyList(), videoEffects))
        if (clip.isImage) {
            editedBuilder.setFrameRate(30)
        } else {
            editedBuilder.setDurationUs((endMs - startMs).coerceAtLeast(250L) * 1_000L)
        }
        editedBuilder.build()
    }

    val videoSequence = EditedMediaItemSequence.withAudioAndVideoFrom(editedClips)
    if (music == null) return Composition.Builder(videoSequence).build()

    val audioItem = EditedMediaItem.Builder(MediaItem.fromUri(music.uri))
        .setDurationUs(music.durationMs * 1_000L)
        .build()
    val audioSequence = EditedMediaItemSequence.withAudioFrom(listOf(audioItem))
        .buildUpon()
        .setIsLooping(true)
        .build()
    return Composition.Builder(videoSequence, audioSequence).build()
}
