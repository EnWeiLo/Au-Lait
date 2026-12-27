package com.music.bitchord.data.lyrics

import java.io.InputStream

/**
 * Lyrics written in Simplified Chinese, shown in the Traditional of Taiwan.
 *
 * Which character a Simplified one stands for depends on the word it is in —
 * 头发 is 頭髮 but 出发 is 出發 — so whole phrases are looked up first, longest
 * first, and single characters only for what is left. The tables are OpenCC's
 * (Apache-2.0), kept to the entries that leave a line exactly as long as it
 * was: every word and syllable stays where its timing expects it.
 */
object ChineseScript {
    /** Opens the tables; null on a platform that doesn't bring them, where nothing is converted. */
    @Volatile
    var source: (() -> InputStream)? = null

    /** Whether the listener reads Traditional. Asked each time: the language can change. */
    @Volatile
    var wanted: () -> Boolean = { false }

    private class Tables(val simplified: Set<Char>, val traditional: Set<Char>, val entries: Map<String, String>, val longest: Map<Char, Int>)

    private val tables: Tables? by lazy {
        val open = source ?: return@lazy null
        runCatching {
            open().bufferedReader().useLines { all ->
                val lines = all.iterator()
                val simplified = lines.next().toSet()
                val traditional = lines.next().toSet()
                val entries = HashMap<String, String>(80_000)
                val longest = HashMap<Char, Int>(6_000)
                for (line in lines) {
                    val tab = line.indexOf('\t')
                    if (tab <= 0) continue
                    val key = line.substring(0, tab)
                    entries[key] = line.substring(tab + 1)
                    if ((longest[key[0]] ?: 0) < key.length) longest[key[0]] = key.length
                }
                Tables(simplified, traditional, entries, longest)
            }
        }.getOrNull()
    }

    private val KANA = Regex("[\\u3041-\\u3096\\u30A1-\\u30FA]")

    /**
     * Whether [texts], taken together, are Simplified Chinese. Judged over the
     * whole song, since one line often has nothing to tell by, and never for
     * Japanese, which shares many of the short forms.
     */
    fun isSimplified(texts: Iterable<String>): Boolean {
        val t = tables ?: return false
        var short = 0
        var full = 0
        for (text in texts) {
            if (KANA.containsMatchIn(text)) return false
            for (c in text) if (c in t.simplified) short++ else if (c in t.traditional) full++
        }
        return short > full
    }

    /** [text] in Traditional characters, always of the same length. */
    fun toTraditional(text: String): String {
        val t = tables ?: return text
        val out = StringBuilder(text.length)
        var at = 0
        while (at < text.length) {
            var size = minOf(t.longest[text[at]] ?: 0, text.length - at)
            var found: String? = null
            while (size > 0) {
                found = t.entries[text.substring(at, at + size)]
                if (found != null) break
                size--
            }
            if (found == null) out.append(text[at++]) else { out.append(found); at += size }
        }
        return out.toString()
    }

    /** [texts] as the listener reads them: converted if they are Simplified and Traditional is wanted. */
    fun texts(texts: List<String>): List<String> =
        if (wanted() && isSimplified(texts)) texts.map(::toTraditional) else texts

    /** A song's lines as the listener reads them. */
    fun lines(lines: List<LyricLine>): List<LyricLine> {
        if (!wanted()) return lines
        val all = lines.asSequence().flatMap { sequenceOf(it.text, it.background?.text.orEmpty()) }.asIterable()
        return if (isSimplified(all)) lines.map(::converted) else lines
    }

    private fun converted(line: LyricLine): LyricLine {
        val text = toTraditional(line.text)
        // Each word takes its own stretch of the finished line: on its own, 头 | 发 would lose what 发 is.
        val words = line.words.mapIndexed { i, word ->
            val span = line.wordSpans[i]
            val here = span.first >= 0 && span.last < line.text.length && line.text.regionMatches(span.first, word.text, 0, word.text.length)
            word.copy(text = if (here) text.substring(span.first, span.last + 1) else toTraditional(word.text))
        }
        return line.copy(text = text, words = words, background = line.background?.let(::converted))
    }
}
