package com.bdstudios.editor.media

import android.content.Context
import android.opengl.GLES20
import androidx.media3.common.GlTextureInfo
import androidx.media3.common.util.GlRect
import androidx.media3.common.util.Size
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.ByteBufferGlEffect
import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import com.google.common.util.concurrent.ListenableFuture
import com.google.common.util.concurrent.SettableFuture
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.FloatBuffer
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt

/** CPU-only, tiled Real-ESRGAN x4 inference used only by the Transformer export composition. */
@UnstableApi
internal class RealEsrganExportEffect(context: Context) : ByteBufferGlEffect<ByteBuffer>(Processor(context)) {
    private class Processor(context: Context) : ByteBufferGlEffect.Processor<ByteBuffer> {
        private val appContext = context.applicationContext
        private val executor = Executors.newSingleThreadExecutor { runnable ->
            Thread(runnable, "bd-onnx-export").apply { priority = Thread.NORM_PRIORITY - 1 }
        }
        @Volatile private var session: OrtSession? = null
        private var width = 0
        private var height = 0

        override fun configure(inputWidth: Int, inputHeight: Int): Size {
            width = inputWidth
            height = inputHeight
            return Size(inputWidth, inputHeight)
        }

        override fun getScaledRegion(presentationTimeUs: Long): GlRect = GlRect(width, height)

        override fun processImage(
            image: ByteBufferGlEffect.Image,
            presentationTimeUs: Long
        ): ListenableFuture<ByteBuffer> {
            val future = SettableFuture.create<ByteBuffer>()
            try {
                executor.execute {
                    try {
                        future.set(enhanceFrame(image))
                    } catch (error: Throwable) {
                        future.setException(error)
                    }
                }
            } catch (error: Throwable) {
                future.setException(error)
            }
            return future
        }

