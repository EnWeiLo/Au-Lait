package com.music.bitchord.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import com.music.bitchord.data.model.CARD_ART_PX
import com.music.bitchord.data.model.HomeShelf
import com.music.bitchord.data.model.ShelfItem
import com.music.bitchord.data.model.Song
import com.music.bitchord.data.model.artworkAt
import com.music.bitchord.sharedui.resources.*
import com.music.bitchord.ui.components.PAGE_GUTTER
import com.music.bitchord.ui.components.ShelfRow
import com.music.bitchord.ui.components.contextClick
import com.music.bitchord.ui.components.longPressMenuClickable
import com.music.bitchord.ui.components.trackColumnWidth
import com.music.bitchord.ui.player.inkSerif
import com.music.bitchord.ui.theme.Ink
import java.time.LocalDate
import java.time.format.TextStyle as DateTextStyle
import java.util.Locale
import org.jetbrains.compose.resources.stringResource

/**
 * The pages of the magazine: what the lists of the app are set in. One serif
 * for names, hairlines for edges, and no picture bigger than it needs to be.
 */

/** Sleeves keep the corners of a printed square, only just taken off. */
val INK_COVER = RoundedCornerShape(3.dp)

@Composable
fun inkTitle(size: TextUnit = 18.sp): TextStyle = TextStyle(
    fontFamily = inkSerif(),
    fontWeight = FontWeight.Light,
    fontSize = size,
    lineHeight = size * 1.4f,
    color = Ink.Paper,
)

/** A hairline along the top edge, from gutter to gutter. */
fun Modifier.inkRule(inset: Dp = 0.dp): Modifier = drawBehind {
    val y = 0.4.dp.toPx()
    drawLine(Ink.Line, Offset(inset.toPx(), y), Offset(size.width - inset.toPx(), y), 0.8.dp.toPx())
}

