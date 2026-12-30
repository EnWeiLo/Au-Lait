package com.music.bitchord.ui.player

import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.foundation.Canvas
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material3.Icon
import com.music.bitchord.ui.icons.InkGlyphs
import com.music.bitchord.data.canvas.CanvasSource
import com.music.bitchord.data.canvas.CanvasArtwork
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.requiredSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.graphics.rememberGraphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import coil3.compose.LocalPlatformContext
import coil3.request.ImageRequest
import com.music.bitchord.data.lyrics.LyricLine
import com.music.bitchord.data.model.Song
import com.music.bitchord.data.model.artworkAt
import com.music.bitchord.sharedui.resources.*
import com.music.bitchord.ui.graphics.forPixelAccess
import com.music.bitchord.ui.haptics.Haptic
import com.music.bitchord.ui.haptics.rememberHaptics
import com.music.bitchord.ui.theme.Ink
import com.music.bitchord.ui.theme.stableStatusBarInsets
import kotlinx.coroutines.launch
import org.jetbrains.compose.resources.stringResource

/** Where in a song a card is taken from: [lines] is all of it, [index] the line that was held. */
internal class LyricCardOf(val song: Song, val lines: List<LyricLine>, val index: Int)

/** What a card says. [index] is the place of the first line, which its setting depends on. */
internal class CardWords(val song: Song, val lines: List<LyricLine>, val index: Int)

internal enum class CardShape { WALL, STORY, SQUARE }
internal enum class CardPaper { FADE, SLEEVE, BLACK, COVER }

private const val CARD_W = 1_440
internal const val CARD_LINES = 4

/** Up to [count] lines from [at] on, the silences between them left out. */
internal fun List<LyricLine>.cardLines(at: Int, count: Int): List<LyricLine> =
    drop(at).asSequence().filter { !it.isGap && it.text.isNotBlank() }.take(count).toList()

/** The next line with words in it, [by] one way or the other; null at the end. */
internal fun List<LyricLine>.cardStep(at: Int, by: Int): Int? =
    generateSequence(at + by) { it + by }.takeWhile { it in indices }.firstOrNull { !this[it].isGap && this[it].text.isNotBlank() }

/**
 * What a touch on line [on] of the song makes of the [count] lines from [at]
 * (first line, how many): the first touch takes that line alone, the next one
 * near it all the way there. At an end of what is taken it lets go of that
 * line; further off it starts again.
 */
internal fun List<LyricLine>.cardPick(at: Int, count: Int, on: Int, fresh: Boolean): Pair<Int, Int> {
    val sung = indices.filter { !this[it].isGap && this[it].text.isNotBlank() }
    val t = sung.indexOf(on)
    if (t < 0) return at to count
    val a = sung.indexOfFirst { it >= at }
    fun take(from: Int, to: Int) = sung[from] to to - from + 1
    if (fresh || a < 0) return take(t, t)
    val b = minOf(sung.size, a + count) - 1
    if (t in a..b) return when {
        a == b -> take(a, b)
        t == a -> take(a + 1, b)
        t == b -> take(a, b - 1)
        else -> take(t, t)
    }
    val (from, to) = minOf(a, t) to maxOf(b, t)
    val near = a == b || to - from == b - a + 1
    return if (near && to - from < CARD_LINES) take(from, to) else take(t, t)
}

/**
 * How a card with a picture going out into the dark is divided, as shares of
 * its height: the picture is [picture] deep, starts to go at [from] and is
 * gone by [gone]; the words stand between [top] and [foot].
 */
internal class CardFade(val picture: Float, val from: Float, val gone: Float, val top: Float, val foot: Float) {
    companion object {
        /** [ratio] is the card's width over its height; [upright] a picture taller than it is wide. */
        fun of(shape: CardShape, ratio: Float, upright: Boolean): CardFade {
            if (shape == CardShape.SQUARE) return CardFade(1f, 0.26f, 0.80f, 0.44f, 0.82f)
            val picture = if (upright) (if (shape == CardShape.WALL) 0.70f else 0.74f) else ratio.coerceAtMost(1f)
            return CardFade(picture, picture * 0.48f, picture * 0.985f, picture * 0.80f, if (shape == CardShape.WALL) 0.765f else 0.86f)
        }
    }
}

