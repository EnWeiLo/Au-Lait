package com.music.bitchord.ui.player

import kotlin.math.abs
import kotlin.math.max

/** What of a film to leave off each side, as a share of the whole. */
internal data class Crop(val x: Float, val y: Float) {
    companion object { val None = Crop(0f, 0f) }
}

/**
 * The black bars a film brings inside its own picture, cinema shapes and old
 * square ones, so that they can be left off (the desktop's bars.ts).
 *
 * A night sky is dark along the top too. What tells a bar is that nothing is
 * ever seen in it, that it is matched on the other side, and that the picture
 * starts at it in a straight line. One bright spot in it, however late, and it
 * was no bar.
 */
internal class Bars {
    private class Pair(private val n: Int) {
        private var a = n
        private var b = n
        private var edgeA = 0
        private var edgeB = 0
        private var looks = 0

        /** [most] is the brightest thing in each line, [lit] how much of the line has something on it. */
        fun see(most: IntArray, lit: FloatArray) {
            var i = 0
            while (i < n && most[i] <= DARK) i++
            if (i == n) return
            var j = 0
            while (j < n && most[n - 1 - j] <= DARK) j++
            looks++
            if (i < a) { a = i; edgeA = 0 }
            if (j < b) { b = j; edgeB = 0 }
            // A line or so in, past what the edge itself blurs.
            if (i == a && lit[(i + 1).coerceAtMost(n - 1)] > 0.4f) edgeA++
            if (j == b && lit[(n - 2 - j).coerceAtLeast(0)] > 0.4f) edgeB++
        }

        val share: Float
            get() {
                if (looks < LOOKS || edgeA < EDGES || edgeB < EDGES || abs(a - b) > 2) return 0f
                val cut = max(a, b)
                // A line and a half more than was dark: what is left of one would show as a hairline.
                return if (cut < n * 0.025f || cut > n * 0.32f) 0f else (cut + 1.6f) / n
            }
    }

    private val rows = Pair(H)
    private val cols = Pair(W)
    val crop: Crop get() = Crop(cols.share, rows.share)

    /** A frame of [W] by [H], ARGB. */
    fun see(px: IntArray) {
        val rowMost = IntArray(H)
        val colMost = IntArray(W)
        val rowLit = FloatArray(H)
        val colLit = FloatArray(W)
        var most = 0
        for (y in 0 until H) for (x in 0 until W) {
            val c = px[y * W + x]
            val l = ((c shr 16 and 255) * 77 + (c shr 8 and 255) * 150 + (c and 255) * 29) shr 8
            if (l > rowMost[y]) rowMost[y] = l
            if (l > colMost[x]) colMost[x] = l
            if (l > LIT) { rowLit[y] += 1f / W; colLit[x] += 1f / H }
            if (l > most) most = l
        }
        // Faded out, it says nothing.
        if (most < 48) return
        rows.see(rowMost, rowLit)
        cols.see(colMost, colLit)
    }

    companion object {
        const val W = 192
        const val H = 180
        private const val DARK = 20
        private const val LIT = 34
        private const val LOOKS = 8
        private const val EDGES = 3

        /** What has been made out of each film, so that one played again is right from its first frame. */
        private val known = LinkedHashMap<String, Bars>()
        fun of(videoId: String): Bars = (known.remove(videoId) ?: Bars()).also {
            known[videoId] = it
            if (known.size > 40) known.remove(known.keys.first())
        }

        /** [px], a frame of [W] by [H], without what [crop] leaves off, down to the size [Aura] reads. */
        fun shrink(px: IntArray, crop: Crop, into: IntArray) {
            val left = W * crop.x
            val top = H * crop.y
            val w = (W - left * 2) / Aura.EYE_W
            val h = (H - top * 2) / Aura.EYE_H
            for (y in 0 until Aura.EYE_H) for (x in 0 until Aura.EYE_W) {
                val x0 = (left + x * w).toInt().coerceIn(0, W - 1)
                val x1 = (left + (x + 1) * w).toInt().coerceIn(x0 + 1, W)
                val y0 = (top + y * h).toInt().coerceIn(0, H - 1)
                val y1 = (top + (y + 1) * h).toInt().coerceIn(y0 + 1, H)
                var r = 0
                var g = 0
                var b = 0
                for (v in y0 until y1) for (u in x0 until x1) {
                    val c = px[v * W + u]
                    r += c shr 16 and 255
                    g += c shr 8 and 255
                    b += c and 255
                }
                val n = (x1 - x0) * (y1 - y0)
                into[y * Aura.EYE_W + x] = (0xFF shl 24) or (r / n shl 16) or (g / n shl 8) or (b / n)
            }
        }
    }
}
