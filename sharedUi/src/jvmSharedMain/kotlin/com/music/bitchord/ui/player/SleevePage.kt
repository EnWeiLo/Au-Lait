package com.music.bitchord.ui.player

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.TweenSpec
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.State
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.coerceAtLeast
import androidx.compose.ui.unit.coerceIn
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.min
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import coil3.SingletonImageLoader
import coil3.compose.AsyncImage
import coil3.compose.AsyncImagePainter
import coil3.compose.LocalPlatformContext
import coil3.request.ImageRequest
import coil3.request.SuccessResult
import com.music.bitchord.data.model.Song
import com.music.bitchord.data.model.artworkAt
import com.music.bitchord.sharedui.resources.Res
import com.music.bitchord.sharedui.resources.ink_unlock
import com.music.bitchord.ui.graphics.forPixelAccess
import com.music.bitchord.ui.graphics.toImageBitmap
import com.music.bitchord.ui.theme.Ink
import com.music.bitchord.ui.theme.stableStatusBarInsets
import kotlin.math.roundToInt
import kotlin.math.max
import kotlin.math.min
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import org.jetbrains.compose.resources.stringResource

/** Three depths of one colour taken from a cover, and where on the cover it is quiet. */
internal class SleeveTone(val base: Color, val glow: Color, val deep: Color, val map: CoverMap?) {
    companion object {
        val Plain = of(FloatArray(0), null)

        /**
         * The hue most of the colour on the cover is of, taken down until type can
         * be read on it. A cover with hardly any colour gets a warm near-grey.
         */
        fun of(px: IntArray, w: Int, h: Int): SleeveTone {
            val hsl = FloatArray(px.size * 3)
            for (i in px.indices) hslOf(px[i], hsl, i * 3)
            return of(hsl, CoverMap.of(px, w, h))
        }

        private fun of(hsl: FloatArray, map: CoverMap?): SleeveTone {
            val weight = FloatArray(BINS)
            val sat = FloatArray(BINS)
            val n = hsl.size / 3
            for (i in 0 until n) {
                val s = hsl[i * 3 + 1]
                val l = hsl[i * 3 + 2]
                // Near black and near white have a hue only on paper.
                val colour = s * (1f - kotlin.math.abs(2f * l - 1f))
                val bin = (hsl[i * 3] / 360f * BINS).toInt().coerceIn(0, BINS - 1)
                weight[bin] += colour
                sat[bin] += colour * s
            }
            val smooth = FloatArray(BINS) { weight[it] + 0.5f * (weight[(it + 1) % BINS] + weight[(it + BINS - 1) % BINS]) }
            val best = smooth.indices.maxBy { smooth[it] }
            val rich = if (n == 0) 0f else weight.sum() / n
            val told = if (rich < 0.03f) 30f else (best + 0.5f) * 360f / BINS
            // Orange and yellow go to olive in the dark; caramel is what they are remembered as.
            val hue = if (told in 30f..72f) 22f + (told - 30f) * 0.25f else told
            val s = if (rich < 0.03f) 0.10f else (sat[best] / max(weight[best], 1e-4f) * 0.70f).coerceIn(0.22f, 0.55f)
            return SleeveTone(Color.hsl(hue, s, 0.125f), Color.hsl(hue, s, 0.215f), Color.hsl(hue, s * 0.9f, 0.055f), map)
        }

        private const val BINS = 24

        private fun hslOf(c: Int, out: FloatArray, at: Int) {
            val r = (c shr 16 and 255) / 255f
            val g = (c shr 8 and 255) / 255f
            val b = (c and 255) / 255f
            val hi = max(r, max(g, b))
            val lo = min(r, min(g, b))
            val d = hi - lo
            val l = (hi + lo) / 2f
            out[at + 2] = l
            if (d < 1e-4f) return
            out[at + 1] = d / (1f - kotlin.math.abs(2f * l - 1f)).coerceAtLeast(1e-4f)
            val h = when (hi) {
                r -> ((g - b) / d + 6f) % 6f
                g -> (b - r) / d + 2f
                else -> (r - g) / d + 4f
            }
            out[at] = h * 60f
        }
    }
}