/** Dark coming on without an edge at either end. */
private fun dusk(from: Float, gone: Float): Array<Pair<Float, Color>> = Array(11) { i ->
    val t = i / 10f
    (from + (gone - from) * t) to Color.Black.copy(alpha = t * t * (3 - 2 * t))
}

/** Holds a line up as a card: which way it is cut, what it is printed on, and where it goes. */
@Composable
internal fun LyricCardSheet(card: LyricCardOf, url: String?, onDismiss: () -> Unit) {
    val haptics = rememberHaptics()
    val scope = rememberCoroutineScope()
    val layer = rememberGraphicsLayer()
    // Of the song it was taken from: the player may have gone on to another.
    val art = remember(card) { url }
    val tone = rememberSleeveTone(art)
    // As it was left the last time.
    val kept = remember { PlayerPlatform.host.cardChoices.split(',') }
    var shape by rememberSaveable { mutableStateOf(CardShape.entries.firstOrNull { it.name == kept.getOrNull(0) } ?: CardShape.STORY) }
    var paper by rememberSaveable { mutableStateOf(CardPaper.entries.firstOrNull { it.name == kept.getOrNull(1) } ?: CardPaper.FADE) }
    var signed by rememberSaveable { mutableStateOf(kept.getOrNull(2) == "1") }
    LaunchedEffect(shape, paper, signed) { PlayerPlatform.host.cardChoices = "$shape,$paper,${if (signed) 1 else 0}" }
    var at by remember(card) { mutableIntStateOf(card.index) }
    var count by rememberSaveable { mutableIntStateOf(1) }
    var busy by remember { mutableStateOf(false) }
    var done by remember { mutableIntStateOf(0) }
    val host = PlayerPlatform.host
    var choosing by remember(card) { mutableStateOf(false) }
    // Until a line has been touched, what is taken is only where the song happened to be.
    var fresh by remember(card) { mutableStateOf(true) }
    val pick: (Int) -> Unit = { on ->
        haptics.play(Haptic.Select)
        card.lines.cardPick(at, count, on, fresh).let { (first, many) -> at = first; count = many }
        fresh = false
    }

    // ---- A cover that moves, if the song has one ----
    var clips by remember(card) { mutableStateOf<Map<CanvasSource, CanvasArtwork>?>(null) }
    var source by remember(card) { mutableStateOf<CanvasSource?>(null) }
    val asks by remember(host) { host.canvasAsks }.collectAsState(null)
    // Looked for once more when a sign-in has been made in between.
    var asked by remember(card) { mutableStateOf(false) }
    var round by remember(card) { mutableIntStateOf(0) }
    LaunchedEffect(asks) { if (asks != null) asked = true else if (asked) { asked = false; round++ } }
    LaunchedEffect(card, round) {
        clips = null
        clips = runCatching { host.cardClips(card.song) }.onFailure { if (it is kotlinx.coroutines.CancellationException) throw it }.getOrDefault(emptyMap())
    }
    val pictured = paper == CardPaper.FADE || paper == CardPaper.COVER
    val clip = clips?.get(source)?.takeIf { pictured && shape != CardShape.WALL }?.let {
        // Filling a tall card, a tall cut of the same clip loses less.
        if (paper == CardPaper.COVER && shape == CardShape.STORY && it.portraitUrl != null) it.copy(url = it.portraitUrl!!, fallbackUrl = it.url) else it
    }
    val words = remember(card, at, count) { CardWords(card.song, card.lines.cardLines(at, count), at) }

    val saved = stringResource(Res.string.ink_card_saved)
    val videoSaved = stringResource(Res.string.ink_card_video_saved)
    val failed = stringResource(Res.string.ink_card_failed)
    val made = remember { arrayOfNulls<Any>(2) }

    // A wallpaper is cut to this screen, stood upright.
    PlayerBackHandler(enabled = true, onBack = onDismiss)
    BoxWithConstraints(
        Modifier.fillMaxSize().background(Color.Black.copy(alpha = 0.97f))
            .clickable(remember { MutableInteractionSource() }, null, onClick = onDismiss)
            .windowInsetsPadding(stableStatusBarInsets()).navigationBarsPadding().padding(20.dp),
        contentAlignment = Alignment.Center,
    ) {
        val wide = maxWidth > maxHeight
        // Room for the song beside the card and what can be done with it.
        val roomy = maxWidth >= 860.dp && maxHeight >= 480.dp && wide
        val tall = maxOf(maxWidth, maxHeight) / minOf(maxWidth, maxHeight)
        val px = when (shape) {
            CardShape.WALL -> IntSize(CARD_W, (CARD_W * tall.coerceIn(1.5f, 2.3f)).toInt())
            CardShape.STORY -> IntSize(CARD_W, CARD_W * 16 / 9)
            CardShape.SQUARE -> IntSize(CARD_W, CARD_W)
        }
        val fade = if (paper == CardPaper.FADE) CardFade.of(shape, px.width / px.height.toFloat(), clip?.source == CanvasSource.SPOTIFY) else null

        fun send(to: suspend (ImageBitmap) -> Boolean, film: suspend (String) -> Boolean, note: String?) {
            if (busy) return
            busy = true
            done = 0
            haptics.play(Haptic.Tap)
            scope.launch {
                try {
                    val ok = runCatching {
                        val moving = clip
                        if (moving == null) to(layer.toImageBitmap()) else {
                            val key = listOf(moving.url, shape, paper, at, count, signed, card.song.videoId)
                            // Made once, whether it is then kept, sent on, or both.
                            val file = (made[1] as String?).takeIf { made[0] == key } ?: host.makeCardVideo(moving, layer.toImageBitmap(), fade?.picture ?: 1f) { done = it }
                            made[0] = key
                            made[1] = file
                            file != null && film(file)
                        }
                    }.onFailure { if (it is kotlinx.coroutines.CancellationException) throw it }.getOrDefault(false)
                    if (!ok) host.showMessage(failed) else if (note != null) host.showMessage(note)
                } finally { busy = false }
            }
        }

        val preview: @Composable (Modifier) -> Unit = { m ->
            BoxWithConstraints(m, contentAlignment = Alignment.Center) {
                val here = LocalDensity.current
                val k = minOf(constraints.maxWidth / px.width.toFloat(), constraints.maxHeight / px.height.toFloat())
                val (w, h) = with(here) { (px.width * k).toDp() to (px.height * k).toDp() }
                // Set at its full size and shown through a reducing glass: what is kept is what is seen.
                Box(Modifier.size(w, h).clip(RoundedCornerShape(10.dp)).background(Color.Black).border(0.6.dp, Ink.Line, RoundedCornerShape(10.dp)).clickable(remember { MutableInteractionSource() }, null) {}) {
                    if (clip != null) CanvasArtworkPlayer(clip, isPlaying = true, modifier = Modifier.fillMaxWidth().height(h * (fade?.picture ?: 1f)))
                    CompositionLocalProvider(LocalDensity provides Density(CARD_W / 400f)) {
                        val full = with(LocalDensity.current) { px.width.toDp() to px.height.toDp() }
                        Box(Modifier.requiredSize(full.first, full.second).graphicsLayer { scaleX = k; scaleY = k; transformOrigin = TransformOrigin.Center }
                            .drawWithContent {
                                layer.record { this@drawWithContent.drawContent() }
                                drawLayer(layer)
                            }) { Card(words, art, tone, paper, shape, fade, open = clip != null, signed = signed) }
                    }
                }
            }
        }
        val options: @Composable (Modifier) -> Unit = { m ->
            Column(m.widthIn(max = 420.dp).clickable(remember { MutableInteractionSource() }, null) {}, verticalArrangement = Arrangement.spacedBy(2.dp)) {
                // Which lines: one way or the other along the song, and how many of them.
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    val before = card.lines.cardStep(at, -1)
                    val after = card.lines.cardStep(at, 1)
                    Step("SkipPrevious", stringResource(Res.string.ink_card_before), before != null) { haptics.play(Haptic.Select); before?.let { fresh = true; at = it } }
                    if (roomy) Box(Modifier.weight(1f)) {
                        Choices((1..CARD_LINES).map { it to stringResource(Res.string.ink_card_lines, it) }, words.lines.size) { haptics.play(Haptic.Select); count = it }
                    } else Row(
                        Modifier.weight(1f).height(44.dp).clickable(remember { MutableInteractionSource() }, null, enabled = !busy) { haptics.play(Haptic.Tap); fresh = true; choosing = true }
                            .drawBehind { drawLine(Ink.Paper.copy(alpha = 0.3f), Offset(0f, size.height - 4.dp.toPx()), Offset(size.width, size.height - 4.dp.toPx()), 0.8.dp.toPx()) }.padding(horizontal = 6.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp, Alignment.CenterHorizontally), verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(words.lines.firstOrNull()?.text.orEmpty().trim(), Modifier.weight(1f, fill = false), color = Ink.Paper, maxLines = 1, overflow = TextOverflow.Ellipsis, style = TextStyle(fontFamily = inkSerif(), fontWeight = FontWeight.Light, fontSize = 17.sp))
                        Text(
                            if (words.lines.size > 1) stringResource(Res.string.ink_card_and, words.lines.size) else stringResource(Res.string.ink_card_choose),
                            color = Ink.Paper.copy(alpha = 0.55f), maxLines = 1, style = MaterialTheme.typography.bodyMedium.copy(fontSize = 13.sp),
                        )
                    }
                    Step("SkipNext", stringResource(Res.string.ink_card_after), after != null) { haptics.play(Haptic.Select); after?.let { fresh = true; at = it } }
                }
                Choices(listOf(CardShape.STORY to Res.string.ink_card_story, CardShape.SQUARE to Res.string.ink_card_square, CardShape.WALL to Res.string.ink_card_wall).map { (v, r) -> v to stringResource(r) }, shape) {
                    haptics.play(Haptic.Select); shape = it
                    if (it == CardShape.WALL) source = null
                }
                Choices(listOf(CardPaper.FADE to Res.string.ink_card_fade, CardPaper.BLACK to Res.string.ink_card_black, CardPaper.SLEEVE to Res.string.ink_card_sleeve, CardPaper.COVER to Res.string.ink_card_cover).map { (v, r) -> v to stringResource(r) }, paper) { haptics.play(Haptic.Select); paper = it }
                // Always as tall, so nothing under it jumps.
                Box(Modifier.fillMaxWidth().height(44.dp), contentAlignment = Alignment.Center) {
                    val found = clips
                    if (pictured && found.isNullOrEmpty()) Text(
                        stringResource(if (found == null) Res.string.ink_card_looking else Res.string.ink_card_none),
                        color = Ink.Paper.copy(alpha = 0.4f), maxLines = 1, style = MaterialTheme.typography.bodyMedium.copy(fontSize = 13.sp),
                    ) else if (pictured && found != null) Choices(
                        listOf(null to stringResource(Res.string.ink_card_still)) + listOf(CanvasSource.SPOTIFY to Res.string.ink_card_canvas, CanvasSource.APPLE to Res.string.ink_card_motion, CanvasSource.OTHER to Res.string.ink_card_motion)
                            .filter { it.first in found }.let { all -> if (CanvasSource.APPLE in found) all.filter { it.first != CanvasSource.OTHER } else all }
                            .map { (v, r) -> v to stringResource(r) },
                        source.takeIf { shape != CardShape.WALL },
                    ) {
                        haptics.play(Haptic.Select); source = it
                        // A wallpaper can't move; a story can.
                        if (it != null && shape == CardShape.WALL) shape = CardShape.STORY
                    }
                }
                asks?.takeIf { pictured }?.let { ask ->
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically) {
                        val line: @Composable (String, Float, Boolean, () -> Unit) -> Unit = { label, alpha, ruled, tap ->
                            Box(Modifier.height(44.dp).clickable(remember { MutableInteractionSource() }, null, enabled = !busy, onClick = tap).padding(horizontal = 10.dp), contentAlignment = Alignment.Center) {
                                Text(label, color = Ink.Paper.copy(alpha = alpha), maxLines = 1, style = MaterialTheme.typography.bodyMedium.copy(fontSize = 13.sp, textDecoration = if (ruled) androidx.compose.ui.text.style.TextDecoration.Underline else null))
                            }
                        }
                        line(stringResource(if (ask == CanvasAsks.SIGN_IN) Res.string.ink_card_spotify else Res.string.ink_card_spotify_again), 0.85f, true) { haptics.play(Haptic.Tap); host.answerCanvas(true) }
                        line(stringResource(Res.string.ink_card_spotify_no), 0.45f, false) { haptics.play(Haptic.Tap); asked = false; host.answerCanvas(false) }
                    }
                }
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    val said = stringResource(Res.string.ink_card_mark)
                    Box(
                        Modifier.size(52.dp).clickable(remember { MutableInteractionSource() }, null, enabled = !busy) { haptics.play(if (signed) Haptic.ToggleOff else Haptic.ToggleOn); signed = !signed }
                            .drawBehind { if (signed) drawLine(Ink.Paper, Offset(size.width * 0.32f, size.height - 8.dp.toPx()), Offset(size.width * 0.68f, size.height - 8.dp.toPx()), 1.dp.toPx()) }
                            .semantics { contentDescription = said },
                        contentAlignment = Alignment.Center,
                    ) { CardMark(Modifier.size(24.dp), if (signed) 1f else 0.4f) }
                    val act: @Composable (String, () -> Unit) -> Unit = { label, tap ->
                        Box(Modifier.weight(1f).height(52.dp).clickable(remember { MutableInteractionSource() }, null, enabled = !busy, onClick = tap), contentAlignment = Alignment.Center) {
                            Text(label, color = Ink.Paper.copy(alpha = if (busy) 0.4f else 1f), maxLines = 1, style = TextStyle(fontFamily = inkSerif(), fontWeight = FontWeight.SemiBold, fontSize = 17.sp))
                        }
                    }
                    if (busy && clip != null) Box(Modifier.weight(1f).height(52.dp), contentAlignment = Alignment.Center) {
                        Text(stringResource(Res.string.ink_card_making, done), color = Ink.Paper.copy(alpha = 0.7f), style = TextStyle(fontFamily = inkSerif(), fontSize = 15.sp))
                    } else {
                        act(stringResource(if (clip != null) Res.string.ink_card_save_video else Res.string.ink_card_save)) { send({ host.saveCard(it, card.song.title) }, { host.saveCardVideo(it, card.song.title) }, if (clip != null) videoSaved else saved) }
                        act(stringResource(Res.string.ink_card_share)) { send({ host.shareCard(it) }, { host.shareCardVideo(it) }, null) }
                        if (shape == CardShape.WALL) act(stringResource(Res.string.ink_card_set)) { send({ host.wallpaperCard(it) }, { false }, null) }
                    }
                }
            }
        }
        if (wide) Row(Modifier.fillMaxSize(), verticalAlignment = Alignment.CenterVertically) {
            preview(Modifier.weight(1f).fillMaxSize())
            Spacer(Modifier.width(28.dp))
            if (roomy) {
                SongToChoose(card.lines, at, words.lines, enabled = !busy, pick, Modifier.weight(0.85f).fillMaxSize())
                Spacer(Modifier.width(28.dp))
            }
            options(Modifier.weight(0.9f))
        } else Column(Modifier.fillMaxSize(), horizontalAlignment = Alignment.CenterHorizontally) {
            preview(Modifier.weight(1f).fillMaxWidth())
            Spacer(Modifier.height(12.dp))
            options(Modifier.fillMaxWidth())
        }
        if (choosing && !roomy) {
            PlayerBackHandler(enabled = true) { choosing = false }
            Column(Modifier.fillMaxSize().background(Color.Black).clickable(remember { MutableInteractionSource() }, null) {}, horizontalAlignment = Alignment.CenterHorizontally) {
                SongToChoose(card.lines, at, words.lines, enabled = true, pick, Modifier.weight(1f).widthIn(max = 560.dp).fillMaxWidth())
                Row(Modifier.widthIn(max = 560.dp).fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Text(stringResource(Res.string.ink_card_most), Modifier.weight(1f), color = Ink.Paper.copy(alpha = 0.45f), style = MaterialTheme.typography.bodyMedium.copy(fontSize = 13.sp))
                    Box(Modifier.height(52.dp).clickable(remember { MutableInteractionSource() }, null) { haptics.play(Haptic.Tap); choosing = false }.padding(horizontal = 18.dp), contentAlignment = Alignment.Center) {
                        Text(stringResource(Res.string.ink_card_chosen), color = Ink.Paper, style = TextStyle(fontFamily = inkSerif(), fontWeight = FontWeight.SemiBold, fontSize = 17.sp))
                    }
                }
            }
        }
    }
}

