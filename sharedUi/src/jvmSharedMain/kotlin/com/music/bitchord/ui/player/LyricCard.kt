package com.music.bitchord.ui.player

import androidx.compose.foundation.Canvas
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

/** One line of a song, to be kept as a picture. [index] is its place, which its setting depends on. */
internal class LyricCardOf(val song: Song, val line: LyricLine, val index: Int)

internal enum class CardShape { WALL, STORY, SQUARE }
internal enum class CardPaper { SLEEVE, BLACK, COVER }

private const val CARD_W = 1_440

/** Holds a line up as a card: which way it is cut, what it is printed on, and where it goes. */
@Composable
internal fun LyricCardSheet(card: LyricCardOf, url: String?, onDismiss: () -> Unit) {
    val haptics = rememberHaptics()
    val scope = rememberCoroutineScope()
    val layer = rememberGraphicsLayer()
    // Of the song it was taken from: the player may have gone on to another.
    val art = remember(card) { url }
    val tone = rememberSleeveTone(art)
    var shape by rememberSaveable { mutableStateOf(CardShape.WALL) }
    var paper by rememberSaveable { mutableStateOf(if (Ink.sleeve) CardPaper.SLEEVE else CardPaper.BLACK) }
    var busy by remember { mutableStateOf(false) }
    val host = PlayerPlatform.host
    val saved = stringResource(Res.string.ink_card_saved)
    val failed = stringResource(Res.string.ink_card_failed)
    fun send(to: suspend (ImageBitmap) -> Boolean, done: String?) {
        if (busy) return
        busy = true
        haptics.play(Haptic.Tap)
        scope.launch {
            val ok = runCatching { to(layer.toImageBitmap()) }.getOrDefault(false)
            if (!ok) host.showMessage(failed) else if (done != null) host.showMessage(done)
            busy = false
        }
    }
    PlayerBackHandler(enabled = true, onBack = onDismiss)

    BoxWithConstraints(
        Modifier.fillMaxSize().background(Color.Black.copy(alpha = 0.97f))
            .clickable(remember { MutableInteractionSource() }, null, onClick = onDismiss)
            .windowInsetsPadding(stableStatusBarInsets()).navigationBarsPadding().padding(20.dp),
        contentAlignment = Alignment.Center,
    ) {
        val wide = maxWidth > maxHeight
        // A wallpaper is cut to this screen, stood upright.
        val tall = maxOf(maxWidth, maxHeight) / minOf(maxWidth, maxHeight)
        val px = when (shape) {
            CardShape.WALL -> IntSize(CARD_W, (CARD_W * tall.coerceIn(1.5f, 2.3f)).toInt())
            CardShape.STORY -> IntSize(CARD_W, CARD_W * 16 / 9)
            CardShape.SQUARE -> IntSize(CARD_W, CARD_W)
        }
        val preview: @Composable (Modifier) -> Unit = { m ->
            BoxWithConstraints(m, contentAlignment = Alignment.Center) {
                val here = LocalDensity.current
                val k = minOf(constraints.maxWidth / px.width.toFloat(), constraints.maxHeight / px.height.toFloat())
                val (w, h) = with(here) { (px.width * k).toDp() to (px.height * k).toDp() }
                // Set at its full size and shown through a reducing glass: what is kept is what is seen.
                Box(Modifier.size(w, h).clip(RoundedCornerShape(10.dp)).border(0.6.dp, Ink.Line, RoundedCornerShape(10.dp)).clickable(remember { MutableInteractionSource() }, null) {}) {
                    CompositionLocalProvider(LocalDensity provides Density(CARD_W / 400f)) {
                        val full = with(LocalDensity.current) { px.width.toDp() to px.height.toDp() }
                        Box(Modifier.requiredSize(full.first, full.second).graphicsLayer { scaleX = k; scaleY = k; transformOrigin = TransformOrigin.Center }
                            .drawWithContent {
                                layer.record { this@drawWithContent.drawContent() }
                                drawLayer(layer)
                            }) { Card(card, art, tone, paper, shape) }
                    }
                }
            }
        }
        val options: @Composable (Modifier) -> Unit = { m ->
            Column(m.widthIn(max = 420.dp).clickable(remember { MutableInteractionSource() }, null) {}, verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Choices(listOf(CardShape.WALL to Res.string.ink_card_wall, CardShape.STORY to Res.string.ink_card_story, CardShape.SQUARE to Res.string.ink_card_square).map { (v, r) -> v to stringResource(r) }, shape) { haptics.play(Haptic.Select); shape = it }
                Choices(listOf(CardPaper.SLEEVE to Res.string.ink_card_sleeve, CardPaper.BLACK to Res.string.ink_card_black, CardPaper.COVER to Res.string.ink_card_cover).map { (v, r) -> v to stringResource(r) }, paper) { haptics.play(Haptic.Select); paper = it }
                Spacer(Modifier.height(6.dp))
                Row(Modifier.fillMaxWidth()) {
                    val act: @Composable (String, () -> Unit) -> Unit = { label, tap ->
                        Box(Modifier.weight(1f).height(52.dp).clickable(remember { MutableInteractionSource() }, null, enabled = !busy, onClick = tap), contentAlignment = Alignment.Center) {
                            Text(label, color = Ink.Paper.copy(alpha = if (busy) 0.4f else 1f), style = TextStyle(fontFamily = inkSerif(), fontWeight = FontWeight.SemiBold, fontSize = 17.sp))
                        }
                    }
                    act(stringResource(Res.string.ink_card_save)) { send({ host.saveCard(it, card.song.title) }, saved) }
                    act(stringResource(Res.string.ink_card_share)) { send({ host.shareCard(it) }, null) }
                    if (shape == CardShape.WALL) act(stringResource(Res.string.ink_card_set)) { send({ host.wallpaperCard(it) }, null) }
                }
            }
        }
        if (wide) Row(Modifier.fillMaxSize(), verticalAlignment = Alignment.CenterVertically) {
            preview(Modifier.weight(1f).fillMaxSize())
            Spacer(Modifier.width(28.dp))
            options(Modifier.weight(0.8f))
        } else Column(Modifier.fillMaxSize(), horizontalAlignment = Alignment.CenterHorizontally) {
            preview(Modifier.weight(1f).fillMaxWidth())
            Spacer(Modifier.height(14.dp))
            options(Modifier.fillMaxWidth())
        }
    }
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

/** The card itself, 400 dp across however it is cut. */
@Composable
internal fun Card(card: LyricCardOf, art: String?, tone: SleeveTone, paper: CardPaper, shape: CardShape) {
    val context = LocalPlatformContext.current
    // Readable memory: a picture that lives only on the GPU can't be printed.
    val request = remember(art) { ImageRequest.Builder(context).data(art.artworkAt(1_600)).size(1_600).forPixelAccess().build() }
    val serif = inkSerif()
    val measurer = rememberTextMeasurer(cacheSize = 32)
    val density = LocalDensity.current
    val onCover = paper == CardPaper.COVER
    Box(
        Modifier.fillMaxSize().drawBehind {
            if (paper == CardPaper.BLACK) drawRect(Color.Black)
            else drawRect(Brush.radialGradient(0f to tone.glow, 0.45f to tone.base, 1f to tone.deep, center = Offset(size.width * 0.3f, size.height * 0.24f), radius = size.maxDimension))
        },
    ) {
        if (onCover) {
            AsyncImage(request, null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
            Box(Modifier.fillMaxSize().drawBehind {
                drawRect(Color.Black.copy(alpha = 0.34f))
                drawRect(Brush.verticalGradient(0.5f to tone.deep.copy(alpha = 0f), 1f to tone.deep.copy(alpha = 0.85f)))
            })
        }
        // Clear of a phone's clock above, and of its buttons below.
        val head = when (shape) { CardShape.WALL -> 0.23f; CardShape.STORY -> 0.12f; CardShape.SQUARE -> 0.05f }
        Column(Modifier.fillMaxSize()) {
            Spacer(Modifier.weight(head))
            BoxWithConstraints(Modifier.weight(if (shape == CardShape.WALL) 0.53f else if (shape == CardShape.STORY) 0.68f else 0.75f).fillMaxWidth()) {
                val size = Size(constraints.maxWidth.toFloat(), constraints.maxHeight.toFloat())
                val page = remember(card, size, density, onCover) {
                    MagazineSetter(measurer, serif, density, size, card.song.videoId.hashCode(), firm = onCover, grand = true).set(card.line, card.index, false, null)
                }
                val shade = if (onCover) Shadow(Color.Black.copy(alpha = 0.5f), Offset(0f, 2f), 24f) else null
                Canvas(Modifier.fillMaxSize()) {
                    page.rule?.let { (a, b) -> drawLine(Ink.Paper.copy(alpha = 0.55f), a, b, density.density * 0.7f) }
                    for (g in page.glyphs) drawText(g.layout, Ink.Paper, Offset(g.x, g.y), g.alpha, shade)
                }
            }
            Box(Modifier.weight(if (shape == CardShape.WALL) 0.24f else 0.20f).fillMaxWidth().padding(horizontal = 26.dp), contentAlignment = if (shape == CardShape.WALL) Alignment.TopStart else Alignment.CenterStart) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    if (!onCover) {
                        AsyncImage(request, null, Modifier.size(52.dp), contentScale = ContentScale.Crop)
                        Spacer(Modifier.width(14.dp))
                    }
                    Column {
                        Text(card.song.title, color = Ink.Paper, maxLines = 1, overflow = TextOverflow.Ellipsis, style = TextStyle(fontFamily = serif, fontWeight = FontWeight.SemiBold, fontSize = 17.sp, lineHeight = 24.sp))
                        Text(card.song.artist, color = Ink.Paper.copy(alpha = 0.66f), maxLines = 1, overflow = TextOverflow.Ellipsis, style = TextStyle(fontFamily = serif, fontWeight = FontWeight.Light, fontSize = 13.sp, lineHeight = 19.sp))
                    }
                }
            }
        }
    }
}