/** The tone of the cover at [url]; the last one until it is known, so a new song never flashes through grey. */
@Composable
internal fun rememberSleeveTone(url: String?): SleeveTone {
    val context = LocalPlatformContext.current
    var tone by remember { mutableStateOf(SleeveTone.Plain) }
    LaunchedEffect(url) {
        if (url == null) { tone = SleeveTone.Plain; return@LaunchedEffect }
        val request = ImageRequest.Builder(context).data(url.artworkAt(226)).size(CoverMap.PX).forPixelAccess().build()
        val image = (SingletonImageLoader.get(context).execute(request) as? SuccessResult)?.image?.toImageBitmap() ?: return@LaunchedEffect
        tone = withContext(Dispatchers.Default) {
            val px = IntArray(image.width * image.height)
            image.readPixels(px)
            SleeveTone.of(px, image.width, image.height)
        }
    }
    return tone
}

/** Whether a picture this size can cover a whole screen without going soft. */
internal const val SHARP_PX = 1_000

/**
 * The player as the inside of a record sleeve: the cover large on paper of its
 * own colour, the words beside it, or under it where the screen is upright.
 *
 * For screens whose black is lit. Where nobody sings for a while the cover opens
 * until it is the whole screen, and folds back in time for the next word; one too
 * small for that comes to the middle instead. The cover is one thing all the way
 * through: every page here is that same picture in another place.
 *
 * Opened out it is all there, edge to edge one way; the other way goes on in
 * its own colours. A [film] is a cover that moves: always on black, whatever
 * the page is otherwise, with the room lit by what is on it.
 */