/** All of the song to choose from; what is chosen is lit, with a rule down its side. */
@Composable
private fun SongToChoose(lines: List<LyricLine>, at: Int, chosen: List<LyricLine>, enabled: Boolean, onPick: (Int) -> Unit, modifier: Modifier) {
    val sung = remember(lines) { lines.indices.filter { !lines[it].isGap && lines[it].text.isNotBlank() } }
    val first = sung.indexOfFirst { it >= at }.coerceAtLeast(0)
    val serif = inkSerif()
    BoxWithConstraints(modifier) {
        val high = constraints.maxHeight
        val list = rememberLazyListState(first, -(high * 0.24f).toInt())
        LaunchedEffect(first) {
            // Brought into sight if it isn't, and left alone if it is.
            val seen = list.layoutInfo.visibleItemsInfo.firstOrNull { it.index == first }
            if (seen == null || seen.offset + list.layoutInfo.beforeContentPadding !in (high * 0.1f).toInt()..(high * 0.8f).toInt()) list.animateScrollToItem(first, -(high * 0.24f).toInt())
        }
        LazyColumn(
            Modifier.fillMaxSize().graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }.drawWithContent {
                drawContent()
                drawRect(Brush.verticalGradient(0f to Color.Transparent, 0.12f to Color.Black, 0.88f to Color.Black, 1f to Color.Transparent), blendMode = BlendMode.DstIn)
            },
            state = list, contentPadding = PaddingValues(vertical = maxHeight * 0.14f),
        ) {
            itemsIndexed(sung) { i, index ->
                val on = i in first until first + chosen.size
                val lit by animateFloatAsState(if (on) 1f else 0f)
                Text(
                    lines[index].text.trim(),
                    Modifier.fillMaxWidth().clickable(remember { MutableInteractionSource() }, null, enabled = enabled) { onPick(index) }
                        .semantics { selected = on }
                        .drawBehind { if (lit > 0f) drawLine(Ink.Paper.copy(alpha = lit), Offset(0.5.dp.toPx(), 0f), Offset(0.5.dp.toPx(), size.height), 1.dp.toPx()) }
                        .graphicsLayer { alpha = 0.42f + 0.58f * lit }.padding(start = 20.dp, top = 9.dp, bottom = 9.dp),
                    color = Ink.Paper, style = TextStyle(fontFamily = serif, fontWeight = FontWeight.Light, fontSize = 19.sp, lineHeight = 28.sp),
                )
            }
        }
    }
}

