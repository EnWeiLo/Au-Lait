package com.music.bitchord.ui.player

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.layout.layout
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.music.bitchord.ui.graphics.imageBitmapOf
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.exp
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.sqrt
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

/** How a picture's colour goes out over the page round it. */
internal class AuraManner(
    /** What the colour runs out into, ARGB. */
    val ground: Int,
    /** 1 joins on to the picture; less stands back from it, as light does. */
    val strength: Float,
    /** How much richer than the picture. */
    val rich: Float,
    /** How far into the picture to look for colour, 0 for the very rim: a film with black bars has none at its edge. */
    val depth: Float,
    /** Larger runs out sooner. */
    val fall: Float,
) {
    companion object {
        val Light = AuraManner(0xFF000000.toInt(), 0.72f, 1.15f, 0.34f, 1.9f)
        fun paperOn(ground: Color) = AuraManner(ground.toArgb(), 1f, 1f, 0f, 1.15f)
    }
}

/**
 * Colour let out of the edges of a picture over the page round it: a screen in
 * a dark room, or a cover that goes on past its own border (the desktop's
 * aura.ts, step for step).
 *
 * Worked out on a small grid laid over the page. Every square is a mixture of
 * the whole rim of the picture, the nearest most of all, so the left of the
 * page takes after the left of the picture. How far it has come to the edge of
 * the page says how much of the ground is mixed in.
 */
internal class Aura(val cols: Int, val rows: Int) {
    /** The rim as it is lit now, on its way to what the picture says. */
    private val lit = FloatArray(RIM * 3)
    private val told = FloatArray(RIM * 3)
    private var fresh = true
    private var spot: Rect? = null
    private val far = FloatArray(cols * rows)
    private val way = FloatArray(cols * rows)
    private val share = FloatArray(cols * rows * RIM)

    /** The picture's place on the page, in squares. */
    fun place(at: Rect) {
        val was = spot
        if (was != null && abs(was.left - at.left) + abs(was.top - at.top) + abs(was.width - at.width) + abs(was.height - at.height) < 0.05f) return
        spot = at
        val px = FloatArray(RIM)
        val py = FloatArray(RIM)
        for (i in 0 until EYE_W) {
            px[i] = at.left + (i + 0.5f) / EYE_W * at.width
            px[EYE_W + i] = px[i]
            py[i] = at.top
            py[EYE_W + i] = at.bottom
        }
        for (i in 0 until EYE_H) {
            py[EYE_W * 2 + i] = at.top + (i + 0.5f) / EYE_H * at.height
            py[EYE_W * 2 + EYE_H + i] = py[EYE_W * 2 + i]
            px[EYE_W * 2 + i] = at.left
            px[EYE_W * 2 + EYE_H + i] = at.right
        }
        // Where there is next to no room the page's edge cuts the colour off, rather than choke it.
        val least = max(cols, rows) * 0.13f
        val roomL = max(at.left, least)
        val roomR = max(cols - at.right, least)
        val roomT = max(at.top, least)
        val roomB = max(rows - at.bottom, least)
        for (r in 0 until rows) for (c in 0 until cols) {
            val k = r * cols + c
            val x = c + 0.5f
            val y = r + 0.5f
            val dx = if (x < at.left) (at.left - x) / roomL else if (x > at.right) (x - at.right) / roomR else 0f
            val dy = if (y < at.top) (at.top - y) / roomT else if (y > at.bottom) (y - at.bottom) / roomB else 0f
            far[k] = min(1f, hypot(dx, dy))
            way[k] = atan2(y - at.center.y, x - at.center.x)
            val base = k * RIM
            var total = 0f
            for (s in 0 until RIM) {
                val ax = px[s] - x
                val ay = py[s] - y
                val d = ax * ax + ay * ay + 0.6f
                val v = 1f / (d * sqrt(d))
                share[base + s] = v
                total += v
            }
            for (s in 0 until RIM) share[base + s] /= total
        }
    }

    /** Reads the rim off a picture of [EYE_W] by [EYE_H], ARGB. */
    fun look(px: IntArray, manner: AuraManner) {
        fun read(slot: Int, x: Int, y: Int, sx: Int, sy: Int, of: Int) {
            val deep = max(1, (of * manner.depth).roundToInt())
            var r = 0f
            var g = 0f
            var b = 0f
            var total = 0f
            for (i in 0 until deep) {
                val c = px[(y + sy * i) * EYE_W + x + sx * i]
                val pr = (c shr 16 and 255).toFloat()
                val pg = (c shr 8 and 255).toFloat()
                val pb = (c and 255).toFloat()
                val w = if (deep == 1) 1f else (0.02f + (0.3f * pr + 0.59f * pg + 0.11f * pb) / 255f) * (1f - i.toFloat() / deep * 0.75f)
                r += pr * w
                g += pg * w
                b += pb * w
                total += w
            }
            val grey = (0.3f * r + 0.59f * g + 0.11f * b) / total
            told[slot * 3] = (grey + (r / total - grey) * manner.rich).coerceIn(0f, 255f)
            told[slot * 3 + 1] = (grey + (g / total - grey) * manner.rich).coerceIn(0f, 255f)
            told[slot * 3 + 2] = (grey + (b / total - grey) * manner.rich).coerceIn(0f, 255f)
        }
        for (i in 0 until EYE_W) {
            read(i, i, 0, 0, 1, EYE_H)
            read(EYE_W + i, i, EYE_H - 1, 0, -1, EYE_H)
        }
        for (i in 0 until EYE_H) {
            read(EYE_W * 2 + i, 0, i, 1, 0, EYE_W)
            read(EYE_W * 2 + EYE_H + i, EYE_W - 1, i, -1, 0, EYE_W)
        }
    }

