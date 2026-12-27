package com.music.bitchord.data.lyrics

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.io.File

class ChineseScriptTest {
    @Before fun setUp() {
        ChineseScript.source = { File("src/main/assets/chinese/st.txt").inputStream() }
        ChineseScript.wanted = { true }
    }

    private fun check(from: String, to: String) = assertEquals(to, ChineseScript.toTraditional(from))

    @Test fun `the word decides which character it is`() {
        check("她的头发", "她的頭髮")
        check("我们出发吧", "我們出發吧")
        check("以后的皇后", "以後的皇后")
        check("心里几公里", "心裡幾公里")
        check("干杯 别干涉 干净", "乾杯 別干涉 乾淨")
        check("只剩一只猫", "只剩一隻貓")
        check("听着台湾的台风", "聽著台灣的颱風")
        check("吃面 面对", "吃麵 面對")
        check("钟声 一见钟情", "鐘聲 一見鍾情")
        check("为了爱 love 你", "為了愛 love 你")
    }

    @Test fun `judged over the whole song, and never Japanese or already Traditional`() {
        assertTrue(ChineseScript.isSimplified(listOf("以后", "我们说好的")))
        assertFalse(ChineseScript.isSimplified(listOf("我們說好的", "皇后", "台北", "公里")))
        assertFalse(ChineseScript.isSimplified(listOf("国会 学校", "君の声")))
        assertFalse(ChineseScript.isSimplified(listOf("hello", "")))
        val kept = listOf(LyricLine(1, "天后 乾杯"), LyricLine(2, "說不出口"))
        assertSame(kept, ChineseScript.lines(kept))
    }

    @Test fun `a word sung in two pieces keeps its timing and its meaning`() {
        val line = LyricLine(
            1_000, "你的头发",
            words = listOf(LyricWord(1_000, 1_200, "你的"), LyricWord(1_200, 1_500, "头"), LyricWord(1_500, 2_000, "发")),
            background = LyricLine(1_500, "说"),
        )
        val out = ChineseScript.lines(listOf(line)).single()
        assertEquals("你的頭髮", out.text)
        assertEquals(listOf("你的", "頭", "髮"), out.words.map { it.text })
        assertEquals(listOf(1_000L, 1_200L, 1_500L), out.words.map { it.startMs })
        assertEquals("說", out.background?.text)
    }

    @Test fun `left alone for a reader of Simplified`() {
        ChineseScript.wanted = { false }
        val lines = listOf(LyricLine(1, "我们"))
        assertSame(lines, ChineseScript.lines(lines))
    }
}
