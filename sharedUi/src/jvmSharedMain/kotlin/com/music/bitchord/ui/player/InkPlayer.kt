package com.music.bitchord.ui.player

import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.layout.Layout
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.withFrameNanos
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import coil3.compose.AsyncImage
import com.music.bitchord.data.lyrics.LyricLine
import com.music.bitchord.data.lyrics.LyricsSource
import com.music.bitchord.data.model.LikeStatus
import com.music.bitchord.data.model.Song
import com.music.bitchord.data.model.usesDeviceLikes
import com.music.bitchord.playback.PlaybackPosition
import com.music.bitchord.sharedui.resources.*
import com.music.bitchord.ui.LyricsProviderState
import com.music.bitchord.ui.components.menuAnchor
import com.music.bitchord.ui.haptics.Haptic
import com.music.bitchord.ui.haptics.rememberHaptics
import com.music.bitchord.ui.icons.Icon
import com.music.bitchord.ui.icons.InkGlyphs
import com.music.bitchord.ui.theme.HideStatusBar
import com.music.bitchord.ui.theme.HideSystemBars
import com.music.bitchord.ui.theme.Ink
import com.music.bitchord.ui.theme.StatusBarIcons
import com.music.bitchord.ui.theme.stableStatusBarInsets
import dev.chrisbanes.haze.HazeState
import kotlin.math.PI
import kotlin.math.sin
import kotlinx.coroutines.delay
import org.jetbrains.compose.resources.Font
import org.jetbrains.compose.resources.stringResource

/** A hairline round something that has no fill to show its edge by. Nothing outside OLED mode. */
fun Modifier.inkEdge(shape: Shape): Modifier = if (Ink.oled) border(0.8.dp, Ink.Line, shape) else this

private enum class InkPage { WORDS, LYRICS, QUEUE }

/** How long the controls stay lit with nobody touching them, while the music plays. */
private const val AWAKE_MS = 9_000L

/**
 * The player in OLED mode: a lyric on black.
 *
 * The cover is a small square of colour in the corner and everything else is a
 * line. Left alone, whichever way the words are set, it becomes the page the
 * lock shows (see [InkAlone]); the first touch brings the controls back and
 * does nothing else. What does stay on screen moves
 * by a couple of dp now and then, so no pixel is asked to hold still all night.
 */
