package com.music.bitchord.ui.player

import com.music.bitchord.data.model.Song
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.music.bitchord.data.LocaleTags
import com.music.bitchord.data.lyrics.LyricLine
import java.util.Locale

/** A foreign song's lines in the reader's own language, for the small type under them. */
object InkNotes {
    /** Written by the app's settings. */
    var enabled by mutableStateOf(true)

    /**
     * Whether a reader of [target] would want these lines translated. Only
     * Chinese is told apart here, by its script; for the rest the translator
     * says so itself when a song is already in the reader's language.
     */
    internal fun foreign(lines: List<LyricLine>, target: String): Boolean {
        val text = lines.joinToString("") { it.text }.filter(Char::isLetter)
        if (text.length < 8) return false
        if (!target.startsWith("zh")) return true
        val han = text.count { it in '\u3400'..'\u9fff' }
        val other = text.count { it in '\u3040'..'\u30ff' || it in '\uac00'..'\ud7a3' }
        // Counted in words, not letters: one English word is as long as a line of Chinese.
        val words = lines.sumOf { WORD.findAll(it.text).count() }
        // Kana or hangul in any number is Japanese or Korean, however much of it is kanji.
        return other > (han + other) * 0.08f && other > 6 || han < words * 1.2f
    }

    private val WORD = Regex("[\\p{L}&&[^\\u3040-\\u30ff\\u3400-\\u9fff\\uac00-\\ud7a3]]+")
}

/** Line for line with [lines], or null while there is nothing to show. Says nothing when it can't: the song goes on. */
@Composable
internal fun rememberInkNotes(song: Song, durationMs: Long, lines: List<LyricLine>?): List<LyricLine>? {
    val trackId = song.videoId
    val length = durationMs.coerceAtLeast(0L)
    val app = appLanguageTag()
    val chosen by PlayerSettings.translationLanguage.collectAsStateWithLifecycle()
    val target = remember(app, chosen) {
        chosen.ifBlank { if (LocaleTags.isChineseTag(app)) LocaleTags.translationWireTarget(app) else Locale.forLanguageTag(app).language.ifBlank { "en" } }
    }
    var notes by remember(trackId, lines, target) { mutableStateOf<List<LyricLine>?>(null) }
    val on = InkNotes.enabled
    LaunchedEffect(trackId, lines, target, on, length > 0L) {
        if (!on || lines == null || !InkNotes.foreign(lines, target)) return@LaunchedEffect
        // Chinese has people writing it down, and nothing a machine makes of one line at a time is
        // worth putting beside a song: where nobody has, there is none.
        if (LocaleTags.isChineseTag(target)) {
            notes = PlayerPlatform.host.writtenTranslation(song, length, lines)?.takeIf { it.size == lines.size }
            return@LaunchedEffect
        }
        val result = PlayerPlatform.host.translateLyrics(trackId, lines, target)
        if (result is LyricsTranslationResult.Translated && result.lines.size == lines.size) notes = result.lines
    }
    return notes.takeIf { on }
}

/** What to set under line [index]: nothing where the two say the same. */
internal fun List<LyricLine>.noteFor(index: Int, line: LyricLine): String? =
    getOrNull(index)?.text?.trim()?.takeIf { it.isNotEmpty() && !it.equals(line.text.trim(), ignoreCase = true) }
