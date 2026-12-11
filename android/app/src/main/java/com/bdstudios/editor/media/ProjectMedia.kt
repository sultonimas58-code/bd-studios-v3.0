package com.bdstudios.editor.media

import android.content.Context
import android.graphics.BitmapFactory
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.provider.OpenableColumns
import androidx.media3.common.MediaItem
import androidx.media3.common.audio.SpeedProvider
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.Presentation
import androidx.media3.effect.Crop
import androidx.media3.effect.RgbFilter
import androidx.media3.effect.ScaleAndRotateTransformation
import androidx.media3.effect.SpeedChangeEffect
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

internal enum class AnimationPreset(val label: String) {
    NONE("Tidak ada"), FADE_IN("Fade in"), FADE_OUT("Fade out"), ZOOM_IN("Zoom in"), ZOOM_OUT("Zoom out"), SWIRL("Swirl"), SLIDE_LEFT("Slide kiri"), SLIDE_RIGHT("Slide kanan")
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
            ProjectRatio("1:1", 1, 1), ProjectRatio("3:4", 3, 4), ProjectRatio("4:5", 4, 5),
            ProjectRatio("16:9", 16, 9), ProjectRatio("9:16", 9, 16), ProjectRatio("4:3", 4, 3),
            ProjectRatio("2:3", 2, 3), ProjectRatio("3:2", 3, 2), ProjectRatio("2:1", 2, 1),
            ProjectRatio("1:2", 1, 2), ProjectRatio("21:9", 21, 9)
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
    val trimEndMs: Long = durationMs,
    val speed: Float = 1f,
    val animation: AnimationPreset = AnimationPreset.NONE,
    val sourceWidth: Int = 0,
    val sourceHeight: Int = 0
) {
    val effectiveEndMs: Long get() = if (trimEndMs > 0L) trimEndMs.coerceAtMost(durationMs) else durationMs
    val sourceDurationMs: Long get() = trimmedDurationMs(durationMs, trimStartMs, effectiveEndMs)
    val effectiveDurationMs: Long get() = speedAdjustedDurationMs(sourceDurationMs, speed)
}

internal fun trimmedDurationMs(durationMs: Long, startMs: Long, endMs: Long): Long =
    (endMs.coerceAtMost(durationMs) - startMs.coerceAtLeast(0L)).coerceAtLeast(250L)

internal fun speedAdjustedDurationMs(sourceDurationMs: Long, speed: Float): Long =
    (sourceDurationMs.coerceAtLeast(250L) / speed.coerceIn(0.25f, 4f)).toLong().coerceAtLeast(250L)

internal data class EditSettings(
    val outputHeight: Int = 720,
    val ratio: ProjectRatio = ProjectRatio.options.first { it.label == "16:9" },
    val filter: ProjectFilter = ProjectFilter.NORMAL,
    val mirror: Boolean = false,
    val enhanceOnExport: Boolean = false,
    val backgroundColor: Int = 0xff000000.toInt(),
    val backgroundImage: Uri? = null,
    val cropZoom: Float = 1f,
    val cropOffsetX: Float = 0f,
    val cropOffsetY: Float = 0f,
    val clipVolume: Float = 1f,
    val musicVolume: Float = 0.35f,
    val textOverlay: String = "",
    val subtitleText: String = "",
    val overlayImage: Uri? = null,
    val reverse: Boolean = false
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
    val dimensions = readDimensions(context, uri, isImage)
    ClipAsset(uri = uri, title = title, isImage = isImage, durationMs = duration, sourceWidth = dimensions.first, sourceHeight = dimensions.second)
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

private fun readDimensions(context: Context, uri: Uri, isImage: Boolean): Pair<Int, Int> {
    if (isImage) {
        val options = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        runCatching { context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, options) } }
        return options.outWidth.coerceAtLeast(0) to options.outHeight.coerceAtLeast(0)
    }
    val retriever = MediaMetadataRetriever()
    return try {
        retriever.setDataSource(context, uri)
        var width = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)?.toIntOrNull() ?: 0
        var height = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)?.toIntOrNull() ?: 0
        val rotation = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION)?.toIntOrNull() ?: 0
        if (rotation == 90 || rotation == 270) {
            val oldWidth = width
            width = height
            height = oldWidth
        }
        width.coerceAtLeast(0) to height.coerceAtLeast(0)
    } catch (_: Exception) {
        0 to 0
    } finally {
        runCatching { retriever.release() }
    }
}