@Composable
internal fun SleevePage(
    song: Song,
    url: String?,
    /** Left alone or locked: nothing to press. */
    bare: Boolean,
    /** The middle of the page is the cover's. */
    open: Boolean,
    /** The music video, where that is what is playing. */
    film: (@Composable (Modifier) -> Unit)? = null,
    /** It has the whole screen to itself. */
    filled: Boolean = false,
    onFilm: () -> Unit = {},
    /** An upright screen is showing a list: the cover makes room. */
    small: Boolean,
    moving: Boolean,
    clock: String,
    rest: String?,
    /** How much light is left, for falling asleep by. */
    dusk: Float,
    bolted: Boolean,
    nudges: Int,
    undo: () -> Float,
    onCover: () -> Unit,
    onHoldCover: () -> Unit,
    buttons: @Composable () -> Unit,
    controls: @Composable (Modifier) -> Unit,
    /** The words, or whatever page is up; true when they have the room to themselves. */
    words: @Composable (Boolean) -> Unit,
) {
    val tone = rememberSleeveTone(url)
    val turn = tween<Color>(2_000, easing = FastOutSlowInEasing)
    val base by animateColorAsState(tone.base, turn, label = "sleeveBase")
    val glow by animateColorAsState(tone.glow, turn, label = "sleeveGlow")
    val deep by animateColorAsState(tone.deep, turn, label = "sleeveDeep")
    val evening by animateFloatAsState(dusk, tween(if (dusk == 0f) 5_000 else 900), label = "sleeveDusk")
    var sharp by remember { mutableStateOf(false) }
    var hint by remember { mutableStateOf(false) }
    LaunchedEffect(nudges, bolted) { hint = bolted; delay(2_200); hint = false }
    val hinted by animateFloatAsState(if (hint) 1f else 0f, tween(if (hint) 200 else 900), label = "sleeveHint")
    val serif = inkSerif()

    BoxWithConstraints(Modifier.fillMaxSize().background(Color.Black).graphicsLayer { alpha = evening }) {
        val w = maxWidth
        val h = maxHeight
        val top = stableStatusBarInsets().asPaddingValues().calculateTopPadding()
        val foot = WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()
        val wide = w > h * 1.05f
        val short = wide && h < 480.dp
        val captionHeight = 58.dp

        // ---- Where the cover lives ----
        val margin = (w * 0.055f).coerceIn(20.dp, 76.dp)
        val side = if (wide) min(h * 0.66f, w * 0.40f) else min(w * 0.74f, h * 0.43f)
        val homeX = if (wide) margin else (w - side) / 2f
        val homeY = if (wide) ((h - side - captionHeight) / 2f).coerceAtLeast(top + 8.dp) else top + 40.dp
        val tucked = film == null && small && !wide && !open
        val full = open && sharp
        val middle = if (wide) h * 0.62f else w * 0.78f
        val aspect by PlayerPlatform.host.musicVideoAspect.collectAsStateWithLifecycle()
        // The shape of what is on it, without the black it may have come in.
        val bars = remember(song.videoId) { Bars.of(song.videoId) }
        var crop by remember(song.videoId) { mutableStateOf(bars.crop) }
        val cut = if (film != null) crop else Crop.None
        val shape = (aspect * (1f - cut.x * 2f) / (1f - cut.y * 2f)).coerceIn(0.5f, 2.8f)
        val cutX by animateFloatAsState(cut.x, tween(760, easing = GLIDE), label = "sleeveCutX")
        val cutY by animateFloatAsState(cut.y, tween(760, easing = GLIDE), label = "sleeveCutY")
        // Where a film stands, with somebody there and without.
        fun screen(alone: Boolean): Spot = when {
            wide && alone && short -> min(w, h * shape).let { Spot((w - it) / 2f, (h - it / shape) / 2f, it, it / shape) }
            wide && alone -> min(w * 0.66f, h * 0.66f * shape).let { Spot((w - it) / 2f, (h * 0.062f).coerceAtLeast(top + 34.dp), it, it / shape) }
            wide -> min(w * 0.47f, (h - top - captionHeight - 24.dp) * shape).let { Spot(margin, ((h - it / shape - captionHeight) / 2f).coerceAtLeast(top + 8.dp), it, it / shape) }
            else -> min(w, h * 0.46f * shape).let { Spot((w - it) / 2f, if (alone) (h * 0.13f).coerceAtLeast(top + 44.dp) else top + 30.dp, it, it / shape) }
        }
        val whole = if (wide) Spot(0.dp, 0.dp, h, h) else Spot(0.dp, ((h - w) * 0.34f).coerceAtLeast(0.dp), w, w)
        val goal = when {
            film != null -> if (filled) min(w, h * shape).let { Spot((w - it) / 2f, (h - it / shape) / 2f, it, it / shape) } else screen(bare)
            full -> whole
            open -> Spot((w - middle) / 2f, (h - middle - 76.dp) / 2f, middle, middle)
            tucked -> Spot(24.dp, top + 22.dp, 84.dp, 84.dp)
            else -> Spot(homeX, homeY, side, side)
        }
        val move = when {
            open -> tween<Dp>(1_900, delayMillis = 350, easing = GLIDE)
            film != null && !bare -> tween(760, easing = GLIDE)
            tucked -> tween(520, easing = FastOutSlowInEasing)
            else -> tween(1_300, easing = GLIDE)
        }
        val coverW = animateDpAsState(goal.w, move, label = "sleeveW")
        val coverH = animateDpAsState(goal.h, move, label = "sleeveH")
        val coverX = animateDpAsState(goal.x, move, label = "sleeveX")
        val coverY = animateDpAsState(goal.y, move, label = "sleeveY")
        val lift = animateFloatAsState(
            if (open) 1f else 0f,
            if (open) TweenSpec(1_900, 350, GLIDE) else TweenSpec(1_300, 0, GLIDE),
            label = "sleeveLift",
        )
        Box(
            Modifier.fillMaxSize().drawBehind {
                if (film != null) return@drawBehind
                val c = Offset((coverX.value + coverW.value / 2f).toPx(), (coverY.value + coverH.value / 2f).toPx())
                drawRect(deep)
                drawRect(
                    Brush.radialGradient(
                        0f to glow, 0.42f to base, 1f to deep,
                        center = c, radius = size.maxDimension * 0.95f,
                    ),
                )
            },
        )

        // ---- Colour, let out of whichever picture has the page ----
        val context = LocalPlatformContext.current
        val density = LocalDensity.current
        val here = { with(density) { Rect(Offset(coverX.value.toPx(), coverY.value.toPx()), Size(coverW.value.toPx(), coverH.value.toPx())) } }
        val frame = remember { IntArray(Bars.W * Bars.H) }
        var glances by remember(song.videoId) { mutableIntStateOf(0) }
        if (film != null) AuraLight(
            here, { into ->
                PlayerPlatform.host.glanceAtMusicVideo(frame, Bars.W, Bars.H).also { there ->
                    if (there) {
                        if (moving && glances++ % 5 == 0) { bars.see(frame); crop = bars.crop }
                        Bars.shrink(frame, crop, into)
                    }
                }
            },
            live = true, still = !moving, manner = AuraManner.Light, mark = song.videoId, shown = !filled,
        ) else AuraLight(
            here, { glanceAtCover(context, url, it) },
            live = false, still = false, manner = remember(tone) { AuraManner.paperOn(tone.deep) }, mark = url, shown = full,
        )

        // ---- The words ----
        val hushed by animateFloatAsState(if (filled) 1f else 0f, tween(300), label = "sleeveHush")
        val shade by animateFloatAsState(if (filled && !bare) 1f else 0f, tween(300), label = "sleeveShade")
        val type: @Composable () -> Unit = {
            AnimatedContent(
                targetState = bare,
                transitionSpec = {
                    if (targetState) fadeIn(tween(1_000, delayMillis = 420)) togetherWith fadeOut(tween(520))
                    else fadeIn(tween(520, delayMillis = 140)) togetherWith fadeOut(tween(220))
                },
                label = "sleeveWords",
                modifier = Modifier.fillMaxSize(),
            ) { alone ->
                val at = if (film == null) Spot(homeX, homeY, side, side) else screen(alone)
                // A film left alone has its words under it, whichever way the screen is.
                val beneath = film != null && alone
                val left = if (wide && !beneath) margin + at.w + w * 0.04f else 0.dp
                val head = when {
                    beneath && short -> h * 0.70f
                    film != null && (beneath || !wide) -> at.y + at.h + if (alone) h * 0.012f else captionHeight + 6.dp
                    wide -> top + if (alone) 34.dp else 18.dp
                    small && !alone -> top + 22.dp + 84.dp + 16.dp
                    else -> homeY + side + captionHeight + 6.dp
                }
                if (beneath && short && !filled) Box(
                    Modifier.fillMaxSize().background(Brush.verticalGradient(0.55f to Color.Transparent, 0.82f to Color.Black.copy(alpha = 0.66f), 1f to Color.Black.copy(alpha = 0.82f))),
                )
                Column(
                    Modifier.fillMaxSize()
                        .padding(start = left, top = head, end = if (wide && !beneath) margin * 0.6f else 0.dp, bottom = foot + if (alone) 22.dp else 18.dp)
                        .graphicsLayer { alpha = (1f - lift.value / 0.3f).coerceIn(0f, 1f) },
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Box(Modifier.weight(1f).fillMaxWidth().padding(horizontal = if (wide) 0.dp else 14.dp).graphicsLayer { alpha = 1f - hushed }) { words(alone) }
                    if (!alone) controls(Modifier.widthIn(max = 620.dp).padding(horizontal = if (wide) 20.dp else 30.dp))
                }
            }
        }
        if (film == null) type()

        // ---- The cover itself ----
        Box(
            Modifier
                .layout { measurable, _ ->
                    val cw = coverW.value.roundToPx()
                    val ch = coverH.value.roundToPx()
                    val placeable = measurable.measure(Constraints.fixed(cw, ch))
                    layout(w.roundToPx(), h.roundToPx()) { placeable.place(coverX.value.roundToPx(), coverY.value.roundToPx()) }
                }
                .then(if (film != null || full) Modifier else Modifier.shadow(26.dp, RectangleShape, clip = false))
                .clipToBounds()
                .background(if (film != null) Color.Black else base)
                .combinedClickable(
                    remember { MutableInteractionSource() }, null, enabled = !bare,
                    onLongClick = if (film == null) onHoldCover else null, onClick = if (film == null) onCover else onFilm,
                ),
        ) {
            AnimatedContent(
                targetState = url,
                transitionSpec = { fadeIn(tween(1_300, easing = FastOutSlowInEasing)) togetherWith fadeOut(tween(1_100, delayMillis = 500)) },
                label = "sleeveCover",
                modifier = Modifier.fillMaxSize(),
            ) { shown ->
                val request = remember(shown) { ImageRequest.Builder(context).data(shown.artworkAt(SLEEVE_ART_PX)).size(SLEEVE_ART_PX).build() }
                AsyncImage(
                    model = request, contentDescription = song.albumName ?: song.title, contentScale = ContentScale.Crop,
                    onState = { state ->
                        if (shown == url && state is AsyncImagePainter.State.Success) {
                            sharp = min(state.painter.intrinsicSize.width, state.painter.intrinsicSize.height) >= SHARP_PX
                        } else if (shown == url && state is AsyncImagePainter.State.Error) sharp = false
                    },
                    modifier = Modifier.fillMaxSize(),
                )
            }
            // Larger than its place by what is left off, and a hair more, so that no edge of it shows.
            film?.invoke(
                Modifier.layout { measurable, c ->
                    val fw = (c.maxWidth / (1f - cutX * 2f)).roundToInt() + 2
                    val fh = (c.maxHeight / (1f - cutY * 2f)).roundToInt() + 2
                    val placeable = measurable.measure(Constraints.fixed(fw, fh))
                    layout(c.maxWidth, c.maxHeight) { placeable.place((c.maxWidth - fw) / 2, (c.maxHeight - fh) / 2) }
                },
            )
        }

        if (film != null) {
            if (shade > 0f) Box(Modifier.fillMaxSize().graphicsLayer { alpha = shade }.background(Brush.verticalGradient(0.45f to Color.Transparent, 1f to Color.Black.copy(alpha = 0.88f))))
            type()
        }

        // ---- Its name ----
        val named by animateFloatAsState(if (bare) 0f else 1f, tween(if (bare) 240 else 520, delayMillis = if (bare) 0 else 420), label = "sleeveNamed")
        Row(
            Modifier
                .offset(if (tucked) 124.dp else if (film != null) screen(false).x.coerceAtLeast(20.dp) else homeX, if (tucked) top + 34.dp else if (film != null) screen(false).let { it.y + it.h + 10.dp } else homeY + side + 12.dp)
                .width(if (tucked) w - 136.dp else if (film != null) screen(false).w.coerceAtMost(w - 36.dp) else side + if (wide) 0.dp else 8.dp)
                .height(captionHeight)
                .graphicsLayer { alpha = (1f - lift.value * 5f).coerceIn(0f, 1f) * (1f - hushed) * if (film != null) named else 1f },
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(Modifier.weight(1f)) {
                SleeveName(song, if (wide) 21 else 19, 1, TextAlign.Start)
            }
            val shown by animateFloatAsState(if (bare) 0f else 1f, tween(if (bare) 900 else 260), label = "sleeveButtons")
            if (shown > 0f) Row(Modifier.graphicsLayer { alpha = shown }) { buttons() }
        }
        val written = Modifier.graphicsLayer { alpha = ((lift.value - 0.90f) / 0.10f).coerceIn(0f, 1f) }
        if (sharp) {
            Column(
                if (wide) written.align(Alignment.BottomStart).padding(start = whole.w + w * 0.045f, end = margin, bottom = h * 0.13f)
                else written.offset(y = whole.y + whole.h + 26.dp).padding(horizontal = 28.dp),
            ) { SleeveName(song, if (!wide) 32 else if (w - whole.w > 300.dp) 34 else 24, 3, TextAlign.Start) }
        } else Column(
            written.offset(y = (h - middle - 76.dp) / 2f + middle + 20.dp).fillMaxWidth().padding(horizontal = 40.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) { SleeveName(song, 25, 2, TextAlign.Center) }

        // A film's name goes to the head of the page, small, when its controls go out.
        if (film != null && !short) Row(
            Modifier.padding(start = margin * 0.7f, top = top + 12.dp).widthIn(max = w * 0.56f).graphicsLayer { alpha = (1f - named) * (1f - hushed) * 0.6f },
            verticalAlignment = Alignment.Bottom,
        ) {
            Text(song.title, color = Ink.Paper, maxLines = 1, overflow = TextOverflow.Ellipsis, style = TextStyle(fontFamily = serif, fontWeight = FontWeight.SemiBold, fontSize = 15.sp), modifier = Modifier.weight(1f, fill = false))
            Spacer(Modifier.width(10.dp))
            Text(song.artist, color = Ink.Paper.copy(alpha = 0.7f), maxLines = 1, style = MaterialTheme.typography.bodyMedium.copy(fontSize = 12.sp))
        }

        // ---- What is left on when all else is out ----
        val told by animateFloatAsState(if (bare) 0.6f else 0f, tween(if (bare) 1_200 else 200), label = "sleeveClock")
        Text(
            if (rest == null) clock else "$rest　$clock", color = Ink.Paper, maxLines = 1,
            style = TextStyle(fontFamily = serif, fontWeight = FontWeight.Light, fontSize = 14.sp),
            modifier = Modifier.align(Alignment.TopEnd).padding(top = top + 14.dp, end = margin * 0.7f).graphicsLayer { alpha = if (film != null && short) 0f else told * (1f - hushed) },
        )
        val asked = max(hinted, min(undo() * 5f, 1f))
        if (asked > 0f) Row(
            Modifier.align(Alignment.BottomCenter).padding(bottom = foot + 26.dp).graphicsLayer { alpha = asked }
                .background(Color.Black.copy(alpha = 0.55f), androidx.compose.foundation.shape.CircleShape).padding(start = 8.dp, end = 22.dp, top = 6.dp, bottom = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            InkLockRing(undo)
            Spacer(Modifier.width(10.dp))
            Text(stringResource(Res.string.ink_unlock), color = Ink.Paper, style = MaterialTheme.typography.bodyMedium.copy(fontSize = 13.sp))
        }
    }
}

@Composable
private fun SleeveName(song: Song, size: Int, lines: Int, align: TextAlign) {
    Text(
        song.title, color = Ink.Paper, maxLines = lines, overflow = TextOverflow.Ellipsis,
        style = TextStyle(fontFamily = inkSerif(), fontWeight = FontWeight.SemiBold, fontSize = size.sp, lineHeight = (size * 1.36f).sp, textAlign = align),
    )
    Text(
        song.artist, color = Ink.Paper.copy(alpha = 0.66f), maxLines = 1, overflow = TextOverflow.Ellipsis,
        style = MaterialTheme.typography.bodyMedium.copy(fontSize = (size * 0.45f + 5f).sp, textAlign = align),
    )
}

/** A place on the page. */
private class Spot(val x: Dp, val y: Dp, val w: Dp, val h: Dp)

/** The cover at [url], as small as the light round it needs. */
private suspend fun glanceAtCover(context: coil3.PlatformContext, url: String?, into: IntArray): Boolean {
    val request = ImageRequest.Builder(context).data(url?.artworkAt(226)).size(CoverMap.PX).forPixelAccess().build()
    val image = (SingletonImageLoader.get(context).execute(request) as? SuccessResult)?.image?.toImageBitmap()
    if (image == null) { delay(4_000); return false }
    return withContext(Dispatchers.Default) {
        val px = IntArray(image.width * image.height)
        image.readPixels(px)
        for (y in 0 until Aura.EYE_H) for (x in 0 until Aura.EYE_W) {
            val x0 = x * image.width / Aura.EYE_W
            val x1 = max(x0 + 1, (x + 1) * image.width / Aura.EYE_W)
            val y0 = y * image.height / Aura.EYE_H
            val y1 = max(y0 + 1, (y + 1) * image.height / Aura.EYE_H)
            var r = 0
            var g = 0
            var b = 0
            for (v in y0 until y1) for (u in x0 until x1) {
                val c = px[v * image.width + u]
                r += c shr 16 and 255
                g += c shr 8 and 255
                b += c and 255
            }
            val n = (x1 - x0) * (y1 - y0)
            into[y * Aura.EYE_W + x] = (0xFF shl 24) or (r / n shl 16) or (g / n shl 8) or (b / n)
        }
        true
    }
}

private const val SLEEVE_ART_PX = 1_600