@OptIn(ExperimentalFoundationApi::class)
@Composable
internal fun InkPlayer(
    song: Song,
    playedBy: String?,
    isPlaying: Boolean,
    isLoading: Boolean,
    position: PlaybackPosition,
    durationMs: Long,
    queue: List<Song>,
    queueIndex: Int,
    hasPrevious: Boolean,
    hasNext: Boolean,
    repeatMode: Int,
    shuffleEnabled: Boolean,
    autoplayEnabled: Boolean,
    signedIn: Boolean,
    accountName: String?,
    likeStatus: LikeStatus,
    onToggleLike: () -> Unit,
    onPlayPause: () -> Unit,
    onNext: () -> Unit,
    onPrevious: () -> Unit,
    onBlockedControl: () -> Unit,
    onSeek: (Long) -> Unit,
    onSeekFraction: (Float) -> Unit,
    onToggleShuffle: () -> Unit,
    onCycleRepeat: () -> Unit,
    onJumpTo: (Int) -> Unit,
    onRemoveFromQueue: (Int) -> Unit,
    onMoveInQueue: (Int, Int) -> Unit,
    onClearQueue: () -> Unit,
    onQueueSongMenu: (Int, Song) -> Unit,
    onOpenMenu: () -> Unit,
    onOpenAlbum: (String) -> Unit,
    onOpenArtist: (String?, String) -> Unit,
    onOpenPlaybackSource: () -> Unit,
    onListenTogether: () -> Unit,
    lyrics: List<LyricLine>?,
    lyricsSource: LyricsSource?,
    lyricsProviderStates: Map<LyricsSource, LyricsProviderState>,
    onSelectLyricsProvider: (LyricsSource) -> Unit,
    lyricsUnavailable: Boolean,
    lyricsOffsetOpen: Boolean,
    onDismissLyricsOffset: () -> Unit,
    modifier: Modifier = Modifier,
) {
    StatusBarIcons(dark = false)
    val hideStatusBar by PlayerSettings.hideStatusBar.collectAsStateWithLifecycle()
    // Locked to the words: the whole screen is theirs and no touch reaches anything.
    var sealed by rememberSaveable { mutableStateOf(false) }
    // Left alone, the player turns into the same page by itself, but for the lock: a touch brings it back.
    var awake by remember { mutableStateOf(true) }
    val alone = sealed || !awake
    HideStatusBar(hideStatusBar && !alone)
    HideSystemBars(alone)
    // Not while paused: a still page has no reason to hold the screen up.
    KeepScreenOn(sealed && isPlaying)
    val haptics = rememberHaptics()
    val haze = remember { HazeState() }
    // A music video is a cover that moves; twice on it and it has the whole screen.
    val film = showsMusicVideo(song)
    var filled by remember { mutableStateOf(false) }
    val tapped = remember { longArrayOf(0L) }
    var showQuality by remember { mutableStateOf(false) }
    LaunchedEffect(film) { if (!film) filled = false }
    PlayerBackHandler(enabled = filled) { filled = false }
    val locked = rememberControlsLocked()
    val offsetMs by PlayerSettings.lyricsOffsetMs.collectAsStateWithLifecycle()
    val playhead = rememberLyricPlayhead(position)
    val moving = isPlaying && position.advancing
    val timed = remember(lyrics) { lyrics?.takeIf { l -> l.any { it.timeMs > 0L } } }
    // The locked page's own copy: it knows when the singing is over, and lets the last line go.
    val staged = remember(timed, durationMs) { timed?.let { withOutro(it, durationMs) } }
    // Between the lines. With no timed words there is no telling, and the name is already up.
    val silent by remember(staged) { derivedStateOf { staged != null && (staged.getOrNull(staged.indexOfLast { it.timeMs <= playhead.positionMs })?.isGap ?: true) } }
    // A rest long enough for the cover to come up and be home again before the next word.
    val lull by remember(staged) {
        derivedStateOf {
            val at = playhead.positionMs
            val now = staged?.indexOfLast { it.timeMs <= at } // No words to make way for: the page is the cover's for the whole song.
                ?: return@derivedStateOf true
            val here = staged.getOrNull(now)
            if (here != null && !here.isGap) return@derivedStateOf false
            val sung = staged.drop(now + 1).firstOrNull { !it.isGap }?.timeMs ?: Long.MAX_VALUE
            sung - (here?.timeMs ?: 0L) >= 5_500L && at < sung - 1_350L
        }
    }

    // Nobody singing, and time enough to get out of the way of whoever is next.
    val clear by remember(staged) {
        derivedStateOf {
            val at = playhead.positionMs
            val now = staged?.indexOfLast { it.timeMs <= at } ?: return@derivedStateOf true
            if (staged.getOrNull(now)?.isGap == false) return@derivedStateOf false
            at < (staged.drop(now + 1).firstOrNull { !it.isGap }?.timeMs ?: Long.MAX_VALUE) - 1_350L
        }
    }
    // A record just put on is shown before it is listened to.
    var arriving by remember { mutableStateOf(false) }
    val opened = remember { arrayOf(song.videoId) }
    LaunchedEffect(song.videoId) {
        if (opened[0] == song.videoId) return@LaunchedEffect
        opened[0] = song.videoId
        arriving = true
        delay(4_200)
        arriving = false
    }

    val notes = rememberInkNotes(song, durationMs, timed)
    var card by remember { mutableStateOf<LyricCardOf?>(null) }
    val keep: (LyricLine) -> Unit = { line -> if (!line.isGap) (timed ?: lyrics.orEmpty()).let { all -> card = LyricCardOf(song, all, all.indexOfFirst { it === line }.coerceAtLeast(0)) } }

    // The line being sung, or the first there is; nothing at all where there are no words.
    val cardButton: @Composable () -> Unit = {
        val all = timed ?: lyrics.orEmpty()
        val first = remember(all) { all.firstOrNull { !it.isGap && it.text.isNotBlank() } }
        if (first != null) InkButton("ink_card", stringResource(Res.string.ink_card_open)) {
            haptics.play(Haptic.Tap)
            if (locked) onBlockedControl() else keep(timed?.lastOrNull { it.timeMs <= playhead.positionMs && !it.isGap && it.text.isNotBlank() } ?: first)
        }
    }

    var page by rememberSaveable { mutableStateOf(InkPage.WORDS) }
    var showOutput by remember { mutableStateOf(false) }
    var showPipeline by remember { mutableStateOf(false) }
    var showCast by remember { mutableStateOf(false) }
    var showProviders by remember { mutableStateOf(false) }
    val showSleepPanel = remember { mutableStateOf(false) }
    var showMembers by remember { mutableStateOf(false) }
    val openOutput = rememberOutputPicker { showOutput = true }
    val overlay = showOutput || showPipeline || showCast || showProviders || showMembers || lyricsOffsetOpen || showSleepPanel.value || showQuality || card != null
    PlayerBackHandler(enabled = page != InkPage.WORDS) { page = InkPage.WORDS }

    // ---- Locked to the words ----
    var holding by remember { mutableStateOf(false) }
    var nudges by remember { mutableIntStateOf(0) }
    val undo = remember { Animatable(0f) }
    LaunchedEffect(holding) {
        if (holding) {
            delay(120)
            undo.animateTo(1f, tween(900, easing = LinearEasing))
            haptics.play(Haptic.ToggleOff)
            sealed = false
            holding = false
        } else undo.animateTo(0f, tween(220))
    }
    // After the page's own, so this is the one back reaches first.
    PlayerBackHandler(enabled = sealed) { nudges++ }

    // ---- To sleep by ----
    val timer by PlayerPlatform.host.sleepTimer.collectAsStateWithLifecycle()
    var showSleep by showSleepPanel
    var restsIn by remember { mutableStateOf<Long?>(null) }
    LaunchedEffect(timer, durationMs) {
        while (timer != null) {
            restsIn = if (PlayerPlatform.host.sleepsAfterSong) (durationMs - position.positionMs).coerceAtLeast(0L) else PlayerPlatform.host.sleepRemainingMs()
            delay(500)
        }
        restsIn = null
    }
    // The music was put out by the timer with nobody here: so is the page, until it is touched.
    var ended by remember { mutableStateOf(false) }
    var armed by remember { mutableStateOf(false) }
    LaunchedEffect(timer) { if (timer != null) { armed = true; ended = false } else if (armed) { armed = false; ended = sealed } }
    LaunchedEffect(nudges, sealed) { ended = false }
    val resting = ended && !isPlaying
    PlayerBackHandler(enabled = showSleep) { showSleep = false }

    // ---- Going dark ----
    var touches by remember { mutableIntStateOf(0) }
    // Words with no times have to be read and turned by hand; the list of songs likewise.
    val reading = page == InkPage.QUEUE || (page == InkPage.LYRICS && timed == null && !lyrics.isNullOrEmpty())
    LaunchedEffect(touches, page, overlay, sealed, reading) { awake = true }
    LaunchedEffect(touches, page, overlay, sealed, reading, isPlaying, awake) {
        if (awake) {
            if (isPlaying && !reading && !overlay && !sealed) {
                delay(AWAKE_MS)
                awake = false
            }
        } else if (!isPlaying) {
            // Paused, and not just catching its breath between two songs.
            delay(900)
            awake = true
        }
    }
    val lit by animateFloatAsState(if (awake) 1f else 0f, tween(if (awake) 260 else 1_400, easing = FastOutSlowInEasing), label = "inkLit")

    // ---- Never quite still ----
    var step by remember { mutableIntStateOf(0) }
    LaunchedEffect(Unit) { while (true) { delay(55_000L); step++ } }
    val driftX by animateFloatAsState(DRIFT[step % DRIFT.size].first, tween(5_000), label = "inkDriftX")
    val driftY by animateFloatAsState(DRIFT[step % DRIFT.size].second, tween(5_000), label = "inkDriftY")

    val serif = inkSerif()
    val art = rememberPlayerArtwork(rememberRemoteArtworkUrl(song))
    val scrub = rememberPlayerScrub(song.videoId, position, durationMs)
    val volume = rememberPlayerVolume()

    val header: @Composable (Modifier) -> Unit = { m ->
        Row(m.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            AsyncImage(
                model = art.request,
                contentDescription = song.albumName ?: song.title,
                contentScale = ContentScale.Crop,
                onState = art::onState,
                modifier = Modifier
                    .size(60.dp)
                    // The one thing here with a colour of its own, and it keeps some of it in the dark.
                    .graphicsLayer { alpha = if (Ink.dims) 0.45f + 0.55f * lit else 1f }
                    .combinedClickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null,
                        onLongClick = { haptics.play(Haptic.Select); Ink.toggle() },
                        onClick = { song.albumId?.let(onOpenAlbum) },
                    ),
            )
            Spacer(Modifier.width(16.dp))
            Column(Modifier.weight(1f).graphicsLayer { alpha = lit }) {
                Text(
                    song.title, color = Ink.Paper, maxLines = 1, overflow = TextOverflow.Ellipsis,
                    style = TextStyle(fontFamily = serif, fontWeight = FontWeight.SemiBold, fontSize = 20.sp, lineHeight = 27.sp),
                    modifier = Modifier.clickable(remember { MutableInteractionSource() }, null) { song.albumId?.let(onOpenAlbum) },
                )
                Text(
                    song.artist, color = Ink.Paper.copy(alpha = 0.62f), maxLines = 1, overflow = TextOverflow.Ellipsis,
                    style = MaterialTheme.typography.bodyMedium.copy(fontSize = 14.sp),
                    modifier = Modifier.clickable(remember { MutableInteractionSource() }, null) { onOpenArtist(song.artistId, song.artist) },
                )
            }
            Row(Modifier.graphicsLayer { alpha = lit }) {
                cardButton()
                if (signedIn || song.usesDeviceLikes(signedIn)) {
                    val liked = likeStatus == LikeStatus.LIKE
                    InkButton(
                        name = "StarBorder", filled = liked,
                        description = stringResource(if (liked) Res.string.remove_from_liked else Res.string.like),
                    ) { haptics.play(if (liked) Haptic.ToggleOff else Haptic.ToggleOn); onToggleLike() }
                }
                Box(Modifier.menuAnchor()) {
                    InkButton("MoreHoriz", stringResource(Res.string.more)) { haptics.play(Haptic.Tap); onOpenMenu() }
                }
            }
        }
    }

    val stage: @Composable (Modifier) -> Unit = { m ->
        AnimatedContent(
            targetState = page,
            transitionSpec = { fadeIn(tween(420, delayMillis = 140)) togetherWith fadeOut(tween(180)) },
            label = "inkPage",
            modifier = m,
        ) { shown ->
            when (shown) {
                InkPage.WORDS -> InkWords(
                    onHold = { timed?.lastOrNull { it.timeMs <= playhead.positionMs }?.let { haptics.play(Haptic.ToggleOn); keep(it) } },
                    song = song, lines = timed, playhead = playhead, moving = moving,
                    onNext = { if (locked) onBlockedControl() else if (hasNext) { haptics.play(Haptic.SkipNext); onNext() } },
                    onPrevious = { if (locked) onBlockedControl() else { haptics.play(Haptic.SkipPrevious); onPrevious() } },
                    notes = notes,
                )
                InkPage.LYRICS -> Box {
                    InkLyrics(
                    lines = lyrics.orEmpty(), trackKey = song.videoId, playhead = playhead, moving = moving,
                    unavailable = lyricsUnavailable, onProviders = { showProviders = true },
                    onSeek = { onSeek(adjustedLyricsSeekTarget(it, offsetMs)) },
                    notes = notes, onHold = { haptics.play(Haptic.ToggleOn); keep(it) },
                    )
                    InkButton("ink_swap", stringResource(Res.string.lyric_versions), size = 22.dp, modifier = Modifier.align(Alignment.TopEnd)) {
                        haptics.play(Haptic.Tap)
                        showProviders = true
                    }
                }
                InkPage.QUEUE -> InlineQueue(
                    queue = queue, currentIndex = queueIndex, autoplayEnabled = autoplayEnabled, controlsLocked = locked,
                    hazeState = haze, onJumpTo = onJumpTo, onRemove = onRemoveFromQueue, onMove = onMoveInQueue,
                    onClear = onClearQueue, onSongMenu = onQueueSongMenu, repeatMode = repeatMode,
                    modifier = Modifier.fillMaxSize(),
                )
            }
        }
    }

    val controls: @Composable (Modifier) -> Unit = { m ->
        Column(m.fillMaxWidth().graphicsLayer { alpha = lit }, horizontalAlignment = Alignment.CenterHorizontally) {
            InkLine(
                value = { scrub.shown(position.positionMs, durationMs) },
                onDrag = { scrub.drag(it) },
                onRelease = { scrub.release(onSeekFraction) },
                description = stringResource(Res.string.now_playing),
                head = true,
            )
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                val at = (scrub.shown(position.positionMs, durationMs) * durationMs).toLong()
                val small = MaterialTheme.typography.labelMedium.copy(fontSize = 12.sp, fontWeight = FontWeight.Normal)
                Text(inkTime(at), color = Ink.Paper.copy(alpha = 0.6f), style = small)
                Text("−" + inkTime((durationMs - at).coerceAtLeast(0L)), color = Ink.Paper.copy(alpha = 0.6f), style = small)
            }
            Row(
                Modifier.fillMaxWidth().padding(top = 6.dp, bottom = 8.dp),
                horizontalArrangement = Arrangement.SpaceEvenly, verticalAlignment = Alignment.CenterVertically,
            ) {
                InkButton("SkipPrevious", stringResource(Res.string.widget_previous), size = 32.dp, touch = 64.dp, enabled = !locked) {
                    haptics.play(Haptic.SkipPrevious); onPrevious()
                }
                InkPlayRing(isPlaying, isLoading, { scrub.shown(position.positionMs, durationMs) }) {
                    haptics.play(if (isPlaying) Haptic.Pause else Haptic.Resume); onPlayPause()
                }
                InkButton("SkipNext", stringResource(Res.string.widget_next), size = 32.dp, touch = 64.dp, enabled = !locked && hasNext) {
                    haptics.play(Haptic.SkipNext); onNext()
                }
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(InkGlyphs.named("VolumeMute"), null, Modifier.size(20.dp), Ink.Paper.copy(alpha = 0.6f))
                Spacer(Modifier.width(12.dp))
                InkLine(
                    value = { volume.level.value }, onDrag = { volume.drag(it) }, onRelease = { volume.release() },
                    description = "音量", modifier = Modifier.weight(1f),
                )
                Spacer(Modifier.width(12.dp))
                Icon(InkGlyphs.named("VolumeUp"), null, Modifier.size(20.dp), Ink.Paper.copy(alpha = 0.6f))
            }
            Row(Modifier.fillMaxWidth().padding(top = 6.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                InkSwitch(Modifier.weight(1f), "bc_lyrics_quote", stringResource(Res.string.open_lyrics), page == InkPage.LYRICS) {
                    haptics.play(Haptic.Select); page = if (page == InkPage.LYRICS) InkPage.WORDS else InkPage.LYRICS
                }
                InkSwitch(Modifier.weight(1f), "ink_full", stringResource(Res.string.ink_lock), false) {
                    haptics.play(Haptic.ToggleOn)
                    if (page == InkPage.QUEUE || timed == null) page = InkPage.WORDS
                    sealed = true
                    nudges++
                }
                if (song.isVideo || OtherCut.mode || OtherCut.known == song.videoId) InkSwitch(
                    Modifier.weight(1f).graphicsLayer { alpha = if (OtherCut.busy) 0.4f else 1f },
                    if (showsMusicVideo(song) || (!song.isVideo && OtherCut.stuck(song.videoId))) "MusicNote" else "ink_video", stringResource(if (showsMusicVideo(song) || (!song.isVideo && OtherCut.stuck(song.videoId))) Res.string.ink_song else Res.string.ink_video), false,
                ) { if (locked) onBlockedControl() else if (!OtherCut.busy) { haptics.play(Haptic.Select); OtherCut.toggle() } }
                InkSwitch(Modifier.weight(1f), "ink_moon", stringResource(Res.string.ink_sleep), timer != null) { haptics.play(Haptic.Tap); showSleep = true }
                InkSwitch(Modifier.weight(1f), "bc_shuffle", stringResource(Res.string.queue_shuffle), shuffleEnabled) { haptics.play(Haptic.Select); if (locked) onBlockedControl() else onToggleShuffle() }
                InkSwitch(Modifier.weight(1f), "output", stringResource(Res.string.audio_output), false) { haptics.play(Haptic.Tap); openOutput() }
                InkSwitch(Modifier.weight(1f), if (repeatMode == RepeatModes.ONE) "bc_repeat_one" else "bc_repeat", stringResource(Res.string.queue_repeat), repeatMode != RepeatModes.OFF) {
                    haptics.play(Haptic.Select); if (locked) onBlockedControl() else onCycleRepeat()
                }
                InkSwitch(Modifier.weight(1f), "bc_queue", stringResource(Res.string.queue), page == InkPage.QUEUE) {
                    haptics.play(Haptic.Select); page = if (page == InkPage.QUEUE) InkPage.WORDS else InkPage.QUEUE
                }
            }
        }
    }

    Box(
        modifier
            .fillMaxSize()
            .background(Color.Black)
            // Ahead of everything: a touch in the dark only turns the lights on.
            .pointerInput(Unit) {
                awaitPointerEventScope {
                    while (true) {
                        val event = awaitPointerEvent(PointerEventPass.Initial)
                        val down = event.changes.any { it.pressed && !it.previousPressed }
                        if (sealed) {
                            // Every touch ends here. One that stays put for a second lifts the lock.
                            event.changes.forEach { it.consume() }
                            if (!down) continue
                            val finger = event.changes.first { it.pressed }
                            nudges++
                            holding = true
                            do {
                                val rest = awaitPointerEvent(PointerEventPass.Initial)
                                rest.changes.forEach { it.consume() }
                                val still = rest.changes.firstOrNull { it.id == finger.id }
                                if (still == null || !still.pressed || (still.position - finger.position).getDistance() > viewConfiguration.touchSlop * 3) holding = false
                            } while (rest.changes.any { it.pressed })
                            holding = false
                            touches++
                        } else if (down) {
                            val asleep = !awake
                            touches++
                            if (asleep) {
                                tapped[0] = System.currentTimeMillis()
                                event.changes.forEach { it.consume() }
                                do {
                                    val rest = awaitPointerEvent(PointerEventPass.Initial)
                                    rest.changes.forEach { it.consume() }
                                } while (rest.changes.any { it.pressed })
                            }
                        } else if (event.changes.any { it.previousPressed && !it.pressed }) touches++
                    }
                }
            },
    ) {
        val lone: @Composable (Boolean) -> Unit = { strip ->
            if (page == InkPage.LYRICS && timed != null && !strip) InkLyrics(
                lines = lyrics.orEmpty(), trackKey = song.videoId, playhead = playhead, moving = moving,
                unavailable = lyricsUnavailable, onProviders = {}, onSeek = {}, grand = true, notes = notes,
            ) else if (staged != null || film) InkWords(song = song, lines = staged, playhead = playhead, moving = moving, onNext = {}, onPrevious = {}, grand = !strip, notes = notes, strip = strip)
        }
        val restText = when {
            restsIn == null -> null
            PlayerPlatform.host.sleepsAfterSong -> stringResource(Res.string.ink_sleep_after)
            else -> stringResource(Res.string.ink_sleep_left, ((restsIn!! + 59_999L) / 60_000L).toInt())
        }
        val dusk = when {
            resting -> 0f
            restsIn == null -> 1f
            // The song's own end comes at once; a set time is walked down to.
            else -> 0.12f + 0.88f * (restsIn!! / (if (PlayerPlatform.host.sleepsAfterSong) 30_000f else 120_000f)).coerceIn(0f, 1f)
        }
        // A phone on its side has no room for a sleeve: there it is the page it always was.
        BoxWithConstraints(Modifier.fillMaxSize()) {
        val strip = film && maxWidth > maxHeight * 1.05f
        if (film || (Ink.sleeve && !(maxWidth > maxHeight && maxHeight < 480.dp))) {
            val desk = rememberDeskClock()
            SleevePage(
                song = song, url = rememberRemoteArtworkUrl(song), bare = alone,
                open = !film && alone && (lull || (arriving && clear)),
                film = if (!film) null else { m ->
                    MusicVideoSurface(song.videoId, fit = false, onRenderedChanged = {}, modifier = m)
                },
                filled = filled,
                onFilm = {
                    val now = System.currentTimeMillis()
                    if (now - tapped[0] < 420L) { filled = !filled; tapped[0] = 0L; haptics.play(Haptic.Select) } else tapped[0] = now
                },
                small = !alone && page != InkPage.WORDS, moving = moving,
                clock = desk.time + "　" + desk.date, rest = restText, dusk = if (alone) dusk else 1f,
                bolted = sealed, nudges = nudges, undo = { undo.value },
                onCover = { song.albumId?.let(onOpenAlbum) },
                onHoldCover = { haptics.play(Haptic.Select); Ink.toggle() },
                buttons = {
                    if (film) InkQuality { haptics.play(Haptic.Tap); showQuality = true } else cardButton()
                    if (signedIn || song.usesDeviceLikes(signedIn)) {
                        val liked = likeStatus == LikeStatus.LIKE
                        InkButton(
                            name = "StarBorder", filled = liked,
                            description = stringResource(if (liked) Res.string.remove_from_liked else Res.string.like),
                        ) { haptics.play(if (liked) Haptic.ToggleOff else Haptic.ToggleOn); onToggleLike() }
                    }
                    Box(Modifier.menuAnchor()) {
                        InkButton("MoreHoriz", stringResource(Res.string.more)) { haptics.play(Haptic.Tap); onOpenMenu() }
                    }
                },
                controls = controls,
                words = { bare -> if (bare) lone(strip) else stage(Modifier.fillMaxSize()) },
            )
        } else AnimatedContent(
            targetState = alone,
            transitionSpec = {
                // Asked for, it comes at once; by itself, it takes its time.
                if (targetState && !sealed) fadeIn(tween(1_000, delayMillis = 420)) togetherWith fadeOut(tween(520))
                else fadeIn(tween(620, delayMillis = 160)) togetherWith fadeOut(tween(240))
            },
            label = "inkSealed",
        ) { bare ->
            if (bare) InkAlone(
                song, nudges, { undo.value },
                bolted = sealed,
                resting = !moving || silent,
                lull = lull || (arriving && clear),
                moving = moving,
                rest = restText,
                dusk = dusk,
                cover = { m -> AsyncImage(art.request, null, m, contentScale = ContentScale.Crop, onState = art::onState) },
                modifier = Modifier.graphicsLayer { translationX = driftX.dp.toPx(); translationY = driftY.dp.toPx() },
            ) {
                lone(false)
            } else BoxWithConstraints(
                Modifier
                    .fillMaxSize()
                    .windowInsetsPadding(stableStatusBarInsets())
                    .navigationBarsPadding()
                    .graphicsLayer { translationX = driftX.dp.toPx(); translationY = driftY.dp.toPx() },
            ) {
                if (maxWidth > maxHeight * 1.05f) {
                    Row(Modifier.fillMaxSize().padding(horizontal = 36.dp, vertical = 20.dp)) {
                        Column(Modifier.weight(0.40f).fillMaxHeight(), verticalArrangement = Arrangement.SpaceBetween) {
                            header(Modifier.padding(top = 8.dp))
                            controls(Modifier)
                        }
                        Spacer(Modifier.width(36.dp))
                        stage(Modifier.weight(0.60f).fillMaxHeight())
                    }
                } else {
                    Column(Modifier.fillMaxSize(), horizontalAlignment = Alignment.CenterHorizontally) {
                        Box(Modifier.fillMaxWidth().height(34.dp).graphicsLayer { alpha = lit }, contentAlignment = Alignment.TopCenter) {
                            Canvas(Modifier.padding(top = 8.dp).size(30.dp, 2.dp)) {
                                drawLine(Ink.Paper.copy(alpha = 0.4f), Offset(0f, size.height / 2), Offset(size.width, size.height / 2), 1.2.dp.toPx(), StrokeCap.Round)
                            }
                        }
                        header(Modifier.widthIn(max = 640.dp).padding(start = 24.dp, end = 12.dp))
                        stage(Modifier.weight(1f).widthIn(max = 760.dp).fillMaxWidth().padding(vertical = 14.dp, horizontal = if (page == InkPage.QUEUE) 24.dp else 6.dp))
                        controls(Modifier.widthIn(max = 640.dp).padding(horizontal = 28.dp).padding(bottom = 14.dp))
                    }
                }
            }
        }

        }
        androidx.compose.animation.AnimatedVisibility(showSleep, enter = fadeIn(tween(320)), exit = fadeOut(tween(260))) {
            InkSleep(
                running = timer != null,
                left = restsIn?.takeUnless { PlayerPlatform.host.sleepsAfterSong },
                onPick = { minutes ->
                    haptics.play(Haptic.ToggleOn)
                    PlayerPlatform.host.sleepIn(minutes)
                    showSleep = false
                    if (page == InkPage.QUEUE || timed == null) page = InkPage.WORDS
                    sealed = true
                    nudges++
                },
                onOff = { haptics.play(Haptic.ToggleOff); PlayerPlatform.host.stayAwake(); showSleep = false },
                onDismiss = { showSleep = false },
            )
        }
        if (showQuality) VideoQualitySheet(haze) { showQuality = false }
        if (showOutput) AudioOutputSheet(haze, accountName, { showOutput = false }, { showPipeline = true }, { showCast = true })
        if (showProviders) LyricsProviderSheet(
            hazeState = haze, currentSource = lyricsSource, states = lyricsProviderStates,
            onSelect = onSelectLyricsProvider, onDismiss = { showProviders = false }, song = song, durationMs = durationMs,
        )
        if (showPipeline) AudioPipelineDialog(haze, isPlaying) { showPipeline = false }
        if (showCast) PlayerPlatform.host.CastDialog(hazeState = haze, onDismiss = { showCast = false })
        if (showMembers) ListenTogetherMembersSheet(haze, { showMembers = false }, { showMembers = false; onListenTogether() })
        if (lyricsOffsetOpen) LyricsOffsetSheet(haze, onDismissLyricsOffset)
        card?.let { LyricCardSheet(it, rememberRemoteArtworkUrl(song)) { card = null } }
    }
}

