package com.music.bitchord.ui.theme

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Color

/**
 * OLED mode: the whole app in one warm ink on unlit black.
 *
 * Everything that used to say Color.White asks [White] instead. The answer is a
 * snapshot read, so flipping [oled] redraws whatever is on screen, in every
 * window, without the mode being passed down through the tree.
 */
object Ink {
    var oled by mutableStateOf(false)

    /** The playing page as the inside of its record's sleeve, whatever the rest of the app wears. */
    var sleeve by mutableStateOf(false)

    /** The playing page turned down once it has been left alone. A sleep timer dims it all the same. */
    var dims by mutableStateOf(true)

    /** Set by the app: goes on to the next look of the playing page and remembers it. */
    var toggle: () -> Unit = {}

    /** Paper by lamplight. Softer than white on black, and less of it smears. */
    val Paper = Color(0xFFF1E6D2)

    val White: Color get() = if (oled) Paper else Color.White

    /** The only edge anything gets here: there are no fills, blurs or shadows. */
    val Line: Color get() = Paper.copy(alpha = 0.20f)

    /** [color] as it is, or unlit. */
    fun fill(color: Color): Color = if (oled) Color.Black else color
}