@Composable
private fun Step(glyph: String, label: String, on: Boolean, onClick: () -> Unit) {
    Box(
        Modifier.size(44.dp).clickable(remember { MutableInteractionSource() }, null, enabled = on, onClick = onClick).semantics { contentDescription = label },
        contentAlignment = Alignment.Center,
    ) { Icon(InkGlyphs.named(glyph), null, Modifier.size(18.dp), Ink.Paper.copy(alpha = if (on) 0.8f else 0.2f)) }
}

@Composable
private fun <T> Choices(of: List<Pair<T, String>>, picked: T, onPick: (T) -> Unit) {
    Row(Modifier.fillMaxWidth()) {
        of.forEach { (value, label) ->
            val on = value == picked
            Box(
                Modifier.weight(1f).height(44.dp).clickable(remember { MutableInteractionSource() }, null) { onPick(value) }
                    .drawBehind { if (on) drawLine(Ink.Paper, Offset(size.width * 0.32f, size.height - 6.dp.toPx()), Offset(size.width * 0.68f, size.height - 6.dp.toPx()), 1.dp.toPx()) },
                contentAlignment = Alignment.Center,
            ) { Text(label, color = Ink.Paper.copy(alpha = if (on) 1f else 0.5f), maxLines = 1, style = MaterialTheme.typography.bodyMedium.copy(fontSize = 14.sp)) }
        }
    }
}