private val DRIFT = listOf(0f to 0f, 2f to 1.5f, -1.5f to 2.5f, -2.5f to -1f, 1f to -2.5f, 2.5f to 0.5f)

@Composable
fun inkSerif(): FontFamily = FontFamily(
    Font(Res.font.au_lait_serif_light, FontWeight.Light),
    Font(Res.font.au_lait_serif_semi, FontWeight.SemiBold),
)

/**
 * Nothing but the words, with the record they come from noted at the foot: lit
 * when the song is new, faint under a voice. Where nobody sings for a while the
 * record itself comes up to the middle of the page, and goes home before the
 * next word. A touch puts the way out in the note's place for a moment.
 */
@Composable
internal fun InkAlone(
    song: Song,
    nudges: Int,
    undo: () -> Float,
    /** Whether there is a lock to show the way out of. */
    bolted: Boolean,
    /** Nobody singing just now. */
    resting: Boolean,
    /** A long rest: the middle of the page is the cover's. */
    lull: Boolean,
    moving: Boolean,
    /** When the music will stop, in words; null for no timer. */
    rest: String?,
    /** How much light is left: 1, and down to nothing as the timer runs out. */
    dusk: Float,
    cover: @Composable (Modifier) -> Unit,
    modifier: Modifier,
    words: @Composable () -> Unit,
) {
    var hint by remember { mutableStateOf(false) }
    var fresh by remember { mutableStateOf(true) }
    LaunchedEffect(nudges, bolted) { hint = bolted; delay(2_200); hint = false }
    // Left alone it sinks to a night light; a touch brings it back.
    var deep by remember { mutableStateOf(false) }
    LaunchedEffect(nudges) { deep = false; delay(20_000); deep = true }
    val lamp by animateFloatAsState(if (!deep || !Ink.dims) 1f else if (rest == null) 0.62f else 0.5f, tween(if (deep && Ink.dims) 3_000 else 260), label = "inkLamp")
    val evening by animateFloatAsState(if (deep || dusk == 0f) dusk else maxOf(dusk, 0.6f), tween(if (dusk == 0f) 5_000 else 900), label = "inkDusk")
    val clock = rememberDeskClock()
    // Up slowly once the last line has gone, down in time for the next.
    val lift = remember { Animatable(if (lull) 1f else 0f) }
    // Where the last song's note was when it went: it fades there, and doesn't fly off with the new one.
    val left = remember { floatArrayOf(0f) }
    val playing = remember { arrayOf(song.videoId) }
    val landed = remember { booleanArrayOf(true) }
    if (playing[0] != song.videoId) {
        left[0] = androidx.compose.runtime.snapshots.Snapshot.withoutReadObservation { lift.value }
        playing[0] = song.videoId
        landed[0] = false
    }
    LaunchedEffect(song.videoId) { delay(700); landed[0] = true }
    LaunchedEffect(lull, song.videoId) {
        // A new record is in the middle already when it comes to light.
        if (lull && !landed[0]) { landed[0] = true; lift.snapTo(1f) }
        if (lull) lift.animateTo(1f, tween(1_700, delayMillis = 350, easing = GLIDE)) else lift.animateTo(0f, tween(1_200, easing = GLIDE))
    }
    // So slight that it is felt more than seen.
    val breath = remember { Animatable(0f) }
    LaunchedEffect(lull && moving) {
        if (lull && moving) {
            delay(2_100)
            while (true) {
                breath.animateTo(1f, tween(4_200, easing = FastOutSlowInEasing))
                breath.animateTo(0f, tween(4_200, easing = FastOutSlowInEasing))
            }
        } else breath.animateTo(0f, tween(700))
    }
    LaunchedEffect(song.videoId) { fresh = true; delay(5_500); fresh = false }
    val hinted by animateFloatAsState(if (hint) 1f else 0f, tween(if (hint) 200 else 900), label = "inkHint")
    val light by animateFloatAsState(if (fresh || resting || !Ink.dims) 1f else 0f, tween(if (fresh || resting) 900 else 1_600, easing = FastOutSlowInEasing), label = "inkNote")
    val near by animateFloatAsState(if (fresh) 1f else 0f, tween(1_400, easing = FastOutSlowInEasing), label = "inkNear")
    BoxWithConstraints(modifier.graphicsLayer { alpha = lamp * evening }.fillMaxSize().windowInsetsPadding(stableStatusBarInsets()).padding(horizontal = 10.dp).padding(top = 10.dp, bottom = 14.dp)) {
        // On its side the height belongs to the words: the note goes on one line.
        val flat = maxWidth > maxHeight
        val room = maxWidth * 0.74f
        Column(Modifier.fillMaxSize()) {
            if (!flat) Row(
                Modifier.fillMaxWidth().padding(horizontal = 18.dp).height(30.dp).graphicsLayer { alpha = 0.5f },
                verticalAlignment = Alignment.CenterVertically,
            ) {
                InkClockText(clock.time, 16)
                rest?.let { InkClockText(it, 13, Modifier.padding(start = 14.dp)) }
                Spacer(Modifier.weight(1f))
                InkClockText(clock.date + (clock.battery?.let { "　$it%" } ?: ""), 13)
            }
            // A page of lines has something in its middle even while nobody sings: it makes way.
            Box(Modifier.weight(1f).fillMaxWidth().graphicsLayer { alpha = (1f - lift.value / 0.3f).coerceIn(0f, 1f) }) { words() }
            // Kept clear at the foot, so what comes and goes never crosses a line of the song.
            Box(Modifier.fillMaxWidth().height(if (flat) 46.dp else 64.dp), contentAlignment = Alignment.Center) {
                if (flat) {
                    InkClockText(clock.time + (rest?.let { "　$it" } ?: ""), if (rest == null) 16 else 14, Modifier.align(Alignment.CenterStart).padding(start = 32.dp).graphicsLayer { alpha = 0.5f })
                    InkClockText(clock.date + (clock.battery?.let { "　$it%" } ?: ""), 13, Modifier.align(Alignment.CenterEnd).padding(end = 32.dp).graphicsLayer { alpha = 0.5f })
                }
                Row(
                    Modifier.graphicsLayer { alpha = (maxOf(hinted, undo().coerceAtMost(0.2f) * 5f) * 2f - 1f).coerceIn(0f, 1f) },
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    InkLockRing(undo)
                    Spacer(Modifier.width(12.dp))
                    Text(stringResource(Res.string.ink_unlock), color = Ink.Paper.copy(alpha = 0.7f), style = MaterialTheme.typography.bodyMedium.copy(fontSize = 13.sp))
                }
            }
        }
        AnimatedContent(
            targetState = song,
            contentKey = { it.videoId },
            transitionSpec = { (fadeIn(tween(1_100, delayMillis = 420)) + androidx.compose.animation.scaleIn(tween(1_500, delayMillis = 420, easing = GLIDE), initialScale = 0.955f)) togetherWith fadeOut(tween(400)) },
            label = "inkNoted",
            modifier = Modifier.graphicsLayer {
                // Gone before the way out comes: crossed, they read as a smudge. Up in the middle it is in nobody's way.
                val asked = (maxOf(hinted, (undo() * 5f).coerceAtMost(1f)) * 2f).coerceAtMost(1f)
                alpha = 1f - asked * (1f - lift.value)
            },
        ) { shown ->
            // An outgoing song's cover is gone from the player already; its place is held.
            InkNoted(shown, flat, room, { if (shown.videoId == song.videoId) lift.value else left[0] }, { near }, { light }, { breath.value }) { m ->
                if (shown.videoId == song.videoId) cover(m) else Spacer(m)
            }
        }
    }
}

