package com.bdstudios.editor.media

import org.junit.Assert.assertEquals
import org.junit.Test

class ClipDurationTest {
    @Test
    fun trimDurationUsesSelectedRange() {
        assertEquals(4_000L, trimmedDurationMs(10_000L, 2_000L, 6_000L))
    }

    @Test
    fun trimDurationNeverFallsBelowMinimumFrameWindow() {
        assertEquals(250L, trimmedDurationMs(10_000L, 8_000L, 7_000L))
    }

    @Test
    fun fasterPlaybackShortensOutputDuration() {
        assertEquals(5_000L, speedAdjustedDurationMs(10_000L, 2f))
    }

    @Test
    fun slowerPlaybackLengthensOutputDuration() {
        assertEquals(20_000L, speedAdjustedDurationMs(10_000L, 0.5f))
    }

    @Test
    fun speedIsClampedToSupportedRange() {
        assertEquals(2_500L, speedAdjustedDurationMs(10_000L, 8f))
        assertEquals(40_000L, speedAdjustedDurationMs(10_000L, 0.1f))
    }
}
