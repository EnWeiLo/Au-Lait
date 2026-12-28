package com.music.bitchord.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathMeasure
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.sp
import com.music.bitchord.ui.player.inkSerif
import kotlin.math.exp
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin

/** Where the opening is played, and where on the home page it is to end. */
object OpeningStage {
    var running by mutableStateOf(false)
        private set

    /** The mark at the head of the home page, once that has been laid out. */
    var home by mutableStateOf<Rect?>(null)

    fun begin() { running = true }

    internal fun end() { running = false }
}

/**
 * The app opening: in the dark a light draws the glass, the au lait is poured
 * and swings to rest in the mark's own wave, the name comes up, and the mark
 * goes to its place on the home page, which is loading under all this.
 */
@Composable
fun Opening() {
    var at by remember { mutableFloatStateOf(0f) }
    LaunchedEffect(Unit) {
        // The first pages of the app are heavy to lay out. Nothing is drawn yet, so
        // that is waited for here, where it can't be seen.
        var last = withFrameNanos { it }
        val from = last
        var easy = 0
        while (easy < 3 && last - from < 900_000_000L) {
            val now = withFrameNanos { it }
            easy = if (now - last < 40_000_000L) easy + 1 else 0
            last = now
        }
        while (at < OpeningArt.END) {
            val now = withFrameNanos { it }
            // A frame that came late is a pause, not a jump.
            at += min((now - last) / 1e9f, 0.034f)
            last = now
        }
        OpeningStage.end()
    }
    val serif = inkSerif()
    val measurer = rememberTextMeasurer()
    val name = remember(serif, measurer) {
        measurer.measure("Au Lait", TextStyle(fontFamily = serif, fontWeight = FontWeight.Light, fontSize = 33.sp, letterSpacing = 6.sp))
    }
    val art = remember { OpeningArt() }
    val glass = MaterialTheme.colorScheme.onBackground
    Canvas(Modifier.fillMaxSize().pointerInput(Unit) { detectTapGestures { if (at < OpeningArt.LEAVES) at = OpeningArt.LEAVES } }) {
        with(art) { draw(at, OpeningStage.home, glass, name) }
    }
}

/** The opening at any moment of it, in seconds. */
internal class OpeningArt {
    private val ring = PathParser().parsePathString(RING).toPath()
    private val bowl = PathParser().parsePathString(BOWL).toPath()
    private val measure = PathMeasure().apply { setPath(ring, false) }
    private val foam = curve(28f, 50f, 36f, 44.5f, 42f, 45.5f, 50f, 51f, 58f, 56.5f, 66f, 57.5f, 82f, 50f)
    private val coffee = curve(28f, 55f, 36f, 49.5f, 42f, 50.5f, 50f, 56f, 58f, 61.5f, 66f, 62f, 82f, 54.5f)
    private val line = Path()
    private val body = Path()

    fun DrawScope.draw(t: Float, home: Rect?, glass: Color, name: TextLayoutResult?) {
        val dark = 1f - seg(t, 1.40f, 1.88f)
        drawRect(Color.Black.copy(alpha = dark))
        val f = inOut(seg(t, LEAVES, LANDS))
        val big = min(min(size.width, size.height) * 0.44f, 200f * density)
        val from = Offset(size.width / 2f, size.height * 0.457f)
        // With no home page to go to, it goes out where it is.
        val to = home?.center ?: from
        val high = big + ((home?.height ?: big) - big) * f
        val fy = f * f * (3f - 2f * f) * 0.35f + f * 0.65f
        val gone = if (home == null) 1f - seg(t, LEAVES, 1.6f) else 1f
        if (gone > 0f) mark(Offset(from.x + (to.x - from.x) * f, from.y + (to.y - from.y) * fy), high / 55.4f, t, (1f - f) * (0.35f + 0.65f * seg(t, 0.1f, 0.7f)), lerp(PAPER, glass, f), gone)
        val told = out(seg(t, 0.62f, 0.98f)) * (1f - seg(t, 1.20f, 1.38f))
        if (told > 0f && name != null) {
            val x = size.width / 2f - name.size.width / 2f + 3f * density
            drawText(name, PAPER, Offset(x, from.y + big * 0.72f + 8f * density * (1f - told)), told)
        }
    }

