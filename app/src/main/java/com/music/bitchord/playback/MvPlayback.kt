package com.music.bitchord.playback

import android.net.Uri
import androidx.media3.common.MediaItem
import com.music.bitchord.data.TrackLog
import com.music.bitchord.data.YtMusicRepository
import com.music.bitchord.data.innertube.Innertube
import com.music.bitchord.data.listentogether.ListenTogether
import com.music.bitchord.data.model.QueueTier
import com.music.bitchord.data.model.Song
import com.music.bitchord.data.settings.AppSettings
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.withTimeoutOrNull
import java.util.concurrent.ConcurrentHashMap

/**
 * The way round from [MusicOnlyPlayback]: once the listener has asked for a
 * video, the songs after it play as theirs, until they ask for the song again.
 *
 * It works the same way: [PlaybackService] converts the playing row and the
 * next one, and a row still owed its answer is held above the cache so that it
 * does not start as the song first. A song with no video is set aside, unless
 * it was picked by hand, and the next one is asked about; what was set aside is
 * put back after the playing row when the songs are asked for again.
 */
object MvPlayback {

    /** A search for a video is given up after this. */
    private const val ANSWER_TIMEOUT_MS = 20_000L

    /** A song is not kept waiting longer than this: it starts, and is changed for its video if one turns up. */
    private const val HOLD_LIMIT_MS = 6_000L

    /** Songs playing as themselves: no video, or none in time. */
    private val settled = MutableStateFlow<Set<String>>(emptySet())

    /** What each converted video was, to go back to. */
    private val songs = ConcurrentHashMap<String, Song>()

    /** Never in a party, where everyone hears the one cut. */
    fun isActive(): Boolean = AppSettings.mvMode.value && !ListenTogether.state.value.inParty

    /** Whether this playback URI is a song still owed its video. */
    fun holds(uri: Uri): Boolean {
        if (!isActive() || uri.scheme != "bitchord" || uri.authority != "watch") return false
        if (uri.getQueryParameter("m") == "1") return false
        val videoId = mediaIdIn(uri) ?: return false
        return videoId !in settled.value
    }

    fun wants(item: MediaItem): Boolean = isActive() && item.mediaId !in settled.value && !item.toSong().isVideo

    /** Known to have no video, as against one that could not be asked about. */
    private val without = ConcurrentHashMap.newKeySet<String>()
    fun noVideo(videoId: String) { without += videoId }

    /** A row to be passed by: what was queued by hand was meant, and is played. */
    fun passesBy(item: MediaItem): Boolean =
        isActive() && item.mediaId in without && item.queueTier != QueueTier.USER_QUEUE && !item.toSong().isVideo

    /** Next was pressed, and what it leads to is not the listener's own pick. */
    @Volatile var movingOn = false

    /** The row the queue came to by itself; one picked by hand is played whether it has a video or not. */
    @Volatile var followed: String? = null

    /** The rows passed by, in the order they were met, for when the songs are asked for again. */
    val aside = mutableListOf<MediaItem>()

    /** AutoPlay's own that were passed by: not to be suggested again, and not missed. */
    val declined = mutableListOf<Song>()

    /** Another queue: nothing of the old one is waiting. */
    fun forgetAside() {
        aside.clear()
        declined.clear()
    }

    fun settle(videoId: String) = settled.update { it + videoId }

    /** A later play asks again, as a failed lookup may only have been the network. */
    fun forgetExcept(videoIds: Set<String>) = settled.update { it intersect videoIds }

    fun reset() {
        without.clear()
        settled.value = emptySet()
    }

    /** [video] stands where [song] was. */
    fun converted(video: Song, song: Song) {
        songs[video.videoId] = song
        // The button goes back to this very song, without looking for it.
        YtMusicRepository.rememberAudioVersion(video.videoId, song)
    }

    /** Back from [videoId] to [song], which AutoPlay goes on from. */
    fun leaveFor(videoId: String, song: Song) {
        songs[videoId] = song
    }

    fun songOf(videoId: String): Song? = songs[videoId]

    /**
     * Signed in, YouTube's own pairing is the whole answer, as on the playing
     * page's button: nobody is looking when this is asked, so a guess is not
     * worth it. Signed out it pairs nothing, and the search stands in.
     */
    suspend fun videoOf(song: Song): Song? = withTimeoutOrNull(ANSWER_TIMEOUT_MS) {
        runCatching {
            if (Innertube.cookie != null) YtMusicRepository.pairedVideo(song) else YtMusicRepository.resolveVideo(song)
        }.onFailure { TrackLog.w("BitChord", "mv mode: ${it.message}", about = song.videoId) }.getOrNull()
    }?.takeIf { it.videoId != song.videoId && suits(song, it) }

    /** What a search came up with has to be the artist's own; a fan's lyric sheet is no video to be shown unasked. */
    fun suits(song: Song, video: Song): Boolean {
        if (Innertube.cookie != null) return true
        fun plain(text: String) = text.lowercase().filter(Char::isLetterOrDigit)
        val by = plain(video.artist)
        return song.artist.split(',', '&', '、').map(::plain).any { it.isNotEmpty() && (it in by || (by.isNotEmpty() && by in it)) }
    }

    suspend fun awaitAnswer(videoId: String) {
        withTimeoutOrNull(HOLD_LIMIT_MS) {
            combine(AppSettings.mvMode, ListenTogether.state, settled) { on, party, settledNow ->
                !on || party.inParty || videoId in settledNow
            }.first { it }
        }
    }
}

/** This video, standing in [song]'s place in the queue. */
fun Song.asMvOf(song: Song): Song = copy(
    isVideo = true,
    isVideoOrigin = true,
    thumbnailUrl = thumbnailUrl ?: song.thumbnailUrl,
    artistId = artistId ?: song.artistId,
    artists = artists.ifEmpty { song.artists },
    isExplicit = isExplicit ?: song.isExplicit,
    setVideoId = song.setVideoId ?: setVideoId,
    queueTier = song.queueTier,
    queueEntryId = song.queueEntryId,
    radioName = song.radioName,
    playbackSource = song.playbackSource,
    playbackSourceType = song.playbackSourceType,
    playbackSourceId = song.playbackSourceId,
)
