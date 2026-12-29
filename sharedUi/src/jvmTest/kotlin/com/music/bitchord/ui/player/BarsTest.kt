package com.music.bitchord.ui.player

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class BarsTest {
    /** Lines of black at the top and foot of a lit picture, which [spoil] may write on. */
    private fun frame(top: Int, foot: Int, spoil: (Int, Int) -> Int? = { _, _ -> null }) = IntArray(Bars.W * Bars.H) {
        val x = it % Bars.W
        val y = it / Bars.W
        val v = spoil(x, y) ?: if (y < top || y >= Bars.H - foot) 3 else 90 + (x * 7 + y * 3) % 60
        (0xFF shl 24) or (v shl 16) or (v shl 8) or v
    }

    private fun after(n: Int, px: IntArray) = Bars().apply { repeat(n) { see(px) } }

    @Test fun `bars are found once they have been looked at a while`() {
        assertEquals(0f, after(3, frame(23, 23)).crop.y)
        val crop = after(10, frame(23, 24)).crop
        assertEquals(0f, crop.x)
        assertTrue(crop.y >= 24f / Bars.H && crop.y < 28f / Bars.H)
    }

    @Test fun `a night sky is no bar`() {
        assertEquals(0f, after(20, frame(30, 0)).crop.y)
        val hills = frame(0, 0) { x, y -> val e = 20 + kotlin.math.abs(x - 96) * 0.4f; if (y < e || y > Bars.H - e) 4 else 120 }
        assertEquals(0f, after(20, hills).crop.y)
    }

    @Test fun `a bar is given up the moment something shows in it, and not for a fade to black`() {
        val bars = after(10, frame(23, 23))
        bars.see(IntArray(Bars.W * Bars.H) { 0xFF shl 24 })
        assertTrue(bars.crop.y > 0f)
        bars.see(frame(23, 23) { x, y -> if (y in Bars.H - 12..Bars.H - 6 && x in 60..130) 220 else null })
        assertEquals(0f, bars.crop.y)
    }

    @Test fun `the light is read from inside the bars`() {
        val into = IntArray(Aura.EYE_W * Aura.EYE_H)
        val px = frame(23, 23)
        Bars.shrink(px, after(10, px).crop, into)
        assertTrue(into.all { it and 255 >= 80 })
    }
}
