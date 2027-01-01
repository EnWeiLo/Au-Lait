package com.music.bitchord.ui.screens

import com.music.bitchord.data.model.HomeShelf
import com.music.bitchord.data.model.ShelfItem
import kotlin.test.Test
import kotlin.test.assertEquals

class LikedRowTest {
    private fun item(id: String) = ShelfItem(title = id, subtitle = "", thumbnailUrl = null, videoId = null, browseId = id)

    @Test
    fun likedMusicIsNotListedTwice() {
        val shelves = listOf(HomeShelf("Playlists", listOf(item("VLLM"), item("VLPL1"))), HomeShelf("Albums", listOf(item("MPRE1"))))
        assertEquals(listOf(listOf("VLPL1"), listOf("MPRE1")), shelves.withoutLiked().map { s -> s.items.map { it.browseId } })
        assertEquals(emptyList(), listOf(HomeShelf("Playlists", listOf(item("VLLM")))).withoutLiked())
    }
}