/**
 * [lines] with a rest after the last of them, where the song plays on long
 * enough without words. Where nobody noted when the last line ends, it is given
 * the time it would take to sing.
 */
internal fun withOutro(lines: List<LyricLine>, durationMs: Long): List<LyricLine> {
    val last = lines.lastOrNull()?.takeIf { !it.isGap } ?: return lines
    val sung = last.sungUntilMs?.takeIf { it > last.timeMs }
        ?: (last.timeMs + (last.text.count { !it.isWhitespace() } * 380L).coerceIn(3_500L, 8_000L))
    val over = sung + 1_800L
    // Not known yet, or not worth the trip.
    if (durationMs <= 0L || durationMs - over < 6_000L) return lines
    return lines + LyricLine(timeMs = over, text = "")
}

/** Sets off and lands without a jolt either way. */
internal val GLIDE = androidx.compose.animation.core.CubicBezierEasing(0.6f, 0f, 0.16f, 1f)

/**
 * The record a song is from: a note at the foot of the page at [lift] 0, the
 * cover in the middle with its name under it at 1. One cover makes the whole
 * way, and everything that moves is read while placing, so nothing is laid out
 * again on the way.
 */
@Composable
private fun InkNoted(
    song: Song,
    flat: Boolean,
    room: androidx.compose.ui.unit.Dp,
    lift: () -> Float,
    near: () -> Float,
    light: () -> Float,
    breath: () -> Float,
    cover: @Composable (Modifier) -> Unit,
) {
    val serif = inkSerif()
    val name: @Composable (Int, Int, Modifier) -> Unit = { size, lines, m ->
        Text(
            song.title, color = Ink.Paper, maxLines = lines, overflow = TextOverflow.Ellipsis, modifier = m,
            style = TextStyle(fontFamily = serif, fontWeight = FontWeight.SemiBold, fontSize = size.sp, lineHeight = (size * 1.4f).sp, textAlign = if (lines > 1) TextAlign.Center else TextAlign.Start),
        )
    }
    val artist: @Composable (Int, Modifier) -> Unit = { size, m ->
        Text(
            song.artist, color = Ink.Paper.copy(alpha = 0.7f), maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = m,
            style = MaterialTheme.typography.bodySmall.copy(fontSize = size.sp, lineHeight = (size * 1.42f).sp),
        )
    }
    Layout(
        contents = listOf(
            { cover(Modifier) },
            {
                if (flat) Row(verticalAlignment = Alignment.CenterVertically) {
                    name(15, 1, Modifier.weight(1f, fill = false))
                    Spacer(Modifier.width(12.dp))
                    artist(12, Modifier.widthIn(max = room * 0.3f))
                } else Column { name(15, 1, Modifier); artist(12, Modifier) }
            },
            {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    name(if (flat) 18 else 22, 2, Modifier)
                    artist(13, Modifier.padding(top = 4.dp))
                }
            },
        ),
        modifier = Modifier.fillMaxSize(),
    ) { (art, foot, caption), constraints ->
        val w = constraints.maxWidth
        val h = constraints.maxHeight
        val footHeight = (if (flat) 46.dp else 64.dp).toPx()
        val small = (if (flat) 32.dp else 44.dp).toPx()
        val gap = 12.dp.toPx()
        val large = minOf(w * 0.70f, (h - footHeight) * (if (flat) 0.60f else 0.46f)).toInt()
        val coverAt = art.first().measure(Constraints.fixed(large, large))
        val footText = foot.first().measure(Constraints(maxWidth = ((if (flat) room * 0.66f else room).toPx() - small - gap).toInt()))
        val under = caption.first().measure(Constraints(maxWidth = (w * 0.8f).toInt()))
        layout(w, h) {
            val group = small + gap + footText.width
            val space = 22.dp.toPx()
            // The cover and its name together sit in the middle of what the words would have.
            val top = (h - footHeight - large - space - under.height) / 2f + (if (flat) 0f else 14.dp.toPx())
            coverAt.placeWithLayer(0, 0) {
                val up = lift()
                val k = 1f + 0.18f * near()
                val from = small * k
                val size = (from + (large - from) * up) * (1f + 0.014f * breath() * up)
                val cx0 = w / 2f - group * k / 2f + from / 2f
                val cy0 = h - footHeight / 2f
                val cx = cx0 + (w / 2f - cx0) * up
                val cy = cy0 + (top + large / 2f - cy0) * up
                transformOrigin = TransformOrigin(0f, 0f)
                scaleX = size / large
                scaleY = size / large
                translationX = cx - size / 2f
                translationY = cy - size / 2f
                alpha = (0.55f + 0.45f * light()).let { it + (1f - it) * up }
            }
            footText.placeWithLayer(0, 0) {
                val up = lift()
                val k = 1f + 0.18f * near()
                transformOrigin = TransformOrigin(0f, 0f)
                scaleX = k
                scaleY = k
                translationX = w / 2f - group * k / 2f + (small + gap) * k
                translationY = h - footHeight / 2f - footText.height * k / 2f
                // Out of the way before the cover, growing, reaches over it.
                alpha = (0.50f + 0.45f * light()) * (1f - up / 0.12f).coerceIn(0f, 1f)
            }
            under.placeWithLayer(0, 0) {
                val here = ((lift() - 0.72f) / 0.28f).coerceIn(0f, 1f)
                translationX = (w - under.width) / 2f
                // Hung from the cover's lower edge all the way, never under it.
                val up = lift()
                val from = small * (1f + 0.18f * near())
                val cy0 = h - footHeight / 2f
                translationY = cy0 + (top + large / 2f - cy0) * up + (from + (large - from) * up) / 2f + space
                alpha = here * 0.95f
            }
        }
    }
}