/** The head of a section: a rule, its name, and the way to the rest of it. */
@Composable
fun InkSection(title: String, onShowAll: (() -> Unit)? = null, gutter: Dp = PAGE_GUTTER) {
    Row(
        Modifier
            .fillMaxWidth()
            .then(if (onShowAll != null) Modifier.clickable(onClick = onShowAll) else Modifier)
            .padding(horizontal = gutter)
            .inkRule()
            .padding(top = 16.dp, bottom = 14.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(title, Modifier.weight(1f), style = inkTitle(20.sp), maxLines = 2, overflow = TextOverflow.Ellipsis)
        if (onShowAll != null) {
            Text(
                stringResource(Res.string.show_all),
                Modifier.padding(start = 16.dp),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

/** One of a row of words to choose from: the chosen one is lit and ruled off. */
@Composable
fun InkWord(text: String, selected: Boolean, onClick: () -> Unit, modifier: Modifier = Modifier) {
    Text(
        text,
        modifier
            .clickable(remember { MutableInteractionSource() }, null, onClick = onClick)
            .heightIn(min = 40.dp)
            .padding(vertical = 8.dp)
            .drawBehind {
                if (selected) drawLine(Ink.Paper, Offset(0f, size.height), Offset(size.width, size.height), 1.dp.toPx())
            }
            .padding(bottom = 5.dp),
        style = MaterialTheme.typography.bodyLarge.copy(fontSize = 15.sp, lineHeight = 22.sp),
        color = if (selected) Ink.Paper else MaterialTheme.colorScheme.onSurfaceVariant,
        maxLines = 1,
    )
}

/** Today, as the top of a page would have it. */
@Composable
internal fun InkDate(modifier: Modifier = Modifier) {
    val today = remember { LocalDate.now() }
    val day = remember(today) { today.dayOfWeek.getDisplayName(DateTextStyle.FULL, Locale.getDefault()) }
    Text(
        "${today.monthValue} 月 ${today.dayOfMonth} 日　$day",
        modifier,
        style = MaterialTheme.typography.bodyMedium,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        maxLines = 1,
    )
}

/** The song to go on with: its name as the headline, its sleeve no bigger than a stamp. */
@Composable
internal fun InkLead(item: ShelfItem, onClick: () -> Unit, onLongPress: (() -> Unit)?) {
    Row(
        Modifier
            .fillMaxWidth()
            .longPressMenuClickable(onClick = onClick, onLongClick = onLongPress)
            .contextClick(onLongPress)
            .padding(start = PAGE_GUTTER, end = PAGE_GUTTER, top = 14.dp, bottom = 34.dp),
        verticalAlignment = Alignment.Bottom,
    ) {
        Column(Modifier.weight(1f)) {
            Text("接著聽", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.height(6.dp))
            Text(item.title, style = inkTitle(if (item.title.length > 14) 28.sp else 36.sp), maxLines = 3, overflow = TextOverflow.Ellipsis)
            Spacer(Modifier.height(6.dp))
            Text(
                localizeCardSubtitle(item.subtitle),
                style = MaterialTheme.typography.bodyLarge,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        Spacer(Modifier.width(20.dp))
        InkSleeve(item.thumbnailUrl, 92.dp)
    }
}

@Composable
internal fun InkSleeve(url: String?, size: Dp, modifier: Modifier = Modifier) {
    AsyncImage(
        model = url.artworkAt(CARD_ART_PX),
        contentDescription = null,
        contentScale = ContentScale.Crop,
        modifier = modifier.size(size).clip(INK_COVER).background(MaterialTheme.colorScheme.surfaceVariant),
    )
}

/** What a line of an [InkList] says and does. */
internal class InkLine(val title: String, val note: String, val lit: Boolean, val onClick: () -> Unit, val onLongPress: (() -> Unit)?)

private const val LINES_PER_COLUMN = 5

/** Songs as a list of contents: names alone, five to a column, the next column to the side. */
@Composable
internal fun InkList(title: String, lines: List<InkLine>) {
    Column(Modifier.padding(bottom = 34.dp)) {
        InkSection(title)
        BoxWithConstraints {
            val columnWidth = trackColumnWidth(maxWidth)
            ShelfRow(contentPadding = PaddingValues(horizontal = PAGE_GUTTER), horizontalArrangement = Arrangement.spacedBy(28.dp)) {
                items(lines.chunked(LINES_PER_COLUMN)) { column ->
                    Column(Modifier.width(columnWidth)) {
                        column.forEachIndexed { i, line ->
                            Column(
                                Modifier
                                    .fillMaxWidth()
                                    .longPressMenuClickable(onClick = line.onClick, onLongClick = line.onLongPress)
                                    .contextClick(line.onLongPress)
                                    .then(if (i > 0) Modifier.inkRule() else Modifier)
                                    .padding(vertical = 10.dp),
                            ) {
                                Text(
                                    line.title,
                                    style = inkTitle(17.sp).let { if (line.lit) it.copy(fontWeight = FontWeight.SemiBold) else it },
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                if (line.note.isNotBlank()) {
                                    Text(
                                        line.note,
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

/** The song Home opens on: the last one played that is not playing now. */
internal fun List<HomeShelf>.inkLead(current: Song?, recents: String): Pair<HomeShelf, ShelfItem>? {
    val shelf = firstOrNull { it.title.equals(recents, ignoreCase = true) } ?: return null
    val item = shelf.items.firstOrNull { it.videoId != null && it.videoId != current?.videoId && it.title != current?.title }
    return item?.let { shelf to it }
}

/** A line of a collection: a small sleeve, its name, what it is. */
@Composable
internal fun InkShelfRow(
    title: String,
    note: String,
    onClick: () -> Unit,
    onLongPress: (() -> Unit)? = null,
    rule: Boolean = true,
    leading: @Composable () -> Unit,
) {
    Row(
        Modifier
            .fillMaxWidth()
            .longPressMenuClickable(onClick = onClick, onLongClick = onLongPress)
            .contextClick(onLongPress)
            .padding(horizontal = PAGE_GUTTER)
            .then(if (rule) Modifier.inkRule() else Modifier)
            .padding(vertical = 11.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(46.dp), contentAlignment = Alignment.Center) { leading() }
        Spacer(Modifier.width(16.dp))
        Column(Modifier.weight(1f)) {
            Text(title, style = inkTitle(17.sp), maxLines = 1, overflow = TextOverflow.Ellipsis)
            if (note.isNotBlank()) {
                Text(
                    note,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}
