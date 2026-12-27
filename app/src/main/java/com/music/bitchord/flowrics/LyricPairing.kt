package com.music.bitchord.flowrics

import com.music.bitchord.data.lyrics.LyricLine as PlayerLine

/**
 * Puts a translation found on one service under lines that came from another.
 *
 * The two rarely agree on where a line starts or ends — one breaks a sentence
 * in two where the other runs it on, and their clocks can differ by a second or
 * more — so neither line numbers nor times can be trusted. The words can: the
 * whole song is matched against the whole song, character by character, and each
 * line takes the translation of whatever it turned out to be singing.
 */
object LyricPairing {
    /** A line as the other service has it, with its translation. */
    data class Told(val text: String, val meaning: String)

    /** One entry per line of [lines], blank where there is nothing; null when the two are not the same song. */
    fun pair(lines: List<PlayerLine>, told: List<Told>): List<String>? {
        val (mine, mineLine) = spell(lines.map { it.text })
        val (theirs, theirLine) = spell(told.map { it.text })
        if (mine.isEmpty() || theirs.isEmpty() || mine.length > MOST || theirs.length > MOST) return null

        // How many characters each of our lines shares with each of theirs.
        val shared = HashMap<Long, Int>()
        for ((i, j) in common(mine, theirs)) {
            val key = mineLine[i].toLong() shl 32 or theirLine[j].toLong()
            shared[key] = (shared[key] ?: 0) + 1
        }
        val mineSize = IntArray(lines.size).also { for (l in mineLine) it[l]++ }
        val theirSize = IntArray(told.size).also { for (l in theirLine) it[l]++ }
        val out = Array(lines.size) { ArrayList<Int>() }
        for ((key, count) in shared) {
            val a = (key shr 32).toInt()
            val b = key.toInt()
            // Most of the shorter of the two has to be there; stray letters in common are not a match.
            if (count >= 2 && count >= minOf(mineSize[a], theirSize[b]) * 0.6f || count == mineSize[a] && count == theirSize[b]) out[a].add(b)
        }
        val sung = lines.indices.filter { mineSize[it] > 0 }
        val matched = sung.count { out[it].isNotEmpty() }
        if (matched < sung.size * 0.5f) return null
        val notes = lines.indices.map { i ->
            out[i].sorted().map { told[it].meaning.trim() }.filter { it.isNotEmpty() }.distinct().joinToString("　")
        }
        return notes.takeIf { n -> n.count { it.isNotEmpty() } >= sung.size * 0.4f }
    }

    /** Letters only, run together, and which line each one is from. */
    private fun spell(texts: List<String>): Pair<String, IntArray> {
        val all = StringBuilder()
        val line = ArrayList<Int>()
        texts.forEachIndexed { i, t ->
            for (c in java.text.Normalizer.normalize(t, java.text.Normalizer.Form.NFKC).lowercase()) {
                if (c.isLetterOrDigit()) { all.append(c); line.add(i) }
            }
        }
        return all.toString() to line.toIntArray()
    }

    /** The longest run of characters, in order, that both have. */
    private fun common(a: String, b: String): List<Pair<Int, Int>> {
        val w = b.length + 1
        val step = ByteArray((a.length + 1) * w)
        var below = IntArray(w)
        for (i in a.length - 1 downTo 0) {
            val row = IntArray(w)
            for (j in b.length - 1 downTo 0) {
                if (a[i] == b[j]) { row[j] = below[j + 1] + 1; step[i * w + j] = 1 }
                else if (below[j] >= row[j + 1]) { row[j] = below[j]; step[i * w + j] = 2 }
                else { row[j] = row[j + 1]; step[i * w + j] = 3 }
            }
            below = row
        }
        val out = ArrayList<Pair<Int, Int>>()
        var i = 0
        var j = 0
        while (i < a.length && j < b.length) when (step[i * w + j].toInt()) {
            1 -> { out.add(i to j); i++; j++ }
            2 -> i++
            else -> j++
        }
        return out
    }

    private const val MOST = 5_000
}
