package com.music.bitchord.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.music.bitchord.R
import com.music.bitchord.data.model.Song
import com.music.bitchord.playback.PlaybackPosition
import com.music.bitchord.ui.haptics.Haptic
import com.music.bitchord.ui.haptics.rememberHaptics
import com.music.bitchord.ui.icons.Icon
import com.music.bitchord.ui.icons.InkGlyphs
import com.music.bitchord.ui.player.PlayerDock
import com.music.bitchord.ui.theme.Ink

/**
 * The foot of the app in OLED mode: what is playing, a line, and the tabs.
 *
 * The line between them is the song. Under it a shorter mark slides to
 * whichever tab is open, which is all the selection there is.
 */
@Composable
fun InkDock(
    tabs: List<BottomTab>,
    selectedIndex: Int,
    onTabSelected: (Int) -> Unit,
    onActiveTabTap: () -> Unit,
    song: Song?,
    isPlaying: Boolean,
    isLoading: Boolean,
    position: PlaybackPosition,
    durationMs: Long,
    onPlayPause: () -> Unit,
    onNext: () -> Unit,
    onPrevious: () -> Unit,
    onExpand: () -> Unit,
    controlsLocked: Boolean,
    onBlockedControl: () -> Unit,
    dock: PlayerDock?,
    pull: MiniPlayerPull?,
    modifier: Modifier = Modifier,
) {
    val haptics = rememberHaptics()
    // Held past the end, so the row closes on the song it was showing.
    var last by remember { mutableStateOf(song) }
    if (song != null) last = song
    Column(modifier.background(Color.Black).windowInsetsPadding(floatingBarInsets)) {
        AnimatedVisibility(song != null, enter = expandVertically(tween(320)) + fadeIn(), exit = shrinkVertically(tween(260)) + fadeOut()) {
            last?.let { now ->
                Row(
                    Modifier
                        .fillMaxWidth()
                        .miniPlayerGestures(
                            pull = pull,
                            onNext = { haptics.play(Haptic.SkipNext); onNext() },
                            onPrevious = { haptics.play(Haptic.SkipPrevious); onPrevious() },
                            locked = controlsLocked,
                            onBlocked = onBlockedControl,
                        )
                        .clickable(remember { MutableInteractionSource() }, null, onClick = onExpand)
                        .padding(start = 20.dp, end = 10.dp, top = 12.dp, bottom = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Box(Modifier.size(40.dp).playerDockArt(dock, 0.dp)) { MiniPlayerArtwork(now, null) }
                    Spacer(Modifier.width(14.dp))
                    Column(Modifier.weight(1f)) {
                        Text(now.title, color = Ink.Paper, style = MaterialTheme.typography.bodyLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(now.artist, color = Ink.Paper.copy(alpha = 0.55f), style = MaterialTheme.typography.bodyMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                    InkTap(if (isPlaying) "Pause" else "PlayArrow", stringResource(if (isPlaying) R.string.pause else R.string.play), if (isLoading) 0.35f else 1f) {
                        haptics.play(if (isPlaying) Haptic.Pause else Haptic.Resume); onPlayPause()
                    }
                    InkTap("SkipNext", stringResource(R.string.widget_next), if (controlsLocked) 0.3f else 1f) {
                        if (controlsLocked) onBlockedControl() else { haptics.play(Haptic.SkipNext); onNext() }
                    }
                }
            }
        }
        val at by animateFloatAsState(selectedIndex.toFloat(), tween(380, easing = FastOutSlowInEasing), label = "inkTab")
        Row(
            Modifier
                .fillMaxWidth()
                .drawBehind {
                    val y = 0.5.dp.toPx()
                    drawLine(Ink.Line, Offset(0f, y), Offset(size.width, y), 0.8.dp.toPx())
                    if (song != null && durationMs > 0) {
                        // Read here, so the song moving redraws a line and nothing else.
                        val x = size.width * (position.positionMs.toFloat() / durationMs).coerceIn(0f, 1f)
                        drawLine(Ink.Paper, Offset(0f, y), Offset(x, y), 1.4.dp.toPx())
                    }
                    val slot = size.width / tabs.size
                    val c = slot * (at + 0.5f)
                    val foot = size.height - 3.dp.toPx()
                    drawLine(Ink.Paper, Offset(c - 8.dp.toPx(), foot), Offset(c + 8.dp.toPx(), foot), 1.4.dp.toPx(), StrokeCap.Round)
                }
                .height(54.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            tabs.forEachIndexed { index, tab ->
                val on by animateFloatAsState(if (index == selectedIndex) 1f else 0.5f, tween(260), label = "inkTabLit")
                Box(
                    Modifier
                        .weight(1f)
                        .height(54.dp)
                        .clickable(remember { MutableInteractionSource() }, null, role = Role.Tab) {
                            if (index == selectedIndex) onActiveTabTap() else haptics.play(Haptic.Select)
                            onTabSelected(index)
                        }
                        .semantics { contentDescription = tab.label },
                    contentAlignment = Alignment.Center,
                ) { Icon(tab.icon, null, Modifier.size(25.dp), Ink.Paper.copy(alpha = on)) }
            }
        }
    }
}

@Composable
private fun InkTap(name: String, description: String, alpha: Float, onClick: () -> Unit) {
    Box(
        Modifier.size(46.dp).clickable(remember { MutableInteractionSource() }, null, onClick = onClick).semantics { contentDescription = description },
        contentAlignment = Alignment.Center,
    ) { Icon(InkGlyphs.named(name), null, Modifier.size(26.dp), Ink.Paper.copy(alpha = alpha)) }
}
