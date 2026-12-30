package com.music.bitchord.ui.player

import androidx.compose.ui.geometry.Rect
import com.music.bitchord.data.lyrics.LyricLine
import com.music.bitchord.data.lyrics.LyricWord
import com.music.bitchord.data.model.VersionTimeMap
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class AuraTest {
    private fun page(place: Rect, colour: (Int, Int) -> Int): (Int, Int) -> List<Int> {
        val aura = Aura(96, 54)
        aura.place(place)
        aura.look(IntArray(Aura.EYE_W * Aura.EYE_H) { colour(it % Aura.EYE_W, it / Aura.EYE_W) }, AuraManner.Light)
        aura.ease(0f, 1f)
        val out = aura.draw(0f, AuraManner.Light)
        return { x, y -> out[y * 96 + x].let { listOf(it shr 16 and 255, it shr 8 and 255, it and 255) } }
    }

    @Test fun `each side of the page is lit by that side of the picture, and its far edge by nothing`() {
        val at = page(Rect(24f, 10f, 72f, 37f)) { x, _ -> if (x < Aura.EYE_W / 2) 0xFFFA1414.toInt() else 0xFF1414FA.toInt() }
        at(20, 24).let { (r, _, b) -> assertTrue(r > b * 2) }
        at(75, 24).let { (r, _, b) -> assertTrue(b > r * 2) }
        assertTrue((at(0, 24) + at(95, 24)).max() < 6)
    }

    @Test fun `colour is found inside black bars`() {
        val at = page(Rect(24f, 14f, 72f, 41f)) { _, y -> if (y in 3 until Aura.EYE_H - 3) 0xFF28C83C.toInt() else 0xFF000000.toInt() }
        assertTrue(at(48, 12)[1] > 60)
    }

    @Test fun `a song's lines go to where its video sings them, and what it cuts is left out`() {
        val lines = listOf(LyricLine(1_000, "一"), LyricLine(20_000, "二", words = listOf(LyricWord(20_000, 20_500, "二"))), LyricLine(60_000, "三"), LyricLine(90_000, "四"))
        val map = VersionTimeMap(listOf(VersionTimeMap.Segment(0, 12_000, 40_000), VersionTimeMap.Segment(85_000, 70_000, 30_000)))
        val got = with(MvLyrics) { lines.inVideo(map) }
        assertEquals(listOf("一" to 13_000L, "二" to 32_000L, "四" to 75_000L), got.map { it.text to it.timeMs })
        assertEquals(32_000L, got[1].words[0].startMs)
    }

    @Test
    fun wordsTooFarFromTheVideoAreKeptWithoutTheirTimes() {
        val got = with(MvLyrics) { listOf(LyricLine(1_000, "一"), LyricLine(9_000, ""), LyricLine(20_000, "二")).unTimed() }
        assertEquals(listOf("一" to 0L, "二" to 0L), got.map { it.text to it.timeMs })
    }
}
