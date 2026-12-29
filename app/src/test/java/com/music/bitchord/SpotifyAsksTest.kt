package com.music.bitchord

import com.music.bitchord.auth.spotifyAsks
import com.music.bitchord.ui.player.CanvasAsks
import org.junit.Assert.assertEquals
import org.junit.Test

class SpotifyAsksTest {
    @Test fun `asks only for what would help, and not after a no`() {
        assertEquals(CanvasAsks.SIGN_IN, spotifyAsks(signedIn = false, expired = false, wanted = true))
        assertEquals(CanvasAsks.SIGN_IN_AGAIN, spotifyAsks(signedIn = true, expired = true, wanted = true))
        assertEquals(null, spotifyAsks(signedIn = true, expired = false, wanted = true))
        assertEquals(null, spotifyAsks(signedIn = false, expired = false, wanted = false))
        assertEquals(null, spotifyAsks(signedIn = true, expired = true, wanted = false))
    }
}
