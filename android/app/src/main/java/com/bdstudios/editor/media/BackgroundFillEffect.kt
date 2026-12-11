package com.bdstudios.editor.media

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.opengl.GLES20
import androidx.media3.common.GlTextureInfo
import androidx.media3.common.util.GlRect
import androidx.media3.common.util.Size
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.ByteBufferGlEffect
import com.google.common.util.concurrent.ListenableFuture
import com.google.common.util.concurrent.SettableFuture
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.pow
import kotlin.math.roundToInt

/** Fills only the bars outside a fit-to-frame source with a solid color or a local image. */
@UnstableApi
internal class BackgroundFillEffect(
    context: Context,
    sourceAspectRatio: Float,
    backgroundColor: Int,
    backgroundImage: Uri?
) : ByteBufferGlEffect<ByteBuffer>(Processor(context, sourceAspectRatio, backgroundColor, backgroundImage)) {
    private class Processor(
        context: Context,
        private val sourceAspectRatio: Float,
        private val backgroundColor: Int,
        imageUri: Uri?
    ) : ByteBufferGlEffect.Processor<ByteBuffer> {
        private val appContext = context.applicationContext
        private val backgroundBitmap: Bitmap? = imageUri?.let(::decodeBackground)
        private val backgroundPixels: IntArray? = backgroundBitmap?.let { bitmap ->
            IntArray(bitmap.width * bitmap.height).also { bitmap.getPixels(it, 0, bitmap.width, 0, 0, bitmap.width, bitmap.height) }
        }
        private var width = 0
        private var height = 0

        override fun configure(inputWidth: Int, inputHeight: Int): Size {
            width = inputWidth
            height = inputHeight
            return Size(inputWidth, inputHeight)
        }

        override fun getScaledRegion(presentationTimeUs: Long): GlRect = GlRect(width, height)

        override fun processImage(image: ByteBufferGlEffect.Image, presentationTimeUs: Long): ListenableFuture<ByteBuffer> {
            val result = SettableFuture.create<ByteBuffer>()
            try {
                val input = image.pixelBuffer.duplicate()
                val output = ByteBuffer.allocateDirect(width * height * 4).order(ByteOrder.nativeOrder())
                val outputRatio = width.toFloat() / height.coerceAtLeast(1)
                val sourceRatio = sourceAspectRatio.takeIf { it.isFinite() && it > 0f } ?: outputRatio
                val contentWidth: Int
                val contentHeight: Int
                if (sourceRatio > outputRatio) {
                    contentWidth = width
                    contentHeight = (width / sourceRatio).roundToInt().coerceIn(1, height)
                } else {
                    contentHeight = height
                    contentWidth = (height * sourceRatio).roundToInt().coerceIn(1, width)
                }
                val left = (width - contentWidth) / 2
                val top = (height - contentHeight) / 2
                val bg = backgroundBitmap
                val colorA = android.graphics.Color.alpha(backgroundColor)
                val colorR = srgbToLinear(android.graphics.Color.red(backgroundColor) / 255f)
                val colorG = srgbToLinear(android.graphics.Color.green(backgroundColor) / 255f)
                val colorB = srgbToLinear(android.graphics.Color.blue(backgroundColor) / 255f)
                for (y in 0 until height) {
                    val insideY = y in top until top + contentHeight
                    val sourceY = if (bg != null) (y.toLong() * bg.height / height).toInt().coerceIn(0, bg.height - 1) else 0
                    for (x in 0 until width) {
                        if (insideY && x in left until left + contentWidth) {
                            val index = ((height - 1 - y) * width + x) * 4
                            for (channel in 0..3) output.put(index + channel, input.get(index + channel))
                        } else {
                            val index = ((height - 1 - y) * width + x) * 4
                            if (bg != null) {
                                val sourceX = (x.toLong() * bg.width / width).toInt().coerceIn(0, bg.width - 1)
                                val color = backgroundPixels!![sourceY * bg.width + sourceX]
                                output.put(index, (srgbToLinear(android.graphics.Color.red(color) / 255f) * 255f).roundToInt().toByte())
                                output.put(index + 1, (srgbToLinear(android.graphics.Color.green(color) / 255f) * 255f).roundToInt().toByte())
                                output.put(index + 2, (srgbToLinear(android.graphics.Color.blue(color) / 255f) * 255f).roundToInt().toByte())
                                output.put(index + 3, 0xff.toByte())
                            } else {
                                output.put(index, (colorR * 255f).roundToInt().toByte())
                                output.put(index + 1, (colorG * 255f).roundToInt().toByte())
                                output.put(index + 2, (colorB * 255f).roundToInt().toByte())
                                output.put(index + 3, colorA.toByte())
                            }
                        }
                    }
                }
                output.position(0)
                result.set(output)
            } catch (error: Throwable) {
                result.setException(error)
            }
            return result
        }

        override fun finishProcessingAndBlend(outputFrame: GlTextureInfo, presentationTimeUs: Long, result: ByteBuffer) {
            result.position(0)
            GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, outputFrame.texId)
            GLES20.glPixelStorei(GLES20.GL_UNPACK_ALIGNMENT, 1)
            GLES20.glTexSubImage2D(GLES20.GL_TEXTURE_2D, 0, 0, 0, width, height, GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE, result)
            GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, 0)
            val error = GLES20.glGetError()
            check(error == GLES20.GL_NO_ERROR) { "Upload frame latar belakang gagal (GL error $error)." }
        }

        override fun release() { backgroundBitmap?.recycle() }

        private fun srgbToLinear(value: Float): Float =
            if (value <= 0.04045f) value / 12.92f else ((value + 0.055f) / 1.055f).toDouble().pow(2.4).toFloat()

        private fun decodeBackground(uri: Uri): Bitmap? = runCatching {
            val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            appContext.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
            var sample = 1
            while (bounds.outWidth / sample > 2_048 || bounds.outHeight / sample > 2_048) sample *= 2
            val options = BitmapFactory.Options().apply { inSampleSize = sample }
            appContext.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, options) }
        }.getOrNull()
    }
}