@OptIn(UnstableApi::class)
internal fun buildProjectComposition(
    clips: List<ClipAsset>,
    music: ImportedAudio?,
    settings: EditSettings,
    context: Context? = null,
    includeEnhancement: Boolean = false,
    includeBackground: Boolean = true
): Composition {
    require(clips.isNotEmpty()) { "Tambahkan minimal satu gambar atau video." }
    val editedClips = clips.map { clip ->
        val startMs = clip.trimStartMs.coerceIn(0L, (clip.durationMs - 250L).coerceAtLeast(0L))
        val endMs = clip.effectiveEndMs.coerceIn(startMs + 250L, clip.durationMs.coerceAtLeast(startMs + 250L))
        val speed = clip.speed.coerceIn(0.25f, 4f)
        val mediaBuilder = MediaItem.Builder().setUri(clip.uri)
        if (clip.isImage) mediaBuilder.setImageDurationMs(clip.sourceDurationMs)
        else mediaBuilder.setClippingConfiguration(
            MediaItem.ClippingConfiguration.Builder().setStartPositionMs(startMs).setEndPositionMs(endMs).build()
        )
        val videoEffects = buildList {
            val zoom = settings.cropZoom.coerceIn(1f, 3f)
            if (zoom > 1f) {
                val halfExtent = 1f / zoom
                val centerX = settings.cropOffsetX.coerceIn(-1f + halfExtent, 1f - halfExtent)
                val centerY = settings.cropOffsetY.coerceIn(-1f + halfExtent, 1f - halfExtent)
                add(Crop(centerX - halfExtent, centerX + halfExtent, centerY - halfExtent, centerY + halfExtent))
            }
            settings.ratio.outputSize(settings.outputHeight)?.let { (width, height) ->
                add(Presentation.createForWidthAndHeight(width, height, Presentation.LAYOUT_SCALE_TO_FIT))
                val sourceAspect = if (clip.sourceWidth > 0 && clip.sourceHeight > 0) {
                    clip.sourceWidth.toFloat() / clip.sourceHeight
                } else 0f
                val outputAspect = width.toFloat() / height
                val customBackground = settings.backgroundImage != null || settings.backgroundColor != 0xff000000.toInt()
                if (includeBackground && customBackground && sourceAspect > 0f && kotlin.math.abs(sourceAspect - outputAspect) > 0.01f) {
                    requireNotNull(context) { "Konteks diperlukan untuk memuat latar belakang." }
                    add(BackgroundFillEffect(context, sourceAspect, settings.backgroundColor, settings.backgroundImage))
                }
            }
            if (settings.mirror) add(ScaleAndRotateTransformation.Builder().setScale(-1f, 1f).build())
            when (settings.filter) {
                ProjectFilter.NORMAL -> Unit
                ProjectFilter.GRAYSCALE -> add(RgbFilter.createGrayscaleFilter())
                ProjectFilter.INVERT -> add(RgbFilter.createInvertedFilter())
            }
            if (includeEnhancement) {
                requireNotNull(context) { "Konteks diperlukan untuk memuat model ONNX." }
                add(RealEsrganExportEffect(context))
            }
            when (clip.animation) {
                AnimationPreset.NONE -> Unit
                AnimationPreset.FADE_IN, AnimationPreset.FADE_OUT -> add(ClipFadeEffect(clip.animation, clip.effectiveDurationMs))
                else -> add(ClipAnimationEffect(clip.animation, clip.effectiveDurationMs))
            }
            if (settings.textOverlay.isNotBlank() || settings.subtitleText.isNotBlank() || settings.overlayImage != null) {
                requireNotNull(context) { "Konteks diperlukan untuk membuat overlay." }
                add(createProjectOverlayEffect(context, settings))
            }
        }
        val audioProcessors = if (clip.isImage) emptyList() else listOf(GainAudioProcessor(settings.clipVolume))
        val builder = EditedMediaItem.Builder(mediaBuilder.build())
            .setEffects(Effects(audioProcessors, videoEffects))
        if (clip.isImage) builder.setFrameRate(30) else builder.setDurationUs((endMs - startMs).coerceAtLeast(250L) * 1_000L)
        builder.setSpeed(speedProvider(speed))
        builder.build()
    }
    val videoSequence = EditedMediaItemSequence.withAudioAndVideoFrom(editedClips)
    if (music == null) return Composition.Builder(videoSequence).build()
    val audioItem = EditedMediaItem.Builder(MediaItem.fromUri(music.uri))
        .setDurationUs(music.durationMs * 1_000L)
        .setEffects(Effects(listOf(GainAudioProcessor(settings.musicVolume)), emptyList()))
        .build()
    val audioSequence = EditedMediaItemSequence.withAudioFrom(listOf(audioItem)).buildUpon().setIsLooping(true).build()
    return Composition.Builder(videoSequence, audioSequence).build()
}

private fun speedProvider(speed: Float): SpeedProvider = object : SpeedProvider {
    private val value = speed.coerceIn(0.25f, 4f)
    override fun getSpeed(presentationTimeUs: Long): Float = value
    override fun getNextSpeedChangeTimeUs(presentationTimeUs: Long): Long = Long.MAX_VALUE
}
