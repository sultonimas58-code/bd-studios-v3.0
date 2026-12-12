package com.bdstudios.editor.media

import android.content.Context
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.drawable.Drawable
import android.net.Uri
import android.text.SpannableString
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import android.text.style.RelativeSizeSpan
import android.text.style.StyleSpan
import androidx.media3.common.util.Size
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.BitmapOverlay
import androidx.media3.effect.CanvasOverlay
import androidx.media3.effect.MatrixTransformation
import androidx.media3.effect.OverlayEffect
import androidx.media3.effect.RgbMatrix
import androidx.media3.effect.StaticOverlaySettings
import androidx.media3.effect.TextureOverlay
import androidx.media3.effect.TextOverlay
import android.graphics.Canvas
import kotlin.math.min

@UnstableApi
internal class ClipAnimationEffect(
    private val preset: AnimationPreset,
    private val durationMs: Long
) : MatrixTransformation {
    private var frameWidth = 0
    private var frameHeight = 0

    override fun configure(inputWidth: Int, inputHeight: Int): Size {
        frameWidth = inputWidth
        frameHeight = inputHeight
        return Size(inputWidth, inputHeight)
    }

    override fun getMatrix(presentationTimeUs: Long): Matrix {
        val durationUs = (durationMs.coerceAtLeast(250L) * 1_000L).toFloat()
        val t = (presentationTimeUs / durationUs).coerceIn(0f, 1f)
        val matrix = Matrix()
        val pivotX = frameWidth / 2f
        val pivotY = frameHeight / 2f
        when (preset) {
            AnimationPreset.ZOOM_IN -> matrix.setScale(1f + 0.18f * t, 1f + 0.18f * t, pivotX, pivotY)
            AnimationPreset.ZOOM_OUT -> matrix.setScale(1.18f - 0.18f * t, 1.18f - 0.18f * t, pivotX, pivotY)
            AnimationPreset.SWIRL -> matrix.setRotate(360f * (1f - t), pivotX, pivotY)
            AnimationPreset.SLIDE_LEFT -> matrix.setTranslate(-0.24f * frameWidth * (1f - t), 0f)
            AnimationPreset.SLIDE_RIGHT -> matrix.setTranslate(0.24f * frameWidth * (1f - t), 0f)
            else -> Unit
        }
        return matrix
    }
}

@UnstableApi
internal class ClipFadeEffect(private val preset: AnimationPreset, private val durationMs: Long) : RgbMatrix {
    override fun getMatrix(presentationTimeUs: Long, useHdr: Boolean): FloatArray {
        val fadeDurationUs = (durationMs.coerceAtLeast(250L) * 0.2f * 1_000f).coerceAtLeast(100_000f)
        val elapsed = presentationTimeUs.coerceAtLeast(0L).toFloat()
        val progress = if (preset == AnimationPreset.FADE_IN) {
            (elapsed / fadeDurationUs).coerceIn(0f, 1f)
        } else {
            (1f - (elapsed - (durationMs * 1_000f - fadeDurationUs).coerceAtLeast(0f)) / fadeDurationUs).coerceIn(0f, 1f)
        }
        val matrix = FloatArray(16)
        matrix[0] = progress
        matrix[5] = progress
        matrix[10] = progress
        matrix[15] = 1f
        return matrix
    }
}

@UnstableApi
internal fun createProjectOverlayEffect(context: Context, settings: EditSettings): OverlayEffect {
    val overlays = mutableListOf<TextureOverlay>()
    if (settings.textOverlay.isNotBlank()) {
        overlays += TextOverlay.createStaticTextOverlay(
            SpannableString(settings.textOverlay).apply {
                setSpan(ForegroundColorSpan(android.graphics.Color.WHITE), 0, length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                setSpan(StyleSpan(Typeface.BOLD), 0, length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                setSpan(RelativeSizeSpan(1.15f), 0, length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            },
            StaticOverlaySettings.Builder()
                .setBackgroundFrameAnchor(0f, -0.82f)
                .setOverlayFrameAnchor(0f, -1f)
                .setScale(0.75f, 0.75f)
                .build()
        )
    }
    if (settings.subtitleText.isNotBlank()) {
        overlays += TextOverlay.createStaticTextOverlay(
            SpannableString(settings.subtitleText).apply {
                setSpan(ForegroundColorSpan(android.graphics.Color.WHITE), 0, length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                setSpan(StyleSpan(Typeface.BOLD), 0, length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            },
            StaticOverlaySettings.Builder()
                .setBackgroundFrameAnchor(0f, 0.86f)
                .setOverlayFrameAnchor(0f, 1f)
                .setScale(0.72f, 0.72f)
                .build()
        )
    }
    settings.overlayImage?.let { uri ->
        loadOverlayBitmap(context, uri)?.let { bitmap ->
            overlays += BitmapOverlay.createStaticBitmapOverlay(
                bitmap,
                StaticOverlaySettings.Builder()
                    .setBackgroundFrameAnchor(0.68f, 0.62f)
                    .setOverlayFrameAnchor(0.5f, 0.5f)
                    .setScale(0.35f, 0.35f)
                    .build()
            )
        }
    }
    require(overlays.isNotEmpty()) { "Overlay tidak dapat dimuat." }
    return OverlayEffect(overlays)
}

private fun loadOverlayBitmap(context: Context, uri: Uri) = runCatching {
    context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it) }
}.getOrNull()