/** How long to stay up: a short list on black. Picking one locks the page to the words. */
@Composable
internal fun InkSleep(running: Boolean, left: Long?, onPick: (Int?) -> Unit, onOff: () -> Unit, onDismiss: () -> Unit) {
    val serif = inkSerif()
    BoxWithConstraints(
        Modifier.fillMaxSize().background(Color.Black.copy(alpha = 0.94f))
            .clickable(remember { MutableInteractionSource() }, null, onClick = onDismiss),
        contentAlignment = Alignment.Center,
    ) {
        val flat = maxWidth > maxHeight
        val row = if (flat) 40.dp else 58.dp
        Column(Modifier.widthIn(max = 340.dp).fillMaxWidth().padding(horizontal = 32.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(InkGlyphs.named("ink_moon"), null, Modifier.size(26.dp), Ink.Paper)
                Spacer(Modifier.width(12.dp))
                Text(stringResource(Res.string.ink_sleep), color = Ink.Paper, style = TextStyle(fontFamily = serif, fontWeight = FontWeight.SemiBold, fontSize = 24.sp))
            }
            Text(
                if (left != null) stringResource(Res.string.ink_sleep_left, ((left + 59_999L) / 60_000L).toInt())
                else if (running) stringResource(Res.string.ink_sleep_after) else stringResource(Res.string.ink_sleep_note),
                color = Ink.Paper.copy(alpha = 0.6f), modifier = Modifier.padding(top = 8.dp, bottom = if (flat) 6.dp else 20.dp),
                style = MaterialTheme.typography.bodySmall.copy(fontSize = 13.sp, lineHeight = 19.sp),
            )
            val item: @Composable (String, () -> Unit) -> Unit = { label, tap ->
                Box(
                    Modifier.fillMaxWidth().height(row)
                        .drawBehind { drawLine(Ink.Line, Offset(0f, 0f), Offset(size.width, 0f), 0.8.dp.toPx()) }
                        .clickable(remember { MutableInteractionSource() }, null, onClick = tap),
                    contentAlignment = Alignment.CenterStart,
                ) { Text(label, color = Ink.Paper, style = TextStyle(fontFamily = serif, fontWeight = FontWeight.Light, fontSize = if (flat) 17.sp else 21.sp)) }
            }
            item(stringResource(Res.string.ink_sleep_song)) { onPick(null) }
            for (m in listOf(15, 30, 45, 60)) item(stringResource(Res.string.ink_sleep_minutes, m)) { onPick(m) }
            if (running) item(stringResource(Res.string.ink_sleep_off), onOff)
        }
    }
}

