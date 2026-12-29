package com.music.bitchord.ui.player

import com.music.bitchord.data.lyrics.LyricLine
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class LyricCardTest {
    private val song = listOf(
        LyricLine(1_000, "one"), LyricLine(2_000, "two"), LyricLine(3_000, ""),
        LyricLine(9_000, "three"), LyricLine(10_000, "four"), LyricLine(11_000, "five"),
    )

    @Test fun `takes lines in a row and leaves the silences out`() {
        assertEquals(listOf("two", "three", "four"), song.cardLines(1, 3).map { it.text })
        assertEquals(listOf("five"), song.cardLines(5, 4).map { it.text })
    }

    @Test fun `steps over a silence and stops at the ends`() {
        assertEquals(3, song.cardStep(1, 1))
        assertEquals(1, song.cardStep(3, -1))
        assertNull(song.cardStep(0, -1))
        assertNull(song.cardStep(5, 1))
    }

    @Test fun `the picture is gone before it ends, and the words have room`() {
        for (shape in CardShape.entries) for (upright in listOf(true, false)) {
            val ratio = when (shape) { CardShape.WALL -> 1f / 2.17f; CardShape.STORY -> 9f / 16f; CardShape.SQUARE -> 1f }
            val f = CardFade.of(shape, ratio, upright)
            assertTrue("$shape $upright", f.from < f.gone && f.gone < f.picture)
            assertTrue("$shape $upright", f.foot - f.top > 0.2f && f.foot < 1f)
            // A square cover isn't cut.
            if (!upright) assertEquals(ratio, f.picture, 0.001f)
        }
    }
}
