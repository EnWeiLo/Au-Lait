package com.music.bitchord

import com.music.bitchord.data.lyrics.LyricLine
import com.music.bitchord.flowrics.FlowLyrics
import com.music.bitchord.flowrics.LyricPairing
import com.music.bitchord.flowrics.LyricPairing.Told
import com.music.bitchord.flowrics.LyricWord
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class FlowLyricsTest {
    private fun lines(vararg text: String) = text.mapIndexed { i, t -> LyricLine(timeMs = i * 3000L, text = t) }

    @Test
    fun `each line gets the translation of what it sings`() {
        assertEquals(
            listOf("", "雨停在窗邊", "我搭上末班車", "慢慢回家"),
            LyricPairing.pair(
                lines("", "The rain has stopped by the window", "I caught the last train", "Slowly going home"),
                listOf(Told("Song - Band", ""), Told("The rain has stopped, by the window", "雨停在窗邊"), Told("I caught the last train", "我搭上末班車"), Told("slowly going home!", "慢慢回家")),
            ),
        )
    }

    @Test
    fun `lines broken in different places still find each other`() {
        // Theirs runs two of ours together, and splits a third.
        assertEquals(
            listOf("雨停了 我還在等", "雨停了 我還在等", "末班車　載著我們回家"),
            LyricPairing.pair(
                lines("雨が止んだ窓辺で", "まだ待っている", "最後の電車が僕らを家へ運ぶ"),
                listOf(Told("雨が止んだ窓辺で まだ待っている", "雨停了 我還在等"), Told("最後の電車が", "末班車"), Told("僕らを家へ運ぶ", "載著我們回家")),
            ),
        )
    }

    @Test
    fun `a chorus sung twice is translated twice`() {
        val told = listOf(Told("Stay a little longer", "再待一會"), Told("The night is young", "夜還長"), Told("Stay a little longer", "多留一下"))
        assertEquals(listOf("再待一會", "夜還長", "多留一下"), LyricPairing.pair(lines("Stay a little longer", "The night is young", "Stay a little longer"), told))
    }

    @Test
    fun `another song's words are refused`() {
        assertNull(LyricPairing.pair(lines("The rain has stopped by the window", "I caught the last train"), listOf(Told("Dancing under neon", "霓虹下跳舞"), Told("Never look behind", "不要回頭"))))
    }

    @Test
    fun `the quoted name is the song only when nothing else is`() {
        assertEquals("夜明けの歌", FlowLyrics.query("ある歌手「夜明けの歌」 Official Music Video", "ある歌手", 1L).title)
        assertEquals(true, FlowLyrics.query("夜明けの歌「劇場版 主題歌」", "ある歌手", 1L).title.startsWith("夜明けの歌"))
        assertEquals("Blue Door", FlowLyrics.query("Some Band - Blue Door (Official Video)", "Some Band", 1L).title)
        // Not a singer: the song keeps its whole name.
        assertEquals("Blue Door - Night Version", FlowLyrics.query("Blue Door - Night Version", "Some Band", 1L).title)
        val label = FlowLyrics.query("[MV] Mina 'Blue Door' Official MV", "Label Channel", 1L)
        assertEquals("Blue Door" to "Mina", label.title to label.artist)
        assertEquals("Don't Stop the Rain", FlowLyrics.query("Don't Stop the Rain", "Some Band", 1L).title)
        assertEquals("花の歌", FlowLyrics.query("MINA「花の歌」Official Music Video　(MINA - Flower Song)", "MINA", 1L).title)
        val channel = FlowLyrics.query("山田りら「花の歌」Official Music Video", "山田りら / Rira Official", 1L)
        assertEquals("花の歌", channel.title)
        assertEquals("山田りら / Rira", channel.artist)
        assertEquals("Yellow", FlowLyrics.query("Yellow", "Somebody - Topic", 1L).title)
        assertEquals("Somebody", FlowLyrics.query("Yellow", "Somebody - Topic", 1L).artist)
    }

    @Test
    fun `split latin words are one word sung in parts`() {
        val w = FlowLyrics.words(listOf(LyricWord(0, 100, "e"), LyricWord(100, 300, "nough "), LyricWord(400, 100, "now"), LyricWord(500, 100, "雨"), LyricWord(600, 100, "停")))
        assertEquals(listOf("enough", "now", "雨", "停"), w.map { it.text })
        assertEquals(2, w[0].syllables.size)
        assertEquals(400L, w[0].endMs)
    }
}
