package com.music.bitchord.ui.player

import androidx.compose.ui.graphics.luminance
import org.junit.Assert.assertTrue
import org.junit.Test

class SleeveToneTest {
    private fun tone(vararg colours: Int) = SleeveTone.of(IntArray(64 * 64) { colours[it % colours.size] }, 64, 64)

    @Test fun `paper is always dark enough to read warm white on`() {
        for (c in listOf(0xFFFFFFFF, 0xFFFFE600, 0xFF00FFFF, 0xFFFF0000, 0xFF000000, 0xFF808080, 0xFFFF9A20)) {
            val t = tone(c.toInt())
            for (p in listOf(t.base, t.glow, t.deep)) assertTrue("$c", (0.78f + 0.05f) / (p.luminance() + 0.05f) > 7f)
        }
    }

    @Test fun `an orange cover is caramel, a blue one blue, a grey one nearly grey`() {
        tone(0xFFFF9A20.toInt()).glow.let { assertTrue(it.red > it.green * 1.4f && it.green > it.blue) }
        tone(0xFF2050E0.toInt(), 0xFFFFFFFF.toInt()).glow.let { assertTrue(it.blue > it.red * 1.5f) }
        tone(0xFF777777.toInt()).glow.let { assertTrue(it.red - it.blue < 0.08f) }
    }
}
