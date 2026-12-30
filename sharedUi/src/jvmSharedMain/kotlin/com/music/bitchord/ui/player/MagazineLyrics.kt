package com.music.bitchord.ui.player

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.LongState
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.sp
import coil3.SingletonImageLoader
import coil3.compose.LocalPlatformContext
import coil3.request.ImageRequest
import coil3.request.SuccessResult
import com.music.bitchord.data.lyrics.LyricLine
import com.music.bitchord.data.model.artworkAt
import com.music.bitchord.sharedui.resources.Res
import com.music.bitchord.sharedui.resources.au_lait_serif_light
import com.music.bitchord.sharedui.resources.au_lait_serif_semi
import com.music.bitchord.ui.graphics.forPixelAccess
import com.music.bitchord.ui.graphics.toImageBitmap
import com.music.bitchord.ui.theme.Ink
import java.text.BreakIterator
import java.util.Locale
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.jetbrains.compose.resources.Font

/**
 * The line being sung, set as a page rather than printed as a caption.
 *
 * One word of the line is made large and the rest kept small beside it, in a
 * light serif; where it all sits changes from line to line within a manner the
 * song keeps from start to finish. A line that comes back, which is what a
 * chorus is, takes the whole page instead.
 */
@Composable
internal fun MagazineLyrics(
    lines: List<LyricLine>,
    trackKey: String,
    playhead: LyricPlayhead,
    isPlaying: Boolean,
    modifier: Modifier = Modifier,
    /** Set over a cover: read for where it is quiet and how light it is. Null on plain black. */
    coverUrl: String? = null,
    active: Boolean = true,
    /** Stands in for the song's own clock, for words that belong to no moment of it. */
    time: LongState? = null,
    /** Nothing else on the screen: the type is set for the room there is. */
    grand: Boolean = false,
    /** The same lines in the reader's language, set small at the foot of each. */
    notes: List<LyricLine>? = null,
    /** A low, wide space under a picture: a row or two, in the middle. */
    strip: Boolean = false,
) {
    if (lines.none { it.timeMs > 0L }) return
    val clock: LongState = time ?: rememberLyricClock(trackKey, playhead, isPlaying, active)
    val chorus = remember(lines) { MagazineSetter.chorusOf(lines) }
    val index by remember(lines, clock) { derivedStateOf { lines.indexOfLast { it.timeMs <= clock.longValue } } }
    val serif = FontFamily(
        Font(Res.font.au_lait_serif_light, FontWeight.Light),
        Font(Res.font.au_lait_serif_semi, FontWeight.SemiBold),
    )
    val measurer = rememberTextMeasurer(cacheSize = 96)
    val density = LocalDensity.current
    val map = rememberCoverMap(coverUrl)
    BoxWithConstraints(modifier) {
        val size = Size(constraints.maxWidth.toFloat(), constraints.maxHeight.toFloat())
        if (size.width < 40f || size.height < 40f) return@BoxWithConstraints
        val line = lines.getOrNull(index)?.takeUnless { it.isGap } ?: return@BoxWithConstraints
        // Kept clear for as long as the song has notes, so its lines don't shift about.
        val notePx = with(density) { (if (grand) 19.sp else 16.sp).toPx() }.let { if (strip) it.coerceAtMost(size.height * 0.13f) else it }
        val foot = if (notes == null) 0f else notePx * (if (strip) 1.7f else 3.6f)
        val page = remember(line, index, size, serif, density, map, grand, foot, strip) {
            MagazineSetter(measurer, serif, density, Size(size.width, size.height - foot), trackKey.hashCode(), firm = coverUrl != null, grand = grand, strip = strip)
                .set(line, index, index in chorus, map)
        }
        val note = remember(page, notes) {
            val text = notes?.noteFor(index, line) ?: return@remember null
            val gutter = size.width * 0.065f
            val right = !strip && page.bounds.center.x > size.width * 0.58f
            val laid = measurer.measure(
                text,
                TextStyle(
                    fontFamily = serif, fontWeight = FontWeight.Light, fontSize = with(density) { notePx.toSp() }, lineHeight = with(density) { (notePx * 1.45f).toSp() },
                    textAlign = if (strip) androidx.compose.ui.text.style.TextAlign.Center else if (right) androidx.compose.ui.text.style.TextAlign.End else androidx.compose.ui.text.style.TextAlign.Start,
                ),
                overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis, maxLines = if (strip) 1 else 2,
                constraints = Constraints(maxWidth = (size.width - gutter * 2).toInt()),
            )
            val x = if (strip) (size.width - laid.size.width) / 2f else if (right) minOf(page.bounds.right, size.width - gutter) - laid.size.width else page.bounds.left
            laid to Offset(
                x.coerceIn(gutter, maxOf(gutter, size.width - gutter - laid.size.width)),
                (page.bounds.bottom + if (strip) 0f else notePx * 0.35f).coerceAtMost(size.height - laid.size.height),
            )
        }
        val until = lines.getOrNull(index + 1)?.timeMs ?: line.sungUntilMs?.plus(1_500L) ?: (line.timeMs + 6_000L)
        val length = (until - line.timeMs).coerceAtLeast(300L).toFloat()
        val onCover = coverUrl != null
        val dark = onCover && map != null && map.light(page.bounds, size) > 0.70f
        val ink = if (dark) Color(0xFF16130F) else if (onCover) Color.White else Ink.Paper
        val shade = if (onCover && !dark) Shadow(Color.Black.copy(alpha = 0.55f), Offset(0f, 1f), 14f) else null
        Canvas(Modifier.matchParentSize().semantics { contentDescription = line.text }) {
            // Read here only: a frame of the song is a redraw and nothing more.
            val now = clock.longValue
            val at = (now - line.timeMs).toFloat()
            // A line gone by in a moment is set in a moment.
            val pace = (length / 2_600f).coerceIn(0.35f, 1f)
            val leave = 1f - ((at - (length - LEAVE_MS * pace)) / (LEAVE_MS * pace)).coerceIn(0f, 1f)
            val arrive = SETTLE.transform((at / (900f * pace)).coerceIn(0f, 1f))
            if (onCover) {
                val b = page.bounds
                val veil = (if (dark) Color.White else Color.Black).copy(alpha = (if (dark) 0.34f else 0.46f) * arrive * leave)
                // An oval that has faded to nothing by its own rim, and may run past the
                // sleeve's slot: cut off at the slot it showed as a dark box on the art.
                val pad = size.minDimension * 0.16f
                val rx = b.width * 0.62f + pad
                val ry = b.height * 0.62f + pad
                fun of(part: Float) = veil.copy(alpha = veil.alpha * part)
                scale(1f, ry / rx, b.center) {
                    drawCircle(
                        Brush.radialGradient(
                            0f to veil, 0.3f to of(0.88f), 0.5f to of(0.62f), 0.7f to of(0.30f), 0.86f to of(0.09f), 1f to of(0f),
                            center = b.center, radius = rx,
                        ),
                        radius = rx, center = b.center,
                    )
                }
            }
            page.rule?.let { (from, to) ->
                drawLine(ink.copy(alpha = 0.55f * leave), from, Offset(from.x + (to.x - from.x) * arrive, from.y + (to.y - from.y) * arrive), 1f.coerceAtLeast(density.density * 0.6f))
            }
            note?.let { (laid, place) ->
                // After the line itself has landed.
                val t = SETTLE.transform(((at / pace - 520f) / 800f).coerceIn(0f, 1f))
                if (t > 0f) drawText(laid, ink, Offset(place.x, place.y + (1f - t) * notePx * 0.3f), t * leave * 0.66f, shade)
            }
            for (g in page.glyphs) {
                val t = SETTLE.transform(((at / pace - g.delay) / g.rise).coerceIn(0f, 1f))
                if (t <= 0f) continue
                // Where the words are timed they are dim until they are sung.
                val sung = g.sungAt?.let { ((now - it + 120f) / 260f).coerceIn(0f, 1f) } ?: 1f
                val alpha = t * leave * g.alpha * (0.42f + 0.58f * sung)
                if (g.large) {
                    // Comes up from under its own foot, the way type rises out of a press.
                    val h = g.layout.size.height.toFloat()
                    clipRect(g.x - h, g.y - h * 0.04f, g.x + g.layout.size.width + h, g.y + h * 1.04f) {
                        drawText(g.layout, ink, Offset(g.x, g.y + (1f - t) * h * 0.92f), alpha, shade)
                    }
                } else {
                    drawText(g.layout, ink, Offset(g.x, g.y + (1f - t) * g.layout.size.height * 0.22f), alpha, shade)
                }
            }
        }
    }
}