        override fun finishProcessingAndBlend(
            outputFrame: GlTextureInfo,
            presentationTimeUs: Long,
            result: ByteBuffer
        ) {
            require(outputFrame.width == width && outputFrame.height == height) {
                "Ukuran output Media3 berubah selama inferensi ONNX."
            }
            result.position(0)
            GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, outputFrame.texId)
            GLES20.glPixelStorei(GLES20.GL_UNPACK_ALIGNMENT, 1)
            GLES20.glTexSubImage2D(
                GLES20.GL_TEXTURE_2D,
                0,
                0,
                0,
                outputFrame.width,
                outputFrame.height,
                GLES20.GL_RGBA,
                GLES20.GL_UNSIGNED_BYTE,
                result
            )
            GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, 0)
            val error = GLES20.glGetError()
            check(error == GLES20.GL_NO_ERROR) { "Upload frame ONNX gagal (GL error $error)." }
        }

        override fun release() {
            executor.shutdown()
            if (executor.awaitTermination(30, TimeUnit.SECONDS)) {
                session?.close()
                session = null
            } else {
                // Do not close native ORT state while a timed-out inference may still be using it.
                executor.shutdownNow()
            }
        }

        private fun enhanceFrame(image: ByteBufferGlEffect.Image): ByteBuffer {
            check(image.width == width && image.height == height) { "Dimensi frame ONNX tidak konsisten." }
            val pixels = image.pixelBuffer.duplicate().order(ByteOrder.nativeOrder())
            val output = ByteBuffer.allocateDirect(width * height * 4).order(ByteOrder.nativeOrder())
            val activeSession = session ?: createSession().also { session = it }
            val coreSize = TILE_SIZE

            for (top in 0 until height step coreSize) {
                val coreHeight = min(coreSize, height - top)
                val inputTop = maxOf(0, top - TILE_PADDING)
                val inputBottom = min(height, top + coreHeight + TILE_PADDING)
                for (left in 0 until width step coreSize) {
                    val coreWidth = min(coreSize, width - left)
                    val inputLeft = maxOf(0, left - TILE_PADDING)
                    val inputRight = min(width, left + coreWidth + TILE_PADDING)
                    val tileWidth = inputRight - inputLeft
                    val tileHeight = inputBottom - inputTop
                    val input = createNchwInput(pixels, width, height, inputLeft, inputTop, tileWidth, tileHeight)
                    val shape = longArrayOf(1L, 3L, tileHeight.toLong(), tileWidth.toLong())
                    OnnxTensor.createTensor(OrtEnvironment.getEnvironment(), input, shape).use { tensor ->
                        activeSession.run(mapOf(MODEL_INPUT to tensor)).use { result ->
                            val outputTensor = result.get(MODEL_OUTPUT).orElse(null) as? OnnxTensor
                                ?: error("Model ONNX tidak mengembalikan tensor output.")
                            val expected = longArrayOf(1L, 3L, (tileHeight * MODEL_SCALE).toLong(), (tileWidth * MODEL_SCALE).toLong())
                            check(outputTensor.info.shape.contentEquals(expected)) {
                                "Bentuk output ONNX tidak sesuai skala x4."
                            }
                            writeDownscaledTile(
                                outputTensor.floatBuffer,
                                tileWidth,
                                tileHeight,
                                inputLeft,
                                inputTop,
                                left,
                                top,
                                coreWidth,
                                coreHeight,
                                width,
                                height,
                                output
                            )
                        }
                    }
                }
            }
            output.position(0)
            return output
        }

        private fun createSession(): OrtSession {
            val modelFile = File(appContext.cacheDir, MODEL_FILENAME)
            if (!modelFile.isFile || modelFile.length() != EXPECTED_MODEL_BYTES) {
                appContext.assets.open("models/$MODEL_FILENAME").use { input ->
                    modelFile.outputStream().use { output -> input.copyTo(output) }
                }
            }
            require(modelFile.length() == EXPECTED_MODEL_BYTES) { "Ukuran model ONNX tidak cocok." }
            val actualHash = modelFile.inputStream().buffered().use { stream ->
                val digest = java.security.MessageDigest.getInstance("SHA-256")
                val buffer = ByteArray(64 * 1024)
                while (true) {
                    val count = stream.read(buffer)
                    if (count < 0) break
                    digest.update(buffer, 0, count)
                }
                digest.digest().joinToString("") { "%02x".format(it) }
            }
            require(actualHash == EXPECTED_MODEL_SHA256) { "Checksum model ONNX tidak cocok." }
            val environment = OrtEnvironment.getEnvironment()
            val options = OrtSession.SessionOptions()
            options.setIntraOpNumThreads(2)
            options.setInterOpNumThreads(1)
            options.setMemoryPatternOptimization(true)
            return try {
                environment.createSession(modelFile.absolutePath, options)
            } finally {
                options.close()
            }
        }
    }

    companion object {
        private const val MODEL_FILENAME = "realesr-general-x4v3.onnx"
        private const val MODEL_INPUT = "input"
        private const val MODEL_OUTPUT = "output"
        private const val MODEL_SCALE = 4
        private const val TILE_SIZE = 128
        private const val TILE_PADDING = 16
        private const val EXPECTED_MODEL_BYTES = 4_866_417L
        private const val EXPECTED_MODEL_SHA256 = "1940a93ee08283a0a7286183186357b1688fe9fa8ede74604b424586aaddf112"

        internal fun createNchwInput(
            rgbaGl: ByteBuffer,
            imageWidth: Int,
            imageHeight: Int,
            left: Int,
            top: Int,
            tileWidth: Int,
            tileHeight: Int
        ): FloatBuffer {
            require(rgbaGl.capacity() == imageWidth * imageHeight * 4)
            val planeSize = tileWidth * tileHeight
            val input = ByteBuffer.allocateDirect(planeSize * 3 * Float.SIZE_BYTES)
                .order(ByteOrder.nativeOrder()).asFloatBuffer()
            for (channel in 0..2) {
                for (y in 0 until tileHeight) {
                    val sourceYTop = top + y
                    val sourceYGl = imageHeight - 1 - sourceYTop
                    for (x in 0 until tileWidth) {
                        val sourceIndex = (sourceYGl * imageWidth + left + x) * 4 + channel
                        val linear = (rgbaGl.get(sourceIndex).toInt() and 0xff) / 255f
                        input.put(channel * planeSize + y * tileWidth + x, linearToSrgb(linear))
                    }
                }
            }
            input.position(0)
            input.limit(planeSize * 3)
            return input
        }

        private fun writeDownscaledTile(
            modelOutput: FloatBuffer,
            tileWidth: Int,
            tileHeight: Int,
            inputLeft: Int,
            inputTop: Int,
            left: Int,
            top: Int,
            coreWidth: Int,
            coreHeight: Int,
            frameWidth: Int,
            frameHeight: Int,
            destination: ByteBuffer
        ) {
            val modelWidth = tileWidth * MODEL_SCALE
            val modelHeight = tileHeight * MODEL_SCALE
            val planeSize = modelWidth * modelHeight
            val modelLeft = (left - inputLeft) * MODEL_SCALE
            val modelTop = (top - inputTop) * MODEL_SCALE
            val coreOutputWidth = coreWidth
            val coreOutputHeight = coreHeight
            for (y in 0 until coreOutputHeight) {
                for (x in 0 until coreOutputWidth) {
                    val sum = FloatArray(3)
                    for (sampleY in 0 until MODEL_SCALE) {
                        for (sampleX in 0 until MODEL_SCALE) {
                            val modelIndex = (modelTop + y * MODEL_SCALE + sampleY) * modelWidth + modelLeft + x * MODEL_SCALE + sampleX
                            for (channel in 0..2) sum[channel] += modelOutput.get(channel * planeSize + modelIndex)
                        }
                    }
                    val targetYTop = top + y
                    val targetYGl = frameHeight - 1 - targetYTop
                    val targetIndex = (targetYGl * frameWidth + left + x) * 4
                    for (channel in 0..2) {
                        val value = srgbToLinear((sum[channel] / (MODEL_SCALE * MODEL_SCALE)).coerceIn(0f, 1f))
                        destination.put(targetIndex + channel, value.times(255f).roundToInt().toByte())
                    }
                    destination.put(targetIndex + 3, 0xff.toByte())
                }
            }
            check(planeSize == modelWidth * modelHeight && modelHeight == tileHeight * MODEL_SCALE)
        }

        private fun linearToSrgb(value: Float): Float =
            if (value <= 0.0031308f) value * 12.92f else 1.055f * value.toDouble().pow(1.0 / 2.4).toFloat() - 0.055f

        private fun srgbToLinear(value: Float): Float =
            if (value <= 0.04045f) value / 12.92f else ((value + 0.055f) / 1.055f).toDouble().pow(2.4).toFloat()
    }
}
