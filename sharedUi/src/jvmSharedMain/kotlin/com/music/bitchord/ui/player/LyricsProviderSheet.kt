package com.music.bitchord.ui.player

import com.music.bitchord.data.model.Song
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.CircularProgressIndicator
import com.music.bitchord.ui.icons.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import org.jetbrains.compose.resources.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.music.bitchord.sharedui.resources.*
import com.music.bitchord.data.lyrics.LyricsSource
import com.music.bitchord.ui.LyricsProviderState
import com.music.bitchord.ui.haptics.Haptic
import com.music.bitchord.ui.haptics.rememberHaptics
import dev.chrisbanes.haze.HazeState
import com.music.bitchord.ui.theme.Ink

/**
 * Manual provider chooser for the lyrics half-player.
 *
 * It deliberately uses [PlayerDrawer], [ROW_SHAPE], and the same row geometry
 * as [AudioOutputSheet], so it behaves like another player destination rather
 * than a settings dialog. A row that the automatic lookup already completed is
 * entirely local: hits switch immediately and misses cannot be requested twice.
 */
@Composable
internal fun LyricsProviderSheet(
    hazeState: HazeState,
    currentSource: LyricsSource?,
    states: Map<LyricsSource, LyricsProviderState>,
    onSelect: (LyricsSource) -> Unit,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier,
    /** With a song, the versions 流詞 found for it come first, to be picked one by one. */
    song: Song? = null,
    durationMs: Long = 0L,
) {
    val savedOrder by PlayerSettings.lyricsSourceOrder.collectAsStateWithLifecycle()
    val sources = remember(savedOrder) { LyricsSource.ordered(savedOrder) }
    var requestedSource by remember { mutableStateOf<LyricsSource?>(null) }
    LaunchedEffect(currentSource, requestedSource) {
        if (requestedSource != null && currentSource == requestedSource) onDismiss()
    }

    PlayerDrawer(
        hazeState = hazeState,
        title = stringResource(if (song != null) Res.string.lyric_versions else Res.string.choose_lyrics_provider),
        onDismiss = onDismiss,
        modifier = modifier,
    ) {
        Column(
            modifier = Modifier.fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            if (song != null) LyricVersions(song, durationMs, onDismiss)
            sources.forEach { source ->
                LyricsProviderRow(
                    source = source,
                    state = states[source] ?: LyricsProviderState.NOT_FETCHED,
                    current = source == currentSource,
                    onClick = {
                        val wasFound = states[source] == LyricsProviderState.FOUND
                        requestedSource = source
                        onSelect(source)
                        if (wasFound) onDismiss()
                    },
                )
            }
        }
    }
}