/**
 * One line's page for a card, made to stay inside [room]: how small it has to be
 * drawn, and how far down. The setter fills a screen and doesn't mind running
 * over; a card has the song's name standing right under it. On the [floor] the
 * words stand as low as they can, for there is a picture above them.
 */
internal fun cardPage(measurer: TextMeasurer, serif: FontFamily, density: Density, room: Size, song: Int, firm: Boolean, line: LyricLine, index: Int, floor: Boolean): Triple<LyricPage, Float, Float> {
    val clear = with(density) { 10.dp.toPx() }
    var k = 1f
    while (true) {
        val page = MagazineSetter(measurer, serif, density, Size(room.width / k, room.height), song, firm = firm, grand = true).set(line, index, false, null)
        val tall = (page.bounds.bottom - page.bounds.top) * k
        if (tall <= room.height - clear || k < 0.4f) {
            val lowest = room.height - clear - page.bounds.bottom * k
            return Triple(page, k, if (floor) lowest else minOf(maxOf(0f, -page.bounds.top * k), lowest))
        }
        k *= 0.93f
    }
}

/** Several lines stand as a verse, as large as the room lets them all be at once. */
internal fun verse(measurer: TextMeasurer, serif: FontFamily, density: Density, lines: List<LyricLine>, room: Size): List<Pair<TextLayoutResult, Float>> {
    fun at(sp: Int): List<TextLayoutResult> = lines.map {
        measurer.measure(
            it.text.trim(), TextStyle(fontFamily = serif, fontWeight = FontWeight.Normal, fontSize = sp.sp, lineHeight = (sp * 1.36f).sp),
            constraints = Constraints(maxWidth = room.width.toInt()), density = density,
        )
    }
    fun gap(sp: Int) = with(density) { (sp * 0.34f).sp.toPx() }
    fun tall(set: List<TextLayoutResult>, sp: Int) = set.sumOf { it.size.height } + gap(sp) * (set.size - 1)
    // Whole on one row each if that can be done at a good size; folded, if it can't.
    val sp = (40 downTo 21).firstOrNull { s -> at(s).let { set -> set.all { it.lineCount == 1 } && tall(set, s) <= room.height } }
        ?: (30 downTo 12).firstOrNull { s -> tall(at(s), s) <= room.height } ?: 12
    var y = 0f
    return at(sp).map { r -> (r to y).also { y += r.size.height + gap(sp) } }
}

