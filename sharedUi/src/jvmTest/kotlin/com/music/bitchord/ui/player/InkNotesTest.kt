package com.music.bitchord.ui.player

import com.music.bitchord.data.lyrics.LyricLine
import kotlin.test.Test
import kotlin.test.assertEquals

class InkNotesTest {
    private fun foreign(vararg text: String, to: String = "zh-TW") =
        InkNotes.foreign(text.map { LyricLine(timeMs = 1L, text = it) }, to)

    @Test
    fun `only songs mostly in another language are translated`() {
        assertEquals(true, foreign("Take the long way home tonight", "I will be waiting there"))
        assertEquals(true, foreign("夜に駆ける 沈むように溶けてゆくように", "二人だけの空が広がる夜に"))
        assertEquals(true, foreign("나를 봐 너를 기다리고 있어", "오늘 밤에도 그대로"))
        assertEquals(false, foreign("若我落下淚滴能否換來一點同情", "不急著抵達 只想再聽一遍"))
        // Mandarin with an English hook stays as it is.
        assertEquals(false, foreign("我還在原地等著你回頭看我一眼", "Baby don't go away tonight", "就算全世界都已經離開"))
        assertEquals(false, foreign("", ""))
    }
}