/** Whether the ordinary player sets its lyrics over the cover. Written by the app's settings. */
object MagazineOnCover {
    var enabled by mutableStateOf(true)
}

private const val LEAVE_MS = 420f
private val SETTLE = CubicBezierEasing(0.16f, 0.84f, 0.24f, 1f)

internal class PageGlyph(
    val layout: TextLayoutResult,
    val x: Float,
    val y: Float,
    val large: Boolean,
    val alpha: Float,
    val delay: Float,
    val rise: Float,
    val sungAt: Long?,
)

internal class LyricPage(val glyphs: List<PageGlyph>, val rule: Pair<Offset, Offset>?) {
    val bounds: Rect = if (glyphs.isEmpty()) Rect.Zero else Rect(
        glyphs.minOf { it.x }, glyphs.minOf { it.y },
        glyphs.maxOf { it.x + it.layout.size.width }, glyphs.maxOf { it.y + it.layout.size.height },
    )
}

/** Works out one line's page. Pure layout: nothing here knows about time passing. */
internal class MagazineSetter(
    private val measurer: TextMeasurer,
    private val serif: FontFamily,
    private val density: Density,
    private val size: Size,
    private val song: Int,
    /** Over a picture the small type is set heavier: hairlines get lost in it. */
    private val firm: Boolean = false,
    private val grand: Boolean = false,
    private val strip: Boolean = false,
) {
    private enum class Manner { FOOT, COLUMN, STEP, CORNER }

    /** A character, or a whole word where the script has them. [at] is its place in the line. */
    private data class Slug(val text: String, val at: Int, val space: Boolean, val wordEnd: Boolean = true)

    private val w = size.width
    private val h = size.height
    private val side = min(w, h)
    private val gutter = w * 0.065f
    private val grow = if (grand) 1.3f else 1f
    private val smallPx = with(density) { (side * 0.050f).coerceIn(15.sp.toPx(), 23.sp.toPx()) * grow }

    fun set(line: LyricLine, index: Int, chorus: Boolean, map: CoverMap?): LyricPage {
        val text = line.text.trim()
        val lead = line.text.indexOf(text)
        val (from, to) = keyWord(text)
        val before = units(text, 0, from, lead)
        val hero = units(text, from, to, lead)
        val after = units(text, to, text.length, lead)
        if (hero.isEmpty()) return LyricPage(emptyList(), null)
        val upright = hero.all { isCjk(it.text[0]) } && hero.size <= 5
        val all = before + hero + after
        val sung = times(line)
        if (strip) return strip(before, hero, after, sung)
        if (chorus && all.size <= 18) return full(all, hero, sung, index)
        // Two manners to a song, taken in turn; the cover may overrule which.
        val pool = when (Math.floorMod(song, 3)) {
            0 -> listOf(Manner.FOOT, Manner.STEP)
            1 -> listOf(Manner.COLUMN, Manner.CORNER)
            else -> listOf(Manner.STEP, Manner.COLUMN)
        }.filter { upright || it != Manner.COLUMN }.ifEmpty { listOf(Manner.FOOT) }
        val turn = Math.floorMod(index * 5 + (song ushr 4), pool.size)
        val choices = pool.indices.map { pool[(turn + it) % pool.size] }.flatMap { m -> listOf(m to false, m to true) }
            .let { if (index % 3 == 2) it.map { (m, f) -> m to !f } else it }
        val pages = choices.map { (m, flip) -> page(m, flip, before, hero, after, sung) }
        if (map == null) return pages.first()
        return pages.withIndex().minBy { (i, p) -> map.busy(p.bounds, size) + i * 0.05f }.value
    }

    private fun page(m: Manner, flip: Boolean, before: List<Slug>, hero: List<Slug>, after: List<Slug>, sung: (Int) -> Long?): LyricPage {
        val out = ArrayList<PageGlyph>()
        val count = before.size + hero.size
        val heroWidth = widthOf(hero, 1f)
        var rule: Pair<Offset, Offset>? = null
        when (m) {
            Manner.FOOT -> {
                val big = min((w - gutter * 2) / heroWidth, min(side * 0.27f * grow, h * 0.30f))
                val tail = rows(after, smallPx, w - gutter * 2)
                val head = rows(before, smallPx, w * 0.7f)
                val block = head.size * smallPx * LEAD + smallPx * 0.9f + big * 1.22f + tail.size * smallPx * LEAD
                val top = if (flip) h * 0.10f else h - gutter - block
                var y = top
                head.forEachIndexed { i, row -> out += row(row, smallPx, gutter, y + i * smallPx * LEAD, 0, before, sung) }
                y += head.size * smallPx * LEAD + smallPx * 0.45f
                if (head.isNotEmpty()) rule = Offset(gutter, y) to Offset(gutter + w * 0.16f, y)
                y += smallPx * 0.45f
                out += row(hero, big, gutter - big * 0.05f, y, before.size, hero, sung, large = true)
                y += big * 1.22f
                tail.forEachIndexed { i, row -> out += row(row, smallPx, gutter, y + i * smallPx * LEAD, count, after, sung) }
            }
            Manner.COLUMN -> {
                val big = min(h * 0.74f / (hero.size * 1.08f), min(w * 0.25f, side * 0.27f) * grow)
                val right = !flip
                val x = if (right) w - gutter - big else gutter + (smallPx * 1.7f) * columns(before, h * 0.55f)
                val y = h * 0.10f
                out += column(hero, big, x, y, before.size, hero, sung, large = true)
                // Read right to left: what comes first hangs to the right of the big word if there is room, else above-left.
                var cx = x - smallPx * 1.9f
                cx = hang(before, cx, y + big * 0.12f, h * 0.55f, 0, sung, out)
                hang(after, cx - if (before.isEmpty()) 0f else smallPx * 0.5f, y + big * 0.12f + smallPx * 2.2f, h * 0.62f, count, sung, out)
            }
            Manner.STEP -> {
                val big = min((w * 0.80f) / heroWidth, min(side * 0.24f * grow, h * 0.28f))
                val y0 = if (flip) h * 0.46f else h * 0.14f
                val head = rows(before, smallPx, w * 0.62f)
                head.forEachIndexed { i, row -> out += row(row, smallPx, gutter, y0 + i * smallPx * LEAD, 0, before, sung) }
                val y = y0 + head.size * smallPx * LEAD + smallPx * 0.7f
                val x = w - gutter - heroWidth * big
                if (head.isNotEmpty() && x - gutter > smallPx * 2) rule = Offset(gutter, y + big * 0.62f) to Offset(x - smallPx, y + big * 0.62f)
                out += row(hero, big, x, y, before.size, hero, sung, large = true)
                rows(after, smallPx, w * 0.62f).forEachIndexed { i, row ->
                    out += row(row, smallPx, w - gutter - widthOf(row, smallPx), y + big * 1.25f + smallPx * 0.3f + i * smallPx * LEAD, count, after, sung)
                }
            }
            Manner.CORNER -> {
                val big = min((w * 0.86f) / heroWidth, min(side * 0.25f * grow, h * 0.28f))
                val head = rows(before, smallPx, w * 0.6f)
                val tail = rows(after, smallPx, w * 0.6f)
                val y = if (flip) h * 0.09f else h - gutter - big * 1.2f - tail.size * smallPx * LEAD
                val hx = if (flip) gutter - big * 0.05f else w - gutter - heroWidth * big
                out += row(hero, big, hx, y, before.size, hero, sung, large = true)
                val hy = if (flip) y + big * 1.25f else y - head.size * smallPx * LEAD - smallPx * 0.3f
                head.forEachIndexed { i, r -> out += row(r, smallPx, if (flip) gutter else w - gutter - widthOf(r, smallPx), hy + i * smallPx * LEAD, 0, before, sung) }
                val ty = if (flip) hy + head.size * smallPx * LEAD else y + big * 1.2f
                tail.forEachIndexed { i, r -> out += row(r, smallPx, if (flip) gutter else w - gutter - widthOf(r, smallPx), ty + i * smallPx * LEAD, count, after, sung) }
            }
        }
        return LyricPage(out, rule)
    }

    /** One line across, the word that counts standing up out of it; two where one would have to be small. */
    private fun strip(before: List<Slug>, hero: List<Slug>, after: List<Slug>, sung: (Int) -> Long?): LyricPage {
        val room = w - gutter * 2
        val head = if (before.isEmpty()) 0f else widthOf(before, 1f) + 0.5f
        val tail = if (after.isEmpty()) 0f else widthOf(after, 1f) + 0.5f
        val least = with(density) { 14.sp.toPx() }
        val most = with(density) { 27.sp.toPx() }
        fun size(rows: Int): Pair<Float, Float> {
            val small = (h * if (rows == 1) 0.17f else 0.15f).coerceIn(least, most)
            val left = room - (tail + if (rows == 1) head else 0f) * small
            return small to min(h * if (rows == 1) 0.5f else 0.42f, left / widthOf(hero, 1f))
        }
        val rows = if (size(1).second >= h * 0.3f || before.isEmpty()) 1 else 2
        val (small, wanted) = size(rows)
        val big = max(wanted, small * 1.25f)
        // Too long even so: everything comes down together until it goes in.
        val line = widthOf(hero, big) + (tail + if (rows == 1) head else 0f) * small
        val k = min(1f, min(room / line, if (rows == 2) room / widthOf(before, small) else 1f))
        val s = small * k
        val b = big * k
        val out = ArrayList<PageGlyph>()
        // Songs differ in which way their lines lean, as pages do.
        val lean = floatArrayOf(0.5f, 0.42f, 0.58f)[Math.floorMod(song, 3)]
        fun lay(parts: List<Triple<List<Slug>, Float, Int>>, foot: Float) {
            val total = parts.fold(0f) { t, (u, px, _) -> t + widthOf(u, px) } + (parts.size - 1) * s * 0.5f
            var x = gutter + (room - total) * lean
            for ((units, px, order) in parts) {
                units.forEachIndexed { i, u ->
                    val layout = measure(u.text, px, false)
                    out += glyph(u, layout, x, foot - layout.firstBaseline, order + i, px == b, sung)
                    x += advance(u, px)
                }
                x += s * 0.5f
            }
        }
        val height = b * 1.1f + if (rows == 2) s * LEAD else 0f
        val foot = (h - height) / 2f + height - b * 0.18f
        val first = Triple(before, s, 0)
        val main = listOfNotNull(Triple(hero, b, before.size), Triple(after, s, before.size + hero.size).takeIf { after.isNotEmpty() })
        if (rows == 2) {
            lay(listOf(first), foot - b * 0.98f)
            lay(main, foot)
        } else lay(listOfNotNull(first.takeIf { before.isNotEmpty() }) + main, foot)
        return LyricPage(out, null)
    }

    /** The whole line large, in two to four rows that lean on alternate margins. */
    private fun full(all: List<Slug>, hero: List<Slug>, sung: (Int) -> Long?, index: Int): LyricPage {
        val total = widthOf(all, 1f)
        val wanted = when { total <= 4.5f -> 1; total <= 9f -> 2; total <= 14f -> 3; else -> 4 }
        fun fits(rows: List<List<Slug>>) =
            min((w - gutter * 2) / rows.maxOf { widthOf(it, 1f) }, min(h * 0.80f / (rows.size * 1.16f), side * 0.25f * grow))
        // With the screen to itself, however many rows let it be largest.
        val parts = if (grand) (1..6).map { balance(all, it) }.maxBy { fits(it) } else balance(all, wanted)
        val big = fits(parts)
        val y0 = (h - parts.size * big * 1.16f) * (if (index % 2 == 0) 0.42f else 0.62f)
        val heroAt = hero.map { it.at }.toSet()
        val out = ArrayList<PageGlyph>()
        var done = 0
        parts.forEachIndexed { i, part ->
            val pw = widthOf(part, big)
            val x = if ((i + index) % 2 == 0) gutter else w - gutter - pw
            out += row(part, big, x, y0 + i * big * 1.16f, done, part, sung, large = true, heavy = { it.at in heroAt })
            done += part.size
        }
        return LyricPage(out, null)
    }

    // ---- Setting type ----

    private fun row(
        units: List<Slug>, px: Float, x: Float, y: Float, order: Int, of: List<Slug>, sung: (Int) -> Long?,
        large: Boolean = false, heavy: (Slug) -> Boolean = { false },
    ): List<PageGlyph> {
        var cx = x
        return units.map { u ->
            val layout = measure(u.text, px, heavy(u) || (firm && !large))
            // Large type carries its line's air above it; that much closer to what it follows.
            glyph(u, layout, cx, if (large) y - px * 0.16f else y, order + of.indexOf(u), large, sung).also { cx += advance(u, px) }
        }
    }

    private fun column(units: List<Slug>, px: Float, x: Float, y: Float, order: Int, of: List<Slug>, sung: (Int) -> Long?, large: Boolean = false) =
        units.mapIndexed { i, u ->
            val layout = measure(u.text, px, false)
            glyph(u, layout, x + (px - layout.size.width) / 2f, y + i * px * 1.08f, order + of.indexOf(u), large, sung)
        }

    /** Small text beside an upright word: upright too, except where the script can't be. Returns the next column's place. */
    private fun hang(units: List<Slug>, x: Float, y: Float, room: Float, order: Int, sung: (Int) -> Long?, out: MutableList<PageGlyph>): Float {
        if (units.isEmpty()) return x
        if (units.any { !isCjk(it.text[0]) }) {
            rows(units, smallPx, max(x - gutter, w * 0.3f)).forEachIndexed { i, r ->
                out += row(r, smallPx, max(gutter, x + smallPx - widthOf(r, smallPx)), y + i * smallPx * LEAD, order, units, sung)
            }
            return x - smallPx * 1.7f
        }
        val per = max(1, (room / (smallPx * 1.22f)).toInt())
        var cx = x
        units.chunked(per).forEach { col ->
            col.forEachIndexed { i, u ->
                val layout = measure(u.text, smallPx, firm)
                out += glyph(u, layout, cx + (smallPx - layout.size.width) / 2f, y + i * smallPx * 1.22f, order + units.indexOf(u), false, sung)
            }
            cx -= smallPx * 1.7f
        }
        return cx
    }

    private fun columns(units: List<Slug>, room: Float): Int =
        if (units.isEmpty()) 1 else 1 + (units.size - 1) / max(1, (room / (smallPx * 1.22f)).toInt())

    private fun glyph(u: Slug, layout: TextLayoutResult, x: Float, y: Float, order: Int, large: Boolean, sung: (Int) -> Long?) = PageGlyph(
        layout, x, y, large, if (large || firm) 1f else 0.86f, order * (if (large) 70f else 42f), if (large) 900f else 640f, sung(u.at),
    )

    private fun measure(text: String, px: Float, heavy: Boolean) = measurer.measure(
        text,
        TextStyle(fontFamily = serif, fontWeight = if (heavy) FontWeight.SemiBold else FontWeight.Light, fontSize = with(density) { px.toSp() }),
        softWrap = false, maxLines = 1, constraints = Constraints(),
    )

    /** Small type set heavier takes more room, too. */
    private fun advance(u: Slug, px: Float): Float =
        (if (isCjk(u.text[0])) px * 1.02f * u.text.length else measure(u.text, 100f, firm && px == smallPx).size.width * px / 100f) + if (u.space) px * 0.26f else 0f

    private fun widthOf(units: List<Slug>, px: Float) = units.fold(0f) { sum, u -> sum + advance(u, px) }.coerceAtLeast(0.01f)

    private fun rows(units: List<Slug>, px: Float, room: Float): List<List<Slug>> {
        val out = ArrayList<MutableList<Slug>>()
        var used = 0f
        for (u in units) {
            val a = advance(u, px)
            if (out.isEmpty() || used + a > room) { out += mutableListOf(u); used = a } else { out.last() += u; used += a }
        }
        return out
    }

    /** [n] rows of near enough the same width, broken at a space where there is one close by. */
    private fun balance(units: List<Slug>, n: Int): List<List<Slug>> {
        if (n <= 1 || units.size <= n) return listOf(units)
        val out = ArrayList<List<Slug>>()
        var rest = units
        for (left in n downTo 2) {
            val goal = widthOf(rest, 1f) / left
            var used = 0f
            var best = 1
            var score = Float.MAX_VALUE
            for (i in 0 until rest.size - 1) {
                used += advance(rest[i], 1f)
                val s = abs(used - goal) + if (rest[i].space) -1.3f else if (rest[i].wordEnd) 0f else 2.2f
                if (s < score) { score = s; best = i + 1 }
            }
            out += rest.take(best)
            rest = rest.drop(best)
            if (rest.size <= 1) break
        }
        if (rest.isNotEmpty()) out += rest
        return out
    }

    private fun times(line: LyricLine): (Int) -> Long? {
        if (!line.isWordSynced) return { null }
        val spans = line.wordSpans
        return { at -> spans.indexOfFirst { at in it }.takeIf { it >= 0 }?.let { i ->
            val word = line.words[i]
            val into = at - spans[i].first
            word.startMs + (word.endMs - word.startMs) * into / max(1, word.text.length)
        } }
    }

    private fun units(text: String, from: Int, to: Int, lead: Int): List<Slug> {
        val out = ArrayList<Slug>()
        val ends = wordEnds(text)
        var i = from
        while (i < to) {
            val c = text[i]
            when {
                c.isWhitespace() || c in STOPS -> { if (out.isNotEmpty()) out[out.lastIndex] = out.last().copy(space = true); i++ }
                isCjk(c) -> { out += Slug(c.toString(), i + lead, false, i + 1 in ends); i++ }
                else -> {
                    val start = i
                    while (i < to && !text[i].isWhitespace() && !isCjk(text[i]) && text[i] !in STOPS) i++
                    out += Slug(text.substring(start, i), start + lead, false)
                }
            }
        }
        return out
    }

    companion object {
        private const val LEAD = 1.55f
        private const val STOPS = "，、。；：？！…～「」『』（）()《》〈〉【】,;:?!\"“”~·♪"

        internal fun isCjk(c: Char) = c in '\u3040'..'\u30ff' || c in '\u3400'..'\u9fff' || c in '\uac00'..'\ud7a3' || c in '\uf900'..'\ufaff'

        private val WEAK = setOf(
            "的", "了", "著", "是", "在", "我", "你", "他", "她", "它", "我們", "你們", "他們", "這", "那", "這個", "那個", "也", "就", "都", "還",
            "和", "與", "跟", "把", "被", "讓", "給", "會", "要", "不", "沒", "沒有", "很", "太", "再", "又", "啊", "啦", "嗎", "吧", "呢", "喔", "呀", "哦",
            "的", "们", "我们", "你们", "他们", "这", "那", "这个", "那个", "还", "让", "给", "会", "没", "没有", "吗", "一個", "一个", "什麼", "什么",
            "the", "a", "an", "of", "to", "in", "on", "and", "or", "is", "are", "am", "i", "you", "me", "my", "it", "that", "this", "for", "with", "be", "we", "your", "so", "but",
        )
        private const val TAILS = "的了著啊啦嗎吧呢喔呀哦麼么吗"

        /** Where words end. The phone's own dictionary; swapped out where there isn't one. */
        internal var breaks: (String) -> List<Int> = { text ->
            val it = BreakIterator.getWordInstance(Locale.TRADITIONAL_CHINESE).apply { setText(text) }
            generateSequence { it.next().takeIf { end -> end != BreakIterator.DONE } }.toList()
        }

        private fun wordEnds(text: String): Set<Int> {
            val ends = breaks(text)
            // One character at a time is no dictionary talking.
            return if (ends.size >= text.length) (0..text.length).toSet() else ends.toSet()
        }

        /** The range of [text] to set large: the last word with some weight to it. */
        internal fun keyWord(text: String): Pair<Int, Int> {
            data class Pick(val from: Int, val to: Int, val score: Float)
            val picks = ArrayList<Pick>()
            var from = 0
            fun offer(a0: Int, b0: Int) {
                var a = a0
                var b = b0
                while (a < b && (text[a].isWhitespace() || text[a] in STOPS)) a++
                while (b > a && (text[b - 1].isWhitespace() || text[b - 1] in STOPS)) b--
                while (b - a > 1 && text[a] == '的') a++
                // A particle left alone after the big word is an orphan: at the end of a phrase it stays.
                val closes = b == text.length || text[b].isWhitespace() || text[b] in STOPS
                if (!closes || b - a > 5) while (b - a > 1 && text[b - 1] in TAILS) b--
                if (b <= a) return
                val word = text.substring(a, b)
                val len = b - a
                val cjk = isCjk(word[0])
                var s = a.toFloat() / text.length * 1.4f
                s += if (cjk) when (len) { 2 -> 2.6f; 3 -> 2.8f; 4 -> 2.5f; 1 -> 0.4f; 5 -> 0.6f; else -> -3f } else min(len, 9) * 0.32f
                // って and いた hold a Japanese line together; the weight is in its kanji and katakana.
                if (word.all { it in '\u3040'..'\u309f' }) s -= 2.6f
                if (word.lowercase() in WEAK) s -= 4f
                picks += Pick(a, b, s)
            }
            // A short phrase stands as it is; a long one is cut into words.
            Regex("""[^\s，、。；：？！…,;?!]+""").findAll(text).forEach { m ->
                val phrase = m.value
                if (!isCjk(phrase[0]) || phrase.length <= 4) offer(m.range.first, m.range.last + 1) else {
                    var start = 0
                    var words = 0
                    for (end in breaks(phrase)) {
                        if (end - start in 2..5) words++
                        // 醒 and 著, 回來 and 啦: a particle goes with the word before it.
                        val more = if (end < phrase.length && phrase[end] in TAILS && end + 1 == phrase.length) 1 else 0
                        offer(m.range.first + start, m.range.first + end + more)
                        start = end
                    }
                    // No dictionary to cut with: a line's last two characters are most often a word.
                    if (words == 0) {
                        var tail = phrase.length
                        while (tail > 3 && phrase[tail - 1] in TAILS) tail--
                        offer(m.range.first + tail - 2, m.range.first + tail)
                    }
                }
            }
            from = 0
            val best = picks.maxByOrNull { it.score } ?: return from to text.length
            return best.from to best.to
        }

        /** Lines sung more than once, twice over in a song long enough to have a chorus at all. */
        internal fun chorusOf(lines: List<LyricLine>): Set<Int> {
            fun key(l: LyricLine) = l.text.filter(Char::isLetterOrDigit).lowercase()
            val counts = lines.filterNot { it.isGap }.groupingBy(::key).eachCount()
            val out = lines.indices.filter { !lines[it].isGap && (counts[key(lines[it])] ?: 0) >= 2 }
            // Most of the song repeating is a chant, not a chorus, and a page of nothing but headlines.
            if (out.size > lines.count { !it.isGap } * 0.6f) return out.filterIndexed { i, _ -> i % 3 == 0 }.toSet()
            return out.toSet()
        }
    }
}

