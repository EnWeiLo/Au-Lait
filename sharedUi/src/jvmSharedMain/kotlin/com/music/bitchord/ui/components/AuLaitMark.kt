package com.music.bitchord.ui.components

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import com.music.bitchord.sharedui.resources.Res
import com.music.bitchord.sharedui.resources.ic_mark_milk
import com.music.bitchord.sharedui.resources.ic_mark_ring
import org.jetbrains.compose.resources.painterResource

/** The app's mark: a play button poured full of au lait. The glass follows the page, the drink keeps its colour. */
@Composable
fun AuLaitMark(modifier: Modifier = Modifier, glass: Color = MaterialTheme.colorScheme.onBackground) {
    Box(modifier) {
        Image(painterResource(Res.drawable.ic_mark_ring), null, Modifier.fillMaxSize(), colorFilter = ColorFilter.tint(glass))
        Image(painterResource(Res.drawable.ic_mark_milk), null, Modifier.fillMaxSize())
    }
}
