package com.bdstudios.editor.media

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ProjectRatioTest {
    @Test
    fun landscapeRatioUsesRequestedOutputHeight() {
        val ratio = ProjectRatio.options.first { it.label == "16:9" }
        assertEquals(1280 to 720, ratio.outputSize(720))
    }

    @Test
    fun portraitRatioUsesRequestedOutputHeight() {
        val ratio = ProjectRatio.options.first { it.label == "9:16" }
        assertEquals(405 to 720, ratio.outputSize(720))
    }

    @Test
    fun freeRatioLeavesSourceSizeUnforced() {
        val ratio = ProjectRatio.options.first { it.label == "Bebas" }
        assertNull(ratio.outputSize(1080))
    }
}
