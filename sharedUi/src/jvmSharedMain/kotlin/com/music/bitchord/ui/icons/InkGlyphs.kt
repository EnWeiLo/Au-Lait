package com.music.bitchord.ui.icons

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.VectorGroup
import androidx.compose.ui.graphics.vector.VectorPath
import androidx.compose.ui.graphics.vector.addPathNodes
import androidx.compose.ui.unit.dp
import com.music.bitchord.ui.theme.Ink
import java.util.IdentityHashMap
import androidx.compose.material3.Icon as MaterialIcon
import androidx.compose.material3.LocalContentColor

/**
 * Material's Icon, with one difference: in OLED mode every glyph in the app is
 * redrawn as a single thin line. The call sites don't know.
 */
@Composable
fun Icon(
    imageVector: ImageVector,
    contentDescription: String?,
    modifier: Modifier = Modifier,
    tint: Color = LocalContentColor.current,
) = MaterialIcon(if (Ink.oled) InkGlyphs.of(imageVector) else imageVector, contentDescription, modifier, tint)

@Composable
fun Icon(
    painter: Painter,
    contentDescription: String?,
    modifier: Modifier = Modifier,
    tint: Color = LocalContentColor.current,
) = MaterialIcon(painter, contentDescription, modifier, tint)

@Composable
fun Icon(
    bitmap: ImageBitmap,
    contentDescription: String?,
    modifier: Modifier = Modifier,
    tint: Color = LocalContentColor.current,
) = MaterialIcon(bitmap, contentDescription, modifier, tint)

object InkGlyphs {
    /** Of a 24-unit box, the same for every glyph. */
    const val WEIGHT = 1.2f
    private val made = IdentityHashMap<ImageVector, ImageVector>()
    private val drawn = HashMap<String, ImageVector>()

    fun of(vector: ImageVector): ImageVector = if (vector.name.startsWith("ink_")) vector else synchronized(made) {
        made.getOrPut(vector) {
            LINES[vector.name.substringAfterLast('.')]?.let { named(vector.name.substringAfterLast('.')) } ?: thin(vector)
        }
    }

    /** One of [LINES], by name. */
    fun named(name: String): ImageVector = synchronized(drawn) {
        drawn.getOrPut(name) {
            builder("ink_$name", 24f, 24f).apply {
                addPath(
                    pathData = addPathNodes(LINES.getValue(name)),
                    stroke = SolidColor(Color.Black),
                    strokeLineWidth = WEIGHT,
                    strokeLineCap = StrokeCap.Round,
                    strokeLineJoin = StrokeJoin.Round,
                )
            }.build()
        }
    }

    private fun builder(name: String, w: Float, h: Float, mirror: Boolean = false) =
        ImageVector.Builder(name, 24.dp, 24.dp, w, h, autoMirror = mirror)

    private fun thin(v: ImageVector): ImageVector {
        val kept = v.name.endsWith("filled") || v.name.contains("StarFill") || v.name.contains("HeartFill")
        if (kept) return v
        return ImageVector.Builder(v.name + ".ink", v.defaultWidth, v.defaultHeight, v.viewportWidth, v.viewportHeight, autoMirror = v.autoMirror)
            .apply { copy(this, v.root, WEIGHT * v.viewportWidth / 24f, v.name.endsWith(".bold")) }.build()
    }

    private fun copy(out: ImageVector.Builder, group: VectorGroup, weight: Float, traced: Boolean) {
        for (node in group) when (node) {
            is VectorGroup -> {
                out.addGroup(
                    node.name, node.rotation, node.pivotX, node.pivotY, node.scaleX, node.scaleY,
                    node.translationX, node.translationY, node.clipPathData,
                )
                copy(out, node, weight, traced)
                out.clearGroup()
            }
            is VectorPath -> {
                // A symbol already drawn as outlined lines, thickened by a trace: lose the trace.
                val symbol = traced && node.fill != null
                out.addPath(
                    node.pathData, node.pathFillType, node.name,
                    fill = if (symbol) node.fill else null,
                    stroke = if (symbol) null else node.stroke ?: node.fill,
                    strokeLineWidth = if (symbol) 0f else weight,
                    strokeLineCap = StrokeCap.Round,
                    strokeLineJoin = StrokeJoin.Round,
                )
            }
        }
    }

