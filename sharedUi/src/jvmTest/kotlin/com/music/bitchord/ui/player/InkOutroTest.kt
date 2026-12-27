package com.music.bitchord.ui.player

import com.music.bitchord.data.lyrics.LyricLine
import kotlin.test.Test
import kotlin.test.assertEquals

class InkOutroTest {
    private val words = listOf(LyricLine(timeMs = 1_000L, text = "雨停在玻璃的另一邊"), LyricLine(timeMs = 60_000L, text = "晚安啊 陌生人", sungUntilMs = 64_000L))

    @Test
    fun `the last line is let go when the song plays on`() {
        val out = withOutro(words, 90_000L)
        assertEquals(3, out.size)
        assertEquals(65_800L, out.last().timeMs)
        assertEquals(true, out.last().isGap)
    }

    @Test
    fun `a line with no end is given time to be sung`() =
        assertEquals(true, withOutro(words.map { it.copy(sungUntilMs = null) }, 90_000L).last().timeMs in 65_000L..70_000L)

    @Test
    fun `it stays where the song ends with it, or already has a rest`() {
        assertEquals(words, withOutro(words, 70_000L))
        assertEquals(words, withOutro(words, 0L))
        val rested = words + LyricLine(timeMs = 64_000L, text = "")
        assertEquals(rested, withOutro(rested, 90_000L))
    }
}