@Composable
private fun InkClockText(text: String, size: Int, modifier: Modifier = Modifier) = Text(
    text, color = Ink.Paper, maxLines = 1, modifier = modifier,
    style = TextStyle(fontFamily = inkSerif(), fontWeight = FontWeight.Light, fontSize = size.sp),
)

/** A lock in a ring that fills while it is held; the shackle comes away at the end of it. */
@Composable
internal fun InkLockRing(undo: () -> Float) {
    Canvas(Modifier.size(44.dp)) {
        val u = undo()
        val r = 20.dp.toPx()
        val box = Offset(center.x - r, center.y - r)
        drawCircle(Ink.Paper.copy(alpha = 0.26f), r, style = Stroke(1.dp.toPx()))
        if (u > 0f) drawArc(Ink.Paper, -90f, 360f * u, false, box, Size(r * 2, r * 2), style = Stroke(1.6.dp.toPx(), cap = StrokeCap.Round))
        val s = 1.dp.toPx()
        val pen = Stroke(1.2.dp.toPx(), cap = StrokeCap.Round, join = androidx.compose.ui.graphics.StrokeJoin.Round)
        val lift = 2.6f * s * ((u - 0.7f) / 0.3f).coerceIn(0f, 1f)
        drawRect(Ink.Paper, Offset(center.x - 5.5f * s, center.y - 0.5f * s), Size(11f * s, 7.5f * s), style = pen)
        val foot = center.y - 0.5f * s
        drawPath(
            Path().apply {
                moveTo(center.x - 3.4f * s, foot)
                lineTo(center.x - 3.4f * s, foot - 3f * s - lift)
                arcTo(androidx.compose.ui.geometry.Rect(center.x - 3.4f * s, foot - 6.4f * s - lift, center.x + 3.4f * s, foot + 0.4f * s - lift), 180f, 180f, false)
                lineTo(center.x + 3.4f * s, foot - lift)
            },
            Ink.Paper, style = pen,
        )
    }
}