    private fun DrawScope.mark(at: Offset, s: Float, t: Float, glow: Float, glass: Color, gone: Float) = withTransform({
        translate(at.x, at.y)
        scale(s, s, Offset.Zero)
        translate(-54.1f, -54f)
    }) {
        clipPath(bowl) {
            pour(foam, t, 0f)?.let { drawPath(it, MILK, gone) }
            pour(coffee, t, 0.035f)?.let { drawPath(it, COFFEE, gone) }
        }
        val drawn = inOut(seg(t, 0.06f, 0.56f))
        if (drawn > 0f) {
            val part = if (drawn >= 1f) ring else line.apply { reset(); measure.getSegment(0f, measure.length * drawn, this, true) }
            // Light around the line, thinning outwards.
            if (glow > 0f) for ((w, a) in GLOW) drawPath(part, LIGHT.copy(alpha = a * glow * gone), style = Stroke(w, cap = StrokeCap.Round, join = StrokeJoin.Round))
            drawPath(part, glass, gone, Stroke(2.9f, cap = StrokeCap.Round, join = StrokeJoin.Round))
            if (drawn < 1f) {
                val p = measure.getPosition(measure.length * drawn)
                drawCircle(Brush.radialGradient(0f to Color(0xF2FFFAF0), 0.22f to Color(0x8CFFE4B9), 1f to Color(0x00FFD296), center = p, radius = 11f), 11f, p)
            }
        }
    }

    /** The surface [d] behind the first drop: it rises, swings, and lies still as the mark has it. */
    private fun pour(points: FloatArray, t: Float, d: Float): Path? {
        val q = t - 0.34f - d
        if (q <= 0f) return null
        val low = (1f - out(seg(t, 0.34f + d, 0.86f + d))) * 36f
        val a = 6.2f * exp(-3.6f * q)
        body.reset()
        for (i in points.indices step 2) {
            val x = points[i]
            val u = (x - 55f) / 27f
            val y = points[i + 1] + low + a * (u * sin(11f * q) + 0.45f * sin(3.1f * u + 13.75f * q))
            if (i == 0) body.moveTo(x, y) else body.lineTo(x, y)
        }
        body.lineTo(82f, 92f)
        body.lineTo(28f, 92f)
        body.close()
        return body
    }

    companion object {
        /** When the mark starts for its place, when it is there, and when all is done. */
        const val LEAVES = 1.28f
        const val LANDS = 1.78f
        const val END = 1.90f

        private val PAPER = Color(0xFFF4EADB)
        private val LIGHT = Color(0xFFFFE2B4)
        private val MILK = Color(0xFFF1E6D2)
        private val COFFEE = Brush.verticalGradient(0f to Color(0xFFEBCFA9), 0.45f to Color(0xFFC99A6B), 1f to Color(0xFF8F5B38), startY = 50f, endY = 84f)
        private val GLOW = listOf(12f to 0.022f, 9.6f to 0.032f, 7.6f to 0.045f, 5.8f to 0.07f, 4.4f to 0.11f)
        private const val RING = "M73.20,44.99 A10.4,10.4 0 0 1 73.20,63.01 L45.45,79.03 A10.4,10.4 0 0 1 29.85,70.02 L29.85,37.98 A10.4,10.4 0 0 1 45.45,28.97 Z"
        private const val BOWL = "M71.60,47.76 A7.2,7.2 0 0 1 71.60,60.24 L43.85,76.26 A7.2,7.2 0 0 1 33.05,70.02 L33.05,37.98 A7.2,7.2 0 0 1 43.85,31.74 Z"

        private fun seg(t: Float, a: Float, b: Float) = ((t - a) / (b - a)).coerceIn(0f, 1f)
        private fun out(x: Float) = 1f - (1f - x).pow(3)
        private fun inOut(x: Float) = if (x < 0.5f) 4f * x * x * x else 1f - (-2f * x + 2f).pow(3) / 2f

        /** Points along a run of cubic curves. */
        private fun curve(vararg p: Float): FloatArray {
            val made = ArrayList<Float>()
            var i = 0
            while (i + 7 < p.size) {
                for (k in 0..STEPS) {
                    val u = k / STEPS.toFloat()
                    val v = 1f - u
                    for (j in 0..1) made += v * v * v * p[i + j] + 3f * v * v * u * p[i + 2 + j] + 3f * v * u * u * p[i + 4 + j] + u * u * u * p[i + 6 + j]
                }
                i += 6
            }
            return made.toFloatArray()
        }

        private const val STEPS = 16
    }
}
