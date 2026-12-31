package com.music.bitchord.playback

import com.music.bitchord.data.model.Song
import org.junit.Assert.assertEquals
import org.junit.Test

class ApartTest {
    private fun song(id: String, video: Boolean) = Song(videoId = id, title = "t$id", artist = "a$id", thumbnailUrl = null, isVideo = video)

    /** With the pictures on a station is of videos, and does not go back to what was passed by. */
    @Test
    fun aStationOfVideosLeavesOutTheSongsPassedBy() {
        val mix = (1..6).map { song("$it", video = it != 2) }
        val got = QueueBuilder.extend(listOf(song("3", true)), mix, limit = 10, preferVideos = true)
        assertEquals(listOf("1", "4", "5", "6"), got.map { it.videoId })
    }
}