/** The words, or while there are none the song's own name, set the same way. */
@Composable
internal fun InkWords(
    song: Song,
    lines: List<LyricLine>?,
    playhead: LyricPlayhead,
    moving: Boolean,
    onNext: () -> Unit,
    onPrevious: () -> Unit,
    grand: Boolean = false,
    notes: List<LyricLine>? = null,
    onHold: (() -> Unit)? = null,
    strip: Boolean = false,
) {
    val hold by rememberUpdatedState(onHold)
    val next by rememberUpdatedState(onNext)
    val previous by rememberUpdatedState(onPrevious)
    Box(
        Modifier
            .fillMaxSize()
            .holdForInk { hold?.invoke() }
            .pointerInput(Unit) {
                var run = 0f
                detectHorizontalDragGestures(
                    onDragStart = { run = 0f },
                    onDragEnd = { if (run < -56.dp.toPx()) next() else if (run > 56.dp.toPx()) previous() },
                ) { change, by -> change.consume(); run += by }
            },
    ) {
        if (lines != null) {
            MagazineLyrics(lines, song.videoId, playhead, moving, Modifier.fillMaxSize(), grand = grand, notes = notes, strip = strip)
        } else {
            val name = remember(song.title) { listOf(LyricLine(timeMs = 1L, text = song.title, sungUntilMs = Long.MAX_VALUE / 4)) }
            val time = remember(name) { mutableLongStateOf(1L) }
            LaunchedEffect(name) {
                val from = withFrameNanos { it }
                while (time.longValue < 5_000L) withFrameNanos { time.longValue = 1L + (it - from) / 1_000_000L }
            }
            MagazineLyrics(name, "title:" + song.videoId, playhead, false, Modifier.fillMaxSize(), time = time, grand = grand, strip = strip)
        }
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun InkLyrics(
    lines: List<LyricLine>,
    trackKey: String,
    playhead: LyricPlayhead,
    moving: Boolean,
    unavailable: Boolean,
    onProviders: () -> Unit,
    onSeek: (Long) -> Unit,
    grand: Boolean = false,
    notes: List<LyricLine>? = null,
    onHold: (LyricLine) -> Unit = {},
) {
    val serif = inkSerif()
    if (lines.isEmpty()) {
        Box(Modifier.fillMaxSize().clickable(remember { MutableInteractionSource() }, null, onClick = onProviders), contentAlignment = Alignment.Center) {
            if (unavailable) {
                Text(stringResource(Res.string.no_lyrics_found), color = Ink.Paper.copy(alpha = 0.7f), style = TextStyle(fontFamily = serif, fontWeight = FontWeight.Light, fontSize = 20.sp))
            }
        }
        return
    }
    val timed = remember(lines) { lines.any { it.timeMs > 0L } }
    val clock = rememberLyricClock(trackKey, playhead, moving, timed)
    val current by remember(lines, clock) { derivedStateOf { if (timed) lines.indexOfLast { it.timeMs <= clock.longValue } else -1 } }
    val list = rememberLazyListState()
    var held by remember { mutableIntStateOf(0) }
    LaunchedEffect(list) {
        androidx.compose.runtime.snapshotFlow { list.isScrollInProgress }.collect { if (it) held++ }
    }
    BoxWithConstraints(Modifier.fillMaxSize()) {
        val third = with(LocalDensity.current) { (maxHeight * 0.32f).roundToPx() }
        LaunchedEffect(current) {
            // Left where it is while a finger has it.
            if (current >= 0 && !list.isScrollInProgress) list.animateScrollToItem(current, 0)
        }
        LazyColumn(
            state = list,
            contentPadding = PaddingValues(top = with(LocalDensity.current) { third.toDp() }, bottom = maxHeight * 0.6f, start = 20.dp, end = 20.dp),
            modifier = Modifier.fillMaxSize().fadingEdges(),
        ) {
            itemsIndexed(lines) { i, line ->
                val on by animateFloatAsState(if (!timed || i == current) 1f else if (i < current) 0.30f else 0.46f, tween(420), label = "inkLine")
                Column(
                    Modifier
                        .fillMaxWidth()
                        .graphicsLayer { alpha = on }
                        .combinedClickable(remember { MutableInteractionSource() }, null, enabled = !line.isGap, onLongClick = { onHold(line) }) { if (timed) onSeek(line.timeMs) }
                        .padding(vertical = 9.dp),
                ) {
                    Text(
                        text = if (line.isGap) "·" else line.text,
                        color = Ink.Paper,
                        style = TextStyle(fontFamily = serif, fontWeight = if (i == current) FontWeight.SemiBold else FontWeight.Light, fontSize = if (grand) 30.sp else 24.sp, lineHeight = if (grand) 45.sp else 36.sp),
                    )
                    notes?.noteFor(i, line)?.let {
                        Text(
                            it, color = Ink.Paper.copy(alpha = 0.66f),
                            style = TextStyle(fontFamily = serif, fontWeight = FontWeight.Light, fontSize = if (grand) 18.sp else 15.sp, lineHeight = if (grand) 27.sp else 23.sp),
                        )
                    }
                }
            }
        }
    }
}

// ---- Controls, all of them a line ----

@Composable
internal fun InkButton(
    name: String,
    description: String,
    size: Dp = 24.dp,
    touch: Dp = 46.dp,
    enabled: Boolean = true,
    filled: Boolean = false,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    val source = remember { MutableInteractionSource() }
    Box(
        modifier.size(touch).clip(CircleShape).alpha(if (enabled) 1f else 0.3f)
            .clickable(source, null, enabled = enabled, onClick = onClick)
            .semantics { contentDescription = description },
        contentAlignment = Alignment.Center,
    ) {
        Icon(if (filled) InkGlyphs.solidStar else InkGlyphs.named(name), null, Modifier.size(size), Ink.Paper)
    }
}

/** A film's quality, written among the icons as one more line. */
@Composable
private fun InkQuality(onClick: () -> Unit) {
    val quality by PlayerPlatform.host.musicVideoQuality.collectAsStateWithLifecycle()
    if (quality.heights.size < 2) return
    Box(
        Modifier.height(46.dp).widthIn(min = 46.dp).clickable(remember { MutableInteractionSource() }, null, onClick = onClick).padding(horizontal = 6.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            quality.selected()?.let(::videoQualityLabel) ?: "Auto",
            color = Ink.Paper, maxLines = 1, style = MaterialTheme.typography.bodyMedium.copy(fontSize = 13.sp, letterSpacing = 0.3.sp),
        )
    }
}

/** On is lit with a dot under it; off is the same line, dimmer. One colour can't say it any other way. */
@Composable
private fun InkSwitch(modifier: Modifier, name: String, description: String, on: Boolean, onClick: () -> Unit) {
    val shown by animateFloatAsState(if (on) 1f else 0f, tween(260), label = "inkSwitch")
    Box(
        modifier
            .height(48.dp)
            .clickable(remember { MutableInteractionSource() }, null, onClick = onClick)
            .drawBehind { if (shown > 0f) drawCircle(Ink.Paper, 1.8.dp.toPx() * shown, Offset(size.width / 2, size.height - 6.dp.toPx())) }
            .semantics { contentDescription = description },
        contentAlignment = Alignment.Center,
    ) { Icon(InkGlyphs.named(name), null, Modifier.size(23.dp), Ink.Paper.copy(alpha = 0.55f + 0.45f * shown)) }
}

/** Play in a ring that is also the song: the bright arc is what has been heard. */
@Composable
private fun InkPlayRing(isPlaying: Boolean, isLoading: Boolean, progress: () -> Float, onClick: () -> Unit) {
    val turn by rememberInfiniteTransition(label = "ring").animateFloat(
        0f, 360f, infiniteRepeatable(tween(1_500, easing = LinearEasing)), label = "ringTurn",
    )
    val morph by animateFloatAsState(if (isPlaying) 1f else 0f, tween(300, easing = FastOutSlowInEasing), label = "ringMorph")
    val label = stringResource(if (isPlaying) Res.string.pause else Res.string.play)
    Canvas(
        Modifier.size(78.dp).clip(CircleShape)
            .clickable(remember { MutableInteractionSource() }, null, onClick = onClick)
            .semantics { contentDescription = label },
    ) {
        val pen = 1.2.dp.toPx()
        val r = 35.dp.toPx()
        val box = Offset(center.x - r, center.y - r)
        drawCircle(Ink.Paper.copy(alpha = 0.26f), r, style = Stroke(pen))
        if (isLoading) drawArc(Ink.Paper, turn, 70f, false, box, Size(r * 2, r * 2), style = Stroke(pen * 1.3f, cap = StrokeCap.Round))
        else drawArc(Ink.Paper, -90f, 360f * progress(), false, box, Size(r * 2, r * 2), style = Stroke(pen * 1.3f, cap = StrokeCap.Round))
        // The triangle's back edge is the left bar; its two sides fold together into the right one.
        val u = 1.25.dp.toPx()
        val left = center.x - (6f - 1.4f * morph) * u
        val right = center.x + (9f - 4.4f * morph) * u
        val top = center.y - 8.4f * u
        val foot = center.y + 8.4f * u
        val line = Stroke(1.5.dp.toPx(), cap = StrokeCap.Round, join = androidx.compose.ui.graphics.StrokeJoin.Round)
        drawPath(Path().apply { moveTo(left, top); lineTo(left, foot) }, Ink.Paper, style = line)
        val hinge = left + (right - left) * morph
        drawPath(
            Path().apply { moveTo(hinge, top); lineTo(right, center.y); lineTo(hinge, foot) },
            Ink.Paper, style = line,
        )
    }
}

@Composable
private fun InkLine(
    value: () -> Float,
    onDrag: (Float) -> Unit,
    onRelease: () -> Unit,
    description: String,
    modifier: Modifier = Modifier,
    head: Boolean = false,
) {
    var held by remember { mutableStateOf(false) }
    val grip by animateFloatAsState(if (held) 1f else 0f, tween(180), label = "inkGrip")
    val drag by rememberUpdatedState(onDrag)
    val release by rememberUpdatedState(onRelease)
    Canvas(
        modifier
            .fillMaxWidth()
            .height(36.dp)
            .semantics { contentDescription = description; progressBarRangeInfo = ProgressBarRangeInfo(value().coerceIn(0f, 1f), 0f..1f) }
            .pointerInput(Unit) {
                awaitEachGesture {
                    val down = awaitFirstDown()
                    down.consume()
                    held = true
                    drag((down.position.x / size.width).coerceIn(0f, 1f))
                    while (true) {
                        val change = awaitPointerEvent().changes.firstOrNull { it.id == down.id } ?: break
                        if (!change.pressed) { change.consume(); break }
                        change.consume()
                        drag((change.position.x / size.width).coerceIn(0f, 1f))
                    }
                    held = false
                    release()
                }
            },
    ) {
        val y = size.height / 2
        val x = size.width * value().coerceIn(0f, 1f)
        val r = (if (head) 3.2f else 0f).dp.toPx() + 3.dp.toPx() * grip
        drawLine(Ink.Paper.copy(alpha = 0.26f), Offset((x + r).coerceAtMost(size.width), y), Offset(size.width, y), 1.dp.toPx(), StrokeCap.Round)
        if (x - r > 0f) drawLine(Ink.Paper, Offset(0f, y), Offset(x - r, y), 1.5.dp.toPx(), StrokeCap.Round)
        if (r > 0f) drawCircle(Ink.Paper, r, Offset(x, y), style = Stroke(1.3.dp.toPx()))
    }
}

private fun inkTime(ms: Long): String {
    val s = ms / 1_000
    return if (s >= 3_600) "%d:%02d:%02d".format(s / 3_600, s / 60 % 60, s % 60) else "%d:%02d".format(s / 60, s % 60)
}

/** Holding a finger on the cover turns OLED mode on; the drags that start there are left alone. */
internal fun Modifier.holdForInk(onHold: () -> Unit): Modifier = pointerInput(Unit) {
    awaitEachGesture {
        val down = awaitFirstDown(requireUnconsumed = false)
        val slop = viewConfiguration.touchSlop
        val left = withTimeoutOrNull(620L) {
            while (true) {
                val c = awaitPointerEvent().changes.firstOrNull { it.id == down.id } ?: break
                if (!c.pressed || (c.position - down.position).getDistance() > slop) break
            }
        }
        if (left == null) onHold()
    }
}
