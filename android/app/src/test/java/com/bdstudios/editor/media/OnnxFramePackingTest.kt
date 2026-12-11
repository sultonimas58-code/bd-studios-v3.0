package com.bdstudios.editor.media

import java.nio.ByteBuffer
import java.nio.ByteOrder
import org.junit.Assert.assertEquals
import org.junit.Test

class OnnxFramePackingTest {
    @Test
    fun packsGlRgbaAsTopDownRgbNchwAndNormalizes() {
        // GL order is bottom row first: red/green, then blue/white.
        val rgba = ByteBuffer.allocateDirect(16).order(ByteOrder.nativeOrder())
        rgba.put(byteArrayOf(
            0, 0, -1, -1,  // blue, bottom-left
            -1, -1, -1, -1, // white, bottom-right
            -1, 0, 0, -1,  // red, top-left
            0, -1, 0, -1   // green, top-right
        ))
        val tensor = RealEsrganExportEffect.createNchwInput(rgba, 2, 2, 0, 0, 2, 2)
        val plane = 4
        assertEquals(1f, tensor.get(0), 1e-6f) // top-left red
        assertEquals(0f, tensor.get(1), 1e-6f) // top-right green has no red
        assertEquals(0f, tensor.get(2), 1e-6f) // bottom-left blue has no red
        assertEquals(1f, tensor.get(3), 1e-6f) // bottom-right white
        assertEquals(0f, tensor.get(plane), 1e-6f) // red has no green
        assertEquals(1f, tensor.get(plane + 1), 1e-6f) // green
        assertEquals(0f, tensor.get(2 * plane), 1e-6f) // red has no blue
        assertEquals(1f, tensor.get(2 * plane + 2), 1e-6f) // bottom-left blue after row flip
        assertEquals(1f, tensor.get(2 * plane + 3), 1e-6f) // white
    }
}
