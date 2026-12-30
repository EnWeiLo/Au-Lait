package com.music.bitchord.ui.player

import com.music.bitchord.data.lyrics.LyricLine
import com.music.bitchord.data.model.VersionTimeMap

/** Longer apart than this, with nothing to say how they line up, a song's times mean nothing in its video. */
const val LOOSE_MS = 3_000L

/** A song's words in its music video. */
object MvLyrics {
    /** These lines, a song's, at the times its video sings them; what the video leaves out is left out. [map] runs from song to video. */
    fun List<LyricLine>.inVideo(map: VersionTimeMap): List<LyricLine> = mapNotNull { line ->
        // One that starts a breath before the cut still belongs to what follows it.
        val at = line.timeMs + 400
        map.segments.firstOrNull { at >= it.fromStartMs && at < it.fromStartMs + it.durationMs }?.let { line.later(it.toStartMs - it.fromStartMs) }
    }.sortedBy { it.timeMs }

    /** These words with nothing said of when: for a video too far from the song to go by its times. Read by hand, not followed. */
    fun List<LyricLine>.unTimed(): List<LyricLine> = filter { !it.isGap }.map { line ->
        LyricLine(timeMs = 0L, text = line.text, alignment = line.alignment, background = line.background?.let { LyricLine(timeMs = 0L, text = it.text) })
    }

    private fun LyricLine.later(by: Long): LyricLine = copy(
        timeMs = timeMs + by,
        words = words.map { w ->
            w.copy(startMs = w.startMs + by, endMs = w.endMs + by, syllables = w.syllables.map { it.copy(startMs = it.startMs + by, endMs = it.endMs + by) })
        },
        sungUntilMs = sungUntilMs?.plus(by),
        background = background?.later(by),
        timingSource = timingSource?.later(by),
    )
}