    /** Saved: the one glyph that is ever filled. */
    val solidStar: ImageVector by lazy {
        builder("ink_star_solid", 24f, 24f).apply {
            addPath(addPathNodes(STAR), fill = SolidColor(Color.Black), stroke = SolidColor(Color.Black), strokeLineWidth = WEIGHT, strokeLineJoin = StrokeJoin.Round)
        }.build()
    }

    private fun dot(x: Float, y: Float, r: Float) = "M${x - r} $y a$r $r 0 1 0 ${2 * r} 0 a$r $r 0 1 0 ${-2 * r} 0 "

    private val EXPLORE = dot(12f, 12f, 7.6f) + "M15.2 8.8 L13.2 13.2 L8.8 15.2 L10.8 10.8 Z"
    private val SPEAKER = "M4.5 9.7 V14.3 H7.3 L11.3 17.8 V6.2 L7.3 9.7 Z "
    private const val STAR = "M12 4.4 L14.3 9.3 L19.6 10 L15.7 13.6 L16.7 18.9 L12 16.3 L7.3 18.9 L8.3 13.6 L4.4 10 L9.7 9.3 Z"

    private val LINES: Map<String, String> = mapOf(
        "PlayArrow" to "M8 5.2 L18.6 12 L8 18.8 Z",
        "Pause" to "M8.6 5.4 V18.6 M15.4 5.4 V18.6",
        // The page with nothing round it: its corners, and a small lock inside.
        "ink_full" to "M4.6 8.4 V4.6 H8.4 M15.6 4.6 H19.4 V8.4 M19.4 15.6 V19.4 H15.6 M8.4 19.4 H4.6 V15.6 M9 11.4 H15 V15.4 H9 Z M10.2 11.4 V10.2 A1.8 1.8 0 0 1 13.8 10.2 V11.4",
        "ink_swap" to "M4.5 6.5 H15 M4.5 11.5 H11 M4.5 16.5 H9 M12.6 15.4 H19.6 L17.2 13 M19.6 18.6 H12.6 L15 21",
        "ink_video" to "M4.6 6.6 H19.4 V17.4 H4.6 Z M10.4 9.4 L14.8 12 L10.4 14.6 Z",
        "ink_card" to "M6.4 4.6 H17.6 V19.4 H6.4 Z M9 8.4 H15 M9 11.2 H13",
        "ink_moon" to "M19.2 14.4 A7.8 7.8 0 1 1 9.8 4.6 A6.4 6.4 0 0 0 19.2 14.4 Z",
        "SkipNext" to "M5.8 6.2 L15 12 L5.8 17.8 Z M18.2 6.2 V17.8",
        "SkipPrevious" to "M18.2 6.2 L9 12 L18.2 17.8 Z M5.8 6.2 V17.8",
        "Close" to "M6.6 6.6 L17.4 17.4 M17.4 6.6 L6.6 17.4",
        "Check" to "M5.4 12.4 L10 17 L18.6 7.4",
        "Add" to "M12 5.4 V18.6 M5.4 12 H18.6",
        "MoreHoriz" to dot(6f, 12f, .9f) + dot(12f, 12f, .9f) + dot(18f, 12f, .9f),
        "MoreVert" to dot(12f, 6f, .9f) + dot(12f, 12f, .9f) + dot(12f, 18f, .9f),
        "Search" to dot(10.6f, 10.6f, 5.9f) + "M15 15 L19.4 19.4",
        "Person" to dot(12f, 8.2f, 3.5f) + "M4.8 19.4 C5 15.6 8 14.4 12 14.4 C16 14.4 19 15.6 19.2 19.4",
        "Download" to "M12 4.8 V15.4 M7.6 11 L12 15.4 L16.4 11 M5.6 19 H18.4",
        "DownloadDone" to "M5.4 11 L10 15.4 L18.6 6 M5.6 19 H18.4",
        "VolumeUp" to SPEAKER + "M14.4 9.2 Q16.4 12 14.4 14.8 M17 6.9 Q20.6 12 17 17.1",
        "VolumeDown" to SPEAKER + "M14.4 9.2 Q16.4 12 14.4 14.8",
        "VolumeMute" to SPEAKER,
        "VolumeOff" to SPEAKER + "M14.8 9.6 L19.6 14.4 M19.6 9.6 L14.8 14.4",
        "KeyboardArrowRight" to "M9.8 6.6 L15.2 12 L9.8 17.4",
        "KeyboardArrowDown" to "M6.6 9.8 L12 15.2 L17.4 9.8",
        "StarBorder" to STAR,
        "DragHandle" to "M6 10 H18 M6 14 H18",
        "Delete" to "M5.4 7.4 H18.6 M9.4 7.4 V5 H14.6 V7.4 M7 7.4 L7.8 19 H16.2 L17 7.4",
        "Folder" to "M4.4 6.6 H9.8 L11.6 8.8 H19.6 V18 H4.4 Z",
        "MusicNote" to "M9.8 17 V6.6 L18 5 V15.4 " + dot(7.5f, 17f, 2.3f) + dot(15.7f, 15.4f, 2.3f),
        "GraphicEq" to "M5 10.4 V13.6 M8.5 7.4 V16.6 M12 4.6 V19.4 M15.5 7.4 V16.6 M19 10.4 V13.6",
        "IosShare" to "M12 14.4 V4.4 M8.4 8 L12 4.4 L15.6 8 M8.2 11 H6 V19.4 H18 V11 H15.8",
        "PlaylistAdd" to "M4.6 7 H16 M4.6 11.4 H13 M4.6 15.8 H10 M17 12.4 V19.4 M13.5 15.9 H20.5",
        "PlaylistPlay" to "M4.6 7 H16 M4.6 11.4 H13 M4.6 15.8 H10 M14.6 12.6 L20 16 L14.6 19.4 Z",
        "Undo" to "M8.4 6 L4.8 9.6 L8.4 13.2 M4.8 9.6 H15 A4.4 4.4 0 0 1 15 18.4 H9",
        "bc_play" to "M8 5.2 L18.6 12 L8 18.8 Z",
        "bc_queue" to "M5 7 H19 M5 12 H19 M5 17 H13",
        "bc_lyrics_quote" to "M4.6 5 H19.4 V16.4 H10.4 L6.8 19.6 V16.4 H4.6 Z M9 9 V11.6 M13 9 V11.6",
        "bc_shuffle" to "M4.6 7.4 H7.4 C12 7.4 12 16.6 16.6 16.6 H19.2 M4.6 16.6 H7.4 C12 16.6 12 7.4 16.6 7.4 H19.2 M17 5.2 L19.4 7.4 L17 9.6 M17 14.4 L19.4 16.6 L17 18.8",
        "bc_repeat" to "M7 7 H16 A3 3 0 0 1 19 10 V12 M17 17 H8 A3 3 0 0 1 5 14 V12 M9.2 4.8 L7 7 L9.2 9.2 M14.8 14.8 L17 17 L14.8 19.2",
        "bc_repeat_one" to "M7 7 H16 A3 3 0 0 1 19 10 V12 M17 17 H8 A3 3 0 0 1 5 14 V12 M9.2 4.8 L7 7 L9.2 9.2 M14.8 14.8 L17 17 L14.8 19.2 M11.2 11 L12.2 10.2 V13.8",
        "bc_home" to "M4.4 11.2 L12 4.8 L19.6 11.2 M6.4 9.6 V19.2 H17.6 V9.6",
        "bc_tab_explore" to EXPLORE,
        "bc_tab_library" to "M5.6 5 V19 M9.6 5 V19 M13.6 5.6 L18.6 18.6",
        "bc_tab_search" to dot(10.6f, 10.6f, 5.9f) + "M15 15 L19.4 19.4",
        "bc_tab_radio" to dot(12f, 12f, 1.6f) + "M8.4 8.4 A5.1 5.1 0 0 0 8.4 15.6 M15.6 8.4 A5.1 5.1 0 0 1 15.6 15.6 M5.6 5.6 A9 9 0 0 0 5.6 18.4 M18.4 5.6 A9 9 0 0 1 18.4 18.4",
        "output" to "M8 17.6 A7.6 7.6 0 1 1 16 17.6 M9.6 14 A4 4 0 1 1 14.4 14 M12 13.4 L8.8 19.4 H15.2 Z",
    )
}