@Composable
private fun LyricsProviderRow(
    source: LyricsSource,
    state: LyricsProviderState,
    current: Boolean,
    onClick: () -> Unit,
) {
    val haptics = rememberHaptics()
    // A running automatic request can still be selected: it is marked as the
    // requested source and applied when that same in-flight call completes.
    val enabled = !current && state != LyricsProviderState.NOT_FOUND
    val status = when {
        current -> stringResource(Res.string.lyrics_provider_current)
        state == LyricsProviderState.FOUND -> stringResource(Res.string.lyrics_provider_found)
        state == LyricsProviderState.NOT_FOUND -> stringResource(Res.string.lyrics_provider_not_found)
        state == LyricsProviderState.FETCHING -> stringResource(Res.string.lyrics_provider_fetching)
        else -> stringResource(Res.string.lyrics_provider_not_fetched)
    }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(ROW_SHAPE)
            .background(Ink.White.copy(alpha = if (current) 0.10f else 0.05f))
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                enabled = enabled,
            ) {
                haptics.play(Haptic.Select)
                onClick()
            }
            .padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            modifier = Modifier
                .size(40.dp)
                .clip(CircleShape)
                .background(Ink.White.copy(alpha = if (current) 0.16f else 0.08f)),
            contentAlignment = Alignment.Center,
        ) {
            when {
                state == LyricsProviderState.FETCHING -> CircularProgressIndicator(
                    color = Ink.White.copy(alpha = 0.8f),
                    strokeWidth = 2.dp,
                    modifier = Modifier.size(20.dp),
                )
                current || state == LyricsProviderState.FOUND -> Icon(
                    imageVector = Icons.Rounded.Check,
                    contentDescription = null,
                    tint = Ink.White.copy(alpha = if (current) 1f else 0.75f),
                    modifier = Modifier.size(21.dp),
                )
                state == LyricsProviderState.NOT_FOUND -> Icon(
                    imageVector = Icons.Rounded.Close,
                    contentDescription = null,
                    tint = Ink.White.copy(alpha = 0.4f),
                    modifier = Modifier.size(20.dp),
                )
                else -> Icon(
                    imageVector = Icons.Rounded.Search,
                    contentDescription = null,
                    tint = Ink.White.copy(alpha = 0.7f),
                    modifier = Modifier.size(20.dp),
                )
            }
        }
        Spacer(Modifier.width(13.dp))
        Column(Modifier.weight(1f)) {
            Text(
                text = source.label,
                style = MaterialTheme.typography.bodyLarge.copy(
                    fontWeight = if (current) FontWeight.SemiBold else FontWeight.Normal,
                ),
                color = Ink.White.copy(alpha = if (current) 1f else 0.85f),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                text = status,
                style = MaterialTheme.typography.labelMedium,
                color = Ink.White.copy(alpha = if (current) 0.7f else 0.5f),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

/** The same song as different people wrote it down. What is picked is kept for this song. */
@Composable
private fun LyricVersions(song: Song, durationMs: Long, onDone: () -> Unit) {
    val haptics = rememberHaptics()
    val flow = remember(song.videoId, durationMs) { PlayerPlatform.host.lyricPicks(song, durationMs) } ?: return
    var picks by remember(song.videoId) { mutableStateOf(LyricPicks(emptyList(), LyricPick.Auto, looking = true)) }
    LaunchedEffect(flow) { runCatching { flow.collect { picks = it } }.onFailure { if (it is kotlinx.coroutines.CancellationException) throw it }; picks = picks.copy(looking = false) }
    fun pick(p: LyricPick) {
        haptics.play(Haptic.Select)
        PlayerPlatform.host.pickLyrics(song, durationMs, p)
        onDone()
    }
    LyricSectionTitle(stringResource(Res.string.lyric_versions_found), picks.looking)
    LyricVersionRow(stringResource(Res.string.lyric_versions_auto), null, picks.current == LyricPick.Auto) { pick(LyricPick.Auto) }
    val word = stringResource(Res.string.lyric_versions_word)
    val translated = stringResource(Res.string.lyric_versions_translated)
    picks.versions.forEach { v ->
        val detail = listOfNotNull(
            v.source,
            v.artist.takeIf { it.isNotBlank() },
            v.durationMs.takeIf { it > 0L }?.let { "%d:%02d".format(it / 60_000L, it / 1000L % 60L) },
            word.takeIf { v.wordByWord == true },
            translated.takeIf { v.translated == true },
        ).joinToString(" · ")
        LyricVersionRow(v.title, detail, picks.current == v) { pick(v) }
    }
    if (!picks.looking && picks.versions.isEmpty()) Text(
        stringResource(Res.string.lyric_versions_empty), color = Ink.White.copy(alpha = 0.5f),
        style = MaterialTheme.typography.labelMedium, modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
    )
    LyricVersionRow(stringResource(Res.string.lyric_versions_none), null, picks.current == LyricPick.Silent) { pick(LyricPick.Silent) }
    LyricSectionTitle(stringResource(Res.string.lyric_versions_sources), false)
}

@Composable
private fun LyricSectionTitle(text: String, busy: Boolean) {
    Row(Modifier.fillMaxWidth().padding(start = 14.dp, end = 14.dp, top = 12.dp, bottom = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(text, style = MaterialTheme.typography.labelLarge, color = Ink.White.copy(alpha = 0.6f), modifier = Modifier.weight(1f))
        if (busy) CircularProgressIndicator(color = Ink.White.copy(alpha = 0.6f), strokeWidth = 1.5.dp, modifier = Modifier.size(14.dp))
    }
}

@Composable
private fun LyricVersionRow(title: String, detail: String?, current: Boolean, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().clip(ROW_SHAPE)
            .background(Ink.White.copy(alpha = if (current) 0.10f else 0.05f))
            .clickable(remember { MutableInteractionSource() }, null, enabled = !current, onClick = onClick)
            .padding(horizontal = 14.dp, vertical = if (detail == null) 14.dp else 11.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.bodyLarge.copy(fontWeight = if (current) FontWeight.SemiBold else FontWeight.Normal), color = Ink.White.copy(alpha = if (current) 1f else 0.85f), maxLines = 1, overflow = TextOverflow.Ellipsis)
            if (detail != null) Text(detail, style = MaterialTheme.typography.labelMedium, color = Ink.White.copy(alpha = if (current) 0.7f else 0.5f), maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        if (current) Icon(Icons.Rounded.Check, null, tint = Ink.White, modifier = Modifier.padding(start = 10.dp).size(20.dp))
    }
}