/** A cover at sixteen squares a side: how much is going on in each, and how light it is. */
internal class CoverMap(private val busy: FloatArray, private val light: FloatArray) {
    fun busy(r: Rect, size: Size) = mean(busy, r, size)
    fun light(r: Rect, size: Size) = mean(light, r, size)

    private fun mean(of: FloatArray, r: Rect, size: Size): Float {
        val x0 = (r.left / size.width * N).toInt().coerceIn(0, N - 1)
        val x1 = (r.right / size.width * N).toInt().coerceIn(x0, N - 1)
        val y0 = (r.top / size.height * N).toInt().coerceIn(0, N - 1)
        val y1 = (r.bottom / size.height * N).toInt().coerceIn(y0, N - 1)
        var sum = 0f
        for (y in y0..y1) for (x in x0..x1) sum += of[y * N + x]
        return sum / ((x1 - x0 + 1) * (y1 - y0 + 1))
    }

    companion object {
        const val N = 16
        const val PX = 64

        fun of(px: IntArray, w: Int, h: Int): CoverMap {
            val lum = FloatArray(w * h) { Color(px[it]).luminance() }
            val busy = FloatArray(N * N)
            val light = FloatArray(N * N)
            val n = IntArray(N * N)
            for (y in 0 until h) for (x in 0 until w) {
                val c = y * N / h * N + x * N / w
                val here = lum[y * w + x]
                val right = if (x + 1 < w) lum[y * w + x + 1] else here
                val below = if (y + 1 < h) lum[(y + 1) * w + x] else here
                busy[c] += abs(here - right) + abs(here - below)
                light[c] += here
                n[c]++
            }
            for (i in n.indices) if (n[i] > 0) { busy[i] /= n[i]; light[i] /= n[i] }
            return CoverMap(busy, light)
        }
    }
}

@Composable
private fun rememberCoverMap(url: String?): CoverMap? {
    val context = LocalPlatformContext.current
    var map by remember(url) { mutableStateOf<CoverMap?>(null) }
    LaunchedEffect(url) {
        if (url == null) return@LaunchedEffect
        val request = ImageRequest.Builder(context).data(url.artworkAt(ART_PX)).size(CoverMap.PX).forPixelAccess().build()
        val image = (SingletonImageLoader.get(context).execute(request) as? SuccessResult)?.image?.toImageBitmap() ?: return@LaunchedEffect
        map = withContext(Dispatchers.Default) {
            val px = IntArray(image.width * image.height)
            image.readPixels(px)
            CoverMap.of(px, image.width, image.height)
        }
    }
    return map
}
