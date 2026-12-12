package com.bdstudios.editor.media

import androidx.media3.common.C
import androidx.media3.common.audio.AudioProcessor
import androidx.media3.common.audio.BaseAudioProcessor
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.roundToInt

/** Applies a bounded linear gain to decoded PCM audio in the Transformer pipeline. */
internal class GainAudioProcessor(gain: Float) : BaseAudioProcessor() {
    private val gain = gain.coerceIn(0f, 2f)

    override fun onConfigure(inputAudioFormat: AudioProcessor.AudioFormat): AudioProcessor.AudioFormat =
        if (inputAudioFormat.encoding == C.ENCODING_PCM_16BIT || inputAudioFormat.encoding == C.ENCODING_PCM_FLOAT) {
            inputAudioFormat
        } else {
            AudioProcessor.AudioFormat.NOT_SET
        }

    override fun queueInput(inputBuffer: ByteBuffer) {
        val encoding = inputAudioFormat.encoding
        val output = replaceOutputBuffer(inputBuffer.remaining()).order(ByteOrder.nativeOrder())
        when (encoding) {
            C.ENCODING_PCM_16BIT -> {
                inputBuffer.order(ByteOrder.nativeOrder())
                while (inputBuffer.remaining() >= Short.SIZE_BYTES) {
                    val sample = inputBuffer.short.toInt()
                    output.putShort((sample * gain).roundToInt().coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt()).toShort())
                }
            }
            C.ENCODING_PCM_FLOAT -> {
                inputBuffer.order(ByteOrder.nativeOrder())
                while (inputBuffer.remaining() >= Float.SIZE_BYTES) {
                    output.putFloat((inputBuffer.float * gain).coerceIn(-1f, 1f))
                }
            }
            else -> output.put(inputBuffer)
        }
        output.flip()
    }
}