/** The card itself, 400 dp across however it is cut. [open] leaves out the picture, for one that moves to stand behind. */
@Composable
internal fun Card(card: CardWords, art: String?, tone: SleeveTone, paper: CardPaper, shape: CardShape, fade: CardFade? = null, open: Boolean = false, signed: Boolean = false) {
    val context = LocalPlatformContext.current
    // Readable memory: a picture that lives only on the GPU can't be printed.
    val request = remember(art) { ImageRequest.Builder(context).data(art.artworkAt(1_600)).size(1_600).forPixelAccess().build() }
    val serif = inkSerif()
    val measurer = rememberTextMeasurer(cacheSize = 32)
    val density = LocalDensity.current
    val onCover = paper == CardPaper.COVER
    BoxWithConstraints(
        Modifier.fillMaxSize().drawBehind {
            if (open) Unit
            else if (paper == CardPaper.BLACK || paper == CardPaper.FADE) drawRect(Color.Black)
            else drawRect(Brush.radialGradient(0f to tone.glow, 0.45f to tone.base, 1f to tone.deep, center = Offset(size.width * 0.3f, size.height * 0.24f), radius = size.maxDimension))
        },
    ) {
        if (onCover) {
            if (!open) AsyncImage(request, null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
            Box(Modifier.fillMaxSize().drawBehind {
                drawRect(Color.Black.copy(alpha = 0.34f))
                drawRect(Brush.verticalGradient(0.5f to tone.deep.copy(alpha = 0f), 1f to tone.deep.copy(alpha = 0.85f)))
            })
        }
        if (fade != null) {
            if (!open) AsyncImage(request, null, Modifier.fillMaxWidth().height(maxHeight * fade.picture), contentScale = ContentScale.Crop)
            Box(Modifier.fillMaxSize().drawBehind { drawRect(Brush.verticalGradient(*dusk(fade.from, fade.gone))) })
        }
        // Clear of a phone's clock above, and of its buttons below.
        val head = fade?.top ?: when (shape) { CardShape.WALL -> 0.23f; CardShape.STORY -> 0.12f; CardShape.SQUARE -> 0.05f }
        val foot = fade?.foot ?: when (shape) { CardShape.WALL -> 0.76f; CardShape.STORY -> 0.80f; CardShape.SQUARE -> 0.80f }
        Column(Modifier.fillMaxSize()) {
            Spacer(Modifier.weight(head))
            BoxWithConstraints(Modifier.weight(foot - head).fillMaxWidth()) {
                val size = Size(constraints.maxWidth.toFloat(), constraints.maxHeight.toFloat())
                val lit = onCover || fade != null
                val shade = if (lit) Shadow(Color.Black.copy(alpha = 0.5f), Offset(0f, 2f), 24f) else null
                val one = card.lines.singleOrNull()
                if (one != null) {
                    val (page, k, drop) = remember(card, size, density, lit) { cardPage(measurer, serif, density, size, card.song.videoId.hashCode(), lit, one, card.index, floor = fade != null) }
                    Canvas(Modifier.fillMaxSize()) {
                        withTransform({ translate(0f, drop); scale(k, k, Offset.Zero) }) {
                            page.rule?.let { (a, b) -> drawLine(Ink.Paper.copy(alpha = 0.55f), a, b, density.density * 0.7f / k) }
                            for (g in page.glyphs) drawText(g.layout, Ink.Paper, Offset(g.x, g.y), g.alpha, shade)
                        }
                    }
                } else {
                    val edge = with(density) { 26.dp.toPx() }
                    val set = remember(card, size, density) { verse(measurer, serif, density, card.lines, Size(size.width - edge * 2, size.height)) }
                    val tall = set.lastOrNull()?.let { (r, y) -> y + r.size.height } ?: 0f
                    val top = (size.height - tall - with(density) { 10.dp.toPx() }).let { if (fade == null) minOf(it, (size.height - tall) / 2) else it }
                    Canvas(Modifier.fillMaxSize()) { for ((r, y) in set) drawText(r, Ink.Paper, Offset(edge, top + y), 0.96f, shade) }
                }
            }
            Box(Modifier.weight(1f - foot).fillMaxWidth().padding(horizontal = 26.dp), contentAlignment = if (shape == CardShape.WALL) Alignment.TopStart else Alignment.CenterStart) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    if (!onCover && fade == null) {
                        AsyncImage(request, null, Modifier.size(52.dp), contentScale = ContentScale.Crop)
                        Spacer(Modifier.width(14.dp))
                    }
                    Column(Modifier.weight(1f)) {
                        Text(card.song.title, color = Ink.Paper, maxLines = 1, overflow = TextOverflow.Ellipsis, style = TextStyle(fontFamily = serif, fontWeight = FontWeight.SemiBold, fontSize = 17.sp, lineHeight = 24.sp))
                        Text(card.song.artist, color = Ink.Paper.copy(alpha = 0.66f), maxLines = 1, overflow = TextOverflow.Ellipsis, style = TextStyle(fontFamily = serif, fontWeight = FontWeight.Light, fontSize = 13.sp, lineHeight = 19.sp))
                    }
                    // In the corner where a page says whose it is.
                    if (signed) {
                        Spacer(Modifier.width(16.dp))
                        CardMark(Modifier.size(24.dp))
                    }
                }
            }
        }
    }
}

/** The app's mark in one line: the glass, and how far it is poured. */
@Composable
internal fun CardMark(modifier: Modifier, alpha: Float = 0.72f) {
    val glass = remember { PathParser().parsePathString("M73.20,44.99 A10.4,10.4 0 0 1 73.20,63.01 L45.45,79.03 A10.4,10.4 0 0 1 29.85,70.02 L29.85,37.98 A10.4,10.4 0 0 1 45.45,28.97 Z").toPath() }
    val drink = remember { PathParser().parsePathString("M35.5 54.5 C41 50.5 46 51.2 51 54.8 S60.5 59.6 68.5 55.6").toPath() }
    Canvas(modifier) {
        val k = size.minDimension / 58f
        withTransform({ scale(k, k, Offset.Zero); translate(-25f, -25f) }) {
            drawPath(glass, Ink.Paper, alpha, Stroke(3.1f, join = StrokeJoin.Round))
            drawPath(drink, Ink.Paper, alpha, Stroke(2.6f, cap = StrokeCap.Round))
        }
    }
}