    /** [dt] seconds nearer to what was last read, [level] of it; [slow] seconds take it two thirds of the way. */
    fun ease(dt: Float, slow: Float, level: Float = 1f) {
        val k = if (fresh) 1f else 1f - exp(-dt / slow)
        fresh = false
        for (i in lit.indices) lit[i] += (told[i] * level - lit[i]) * k
    }

    /** The page as it is lit, ARGB, a square to each; [at] seconds move it about a little. */
    fun draw(at: Float, manner: AuraManner): IntArray {
        val out = IntArray(cols * rows)
        val gr = (manner.ground shr 16 and 255).toFloat()
        val gg = (manner.ground shr 8 and 255).toFloat()
        val gb = (manner.ground and 255).toFloat()
        var seed = (at * 1000f).toInt() or 1
        for (k in out.indices) {
            val a = way[k]
            val stir = 1f + 0.13f * sin(a * 2 + at * 0.31f) + 0.09f * sin(a * 3 - at * 0.23f + 1.7f)
            val near = (1f - min(1f, far[k] * stir)).pow(manner.fall) * manner.strength
            var r = 0f
            var g = 0f
            var b = 0f
            if (near > 0.002f) {
                val base = k * RIM
                for (s in 0 until RIM) {
                    val w = share[base + s]
                    r += lit[s * 3] * w
                    g += lit[s * 3 + 1] * w
                    b += lit[s * 3 + 2] * w
                }
            }
            // A hair of noise: a dark colour running out to black over a whole screen shows steps without it.
            seed = seed xor (seed shl 13); seed = seed xor (seed ushr 17); seed = seed xor (seed shl 5)
            val n = if (near > 0.002f) (seed and 255) / 255f else 0.5f
            val far = 1f - near
            out[k] = (0xFF shl 24) or
                ((r * near + gr * far + n).toInt().coerceIn(0, 255) shl 16) or
                ((g * near + gg * far + n).toInt().coerceIn(0, 255) shl 8) or
                (b * near + gb * far + n).toInt().coerceIn(0, 255)
        }
        return out
    }

    companion object {
        /** The rim is read off a picture this size: so many along the top and foot, so many down each side. */
        const val EYE_W = 32
        const val EYE_H = 18
        private const val RIM = (EYE_W + EYE_H) * 2
        internal const val LONG = 96
    }
}

/**
 * The colour round whatever stands at [place], over the whole page. [glance]
 * fills in the picture as it is just now, and says whether there was one; a
 * [live] one is asked again and again, any other once for each [mark].
 */
@Composable
internal fun AuraLight(
    place: () -> Rect,
    glance: suspend (IntArray) -> Boolean,
    live: Boolean,
    /** The film is stopped: the light goes down to its embers. */
    still: Boolean,
    manner: AuraManner,
    mark: Any?,
    shown: Boolean,
    modifier: Modifier = Modifier,
) {
    val alpha by animateFloatAsState(if (shown) 1f else 0f, tween(1_600), label = "aura")
    var picture by remember { mutableStateOf<ImageBitmap?>(null) }
    var size by remember { mutableStateOf(IntSize.Zero) }
    val where by rememberUpdatedState(place)
    val see by rememberUpdatedState(glance)
    val how by rememberUpdatedState(manner)
    val stopped by rememberUpdatedState(still)
    val past = with(LocalDensity.current) { PAST.roundToPx() }
    LaunchedEffect(shown, live, mark, size) {
        if (!shown || size.width == 0 || size.height == 0) return@LaunchedEffect
        val w = size.width.toFloat()
        val h = size.height.toFloat()
        val cols = if (w >= h) Aura.LONG else (Aura.LONG * w / h).roundToInt().coerceAtLeast(24)
        val rows = if (w >= h) (Aura.LONG * h / w).roundToInt().coerceAtLeast(24) else Aura.LONG
        val aura = Aura(cols, rows)
        val eye = IntArray(Aura.EYE_W * Aura.EYE_H)
        var read = false
        val from = System.nanoTime()
        var last = from
        while (true) {
            if ((live || !read) && see(eye)) { aura.look(eye, how); read = true }
            if (read) {
                val now = System.nanoTime()
                val r = where()
                val spot = Rect((r.left + past) / w * cols, (r.top + past) / h * rows, (r.right + past) / w * cols, (r.bottom + past) / h * rows)
                val dt = (now - last) / 1e9f
                val level = if (stopped) 0.3f else 1f
                last = now
                picture = withContext(Dispatchers.Default) {
                    aura.place(spot)
                    aura.ease(dt, 0.7f, level)
                    imageBitmapOf(aura.draw((now - from) / 1e9f, how), cols, rows)
                }
            }
            delay(if (live) 90 else 140)
        }
    }
    // Spread by the enlarging alone: the squares differ little enough from one to the next, and a blur the
    // size of the screen is a lot to ask of a tablet several times a second.
    Canvas(
        modifier.fillMaxSize().clipToBounds()
            .layout { measurable, c ->
                val placeable = measurable.measure(Constraints.fixed(c.maxWidth + past * 2, c.maxHeight + past * 2))
                layout(c.maxWidth, c.maxHeight) { placeable.place(-past, -past) }
            }
            .onSizeChanged { size = it }
            .graphicsLayer { this.alpha = alpha },
    ) {
        val image = picture ?: return@Canvas
        if (alpha > 0f) drawImage(image, dstOffset = IntOffset.Zero, dstSize = IntSize(this.size.width.roundToInt(), this.size.height.roundToInt()), filterQuality = FilterQuality.Medium)
    }
}

private val PAST = 26.dp
