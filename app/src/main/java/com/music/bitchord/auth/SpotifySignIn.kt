package com.music.bitchord.auth

import com.music.bitchord.data.canvas.SpotifyToken
import com.music.bitchord.data.settings.AppSettings
import com.music.bitchord.ui.player.CanvasAsks
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.combine

/** Spotify's sign-in, which can be asked for from anywhere; the activity shows it over everything. */
object SpotifySignIn {
    val open = MutableStateFlow(false)

    fun start() {
        // What is left of a session that ran out would be handed straight back.
        if (SpotifyToken.expired.value) clearSpotifyWebSession()
        open.value = true
    }

    /** What a lyric card may offer to do about Spotify, if anything. */
    val asks: Flow<CanvasAsks?> = combine(AppSettings.spotifySpdcToken, SpotifyToken.expired, AppSettings.spotifyHint, AppSettings.disableSpotifyCanvas) { cookie, expired, hint, disabled ->
        spotifyAsks(cookie.isNotBlank(), expired, hint && !disabled)
    }
}

internal fun spotifyAsks(signedIn: Boolean, expired: Boolean, wanted: Boolean): CanvasAsks? = when {
    !wanted -> null
    !signedIn -> CanvasAsks.SIGN_IN
    expired -> CanvasAsks.SIGN_IN_AGAIN
    else -> null
}
