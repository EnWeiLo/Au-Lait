package com.music.bitchord.flowrics

import android.content.Context
import com.music.bitchord.data.lyrics.LyricLine
import com.music.bitchord.data.lyrics.LyricSyllable
import com.music.bitchord.data.lyrics.LyricWord
import com.music.bitchord.data.lyrics.artistForLyricsSearch
import com.music.bitchord.data.lyrics.forLyricsSearch
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.runInterruptible
import kotlinx.coroutines.withContext
import org.json.JSONArray
import java.io.File
import java.util.Collections
import kotlin.math.abs

/** 流詞's search, in this player's terms: its lines, translations found with them, and the listener's own choice. */
object FlowLyrics {
    private var store: File? = null

    /** Whether Chinese is shown in Traditional characters. Read each time: the language can change. */
    @Volatile
    var traditional: () -> Boolean = { true }

    /** A song's lyrics were chosen, or the choice was dropped. */
    val changed = MutableSharedFlow<Unit>(extraBufferCapacity = 4)

    fun init(context: Context) {
        LyricChoices.init(context)
        store = File(context.cacheDir, "lyric_notes")
    }

    // ---- asking ----

    private val QUOTED = Regex("""[「『《]([^」』》]+)[」』》]""")
    private val PACKAGING = Regex("""(?i)official|music|video|audio|lyrics?|m/?v|hd|4k|full|ver\.?|官方|完整版|歌詞|動態|高音質|[\p{P}\p{S}\s]""")

    private val DASHED = Regex("""(.+?)\s+[-–—]\s+(.+)""")
    private val LABELLED = Regex("""(?i)(?:\[[^]]*]\s*)?(.+?)\s*['‘"“](.+?)['’"”]\s*(?:official\s*)?(?:m/?v|music video|video|performance.*|lyric.*).*""")
    private val CHANNEL = Regex("""(?i)\s*(official\s*(youtube)?\s*(channel)?|vevo|公式.*|官方.{0,4}頻道|官方频道)\s*$""")

    /** What to look for. A video is often called 歌手「歌名」 Official Video: there the song is what is quoted. */
    fun query(title: String, artist: String, durationMs: Long, album: String? = null): SongQuery {
        val name = title.forLyricsSearch()
        // An official channel's name is the artist's with something hung on it: "幾田りら / Lilas Official".
        val by = CHANNEL.replace(artist.artistForLyricsSearch(), "").trim().ifEmpty { artist }
        // "Coldplay - Yellow": the singer is named first, and is who the channel says.
        DASHED.matchEntire(name)?.takeUnless { QUOTED.containsMatchIn(it.groupValues[1]) || '(' in it.groupValues[1] }?.let { m ->
            val (first, second) = m.destructured
            val a = LyricRepository.normalize(first)
            val b = LyricRepository.normalize(by)
            if (a.length > 1 && b.isNotEmpty() && (a in b || b in a)) return SongQuery(second.trim(), by, album.orEmpty(), durationMs)
        }
        // "IU 'Love wins all' MV", often on a label's channel: singer, then song.
        LABELLED.matchEntire(title.trim())?.let { m -> return SongQuery(m.groupValues[2].trim(), m.groupValues[1].trim(), album.orEmpty(), durationMs) }
        val quoted = QUOTED.find(name)?.groupValues?.get(1)?.trim()
        val rest = by.split('/', ',', '、', '&', '×', ' ').map { it.trim() }.filter { it.length > 1 }.sortedByDescending { it.length }
            .fold(QUOTED.replace(name, " ").replace(by, " ", ignoreCase = true)) { left, part -> left.replace(part, " ", ignoreCase = true) }
        // What is in brackets after it is only the same again in another language: "(YOASOBI - Monster)".
        val bare = rest.replace(Regex("""[(（][^)）]*[)）]"""), "")
        val song = if (!quoted.isNullOrBlank() && PACKAGING.replace(bare, "").length <= 2) quoted else name
        return SongQuery(song, by, album.orEmpty(), durationMs)
    }

    private val docs = Collections.synchronizedMap(object : LinkedHashMap<String, LyricDoc>(32, 0.75f, true) {
        override fun removeEldestEntry(eldest: Map.Entry<String, LyricDoc>) = size > 40
    })

    private fun key(c: LyricCandidate) = c.source + ":" + c.id

    private suspend fun doc(c: LyricCandidate): LyricDoc? = docs[key(c)] ?: runInterruptible(Dispatchers.IO) {
        runCatching { LyricRepository.fetch(c) }.getOrNull()
    }?.also { docs[key(c)] = it }

    // ---- as a source of lyrics ----

    suspend fun lines(title: String, artist: String, durationMs: Long, album: String?): List<LyricLine>? {
        val found = runInterruptible(Dispatchers.IO) { LyricRepository.find(query(title, artist, durationMs, album)).first } ?: return null
        docs[key(found.candidate)] = found.doc
        return shown(found.doc)
    }

    /** The listener's own choice for this song. */
    sealed interface Choice {
        data object Silence : Choice
        data class Words(val lines: List<LyricLine>) : Choice
    }

    suspend fun chosen(title: String, artist: String, durationMs: Long, album: String?): Choice? {
        val (none, candidate) = LyricChoices.get(query(title, artist, durationMs, album))
        if (none) return Choice.Silence
        return candidate?.let { doc(it) }?.let(::shown)?.let(Choice::Words)
    }

    // ---- choosing ----

    data class Found(val candidate: LyricCandidate, val chosen: Boolean, val wordByWord: Boolean?, val translated: Boolean?)

    /** Everything that could be this song, best first. [report] is called again once each has been looked into. */
    suspend fun candidates(query: SongQuery, report: suspend (List<Found>) -> Unit) = coroutineScope {
        val chosen = LyricChoices.get(query).second?.let(::key)
        val all = runInterruptible(Dispatchers.IO) { LyricRepository.find(query).second }.take(14)
        report(all.map { Found(it, key(it) == chosen, null, null) })
        val looked = all.map { c -> async { doc(c) } }.awaitAll()
        report(all.zip(looked).filter { (_, d) -> d != null }.map { (c, d) -> Found(c, key(c) == chosen, d!!.wordByWord, d.translation.isNotEmpty()) })
    }

    fun choose(query: SongQuery, candidate: LyricCandidate) { LyricChoices.set(query, candidate); changed.tryEmit(Unit) }
    fun chooseNone(query: SongQuery) { LyricChoices.setNone(query); changed.tryEmit(Unit) }
    fun chooseAuto(query: SongQuery) { LyricChoices.remove(query); changed.tryEmit(Unit) }
    fun hasChoice(query: SongQuery) = LyricChoices.has(query)
    fun isSilenced(query: SongQuery) = LyricChoices.get(query).first

    // ---- translations ----

    /** Somebody's translation of [lines], line for line and blank where there is none; null when nobody has one. */
    suspend fun notes(trackId: String, query: SongQuery, lines: List<LyricLine>): List<String>? = withContext(Dispatchers.IO) {
        val file = store?.let { File(it, trackId.filter { c -> c.isLetterOrDigit() || c == '-' || c == '_' } + "-" + Integer.toHexString(lines.map { it.text }.hashCode()) + (if (traditional()) "-t" else "-s")) }
        file?.takeIf { it.exists() }?.let { f ->
            runCatching { JSONArray(f.readText()).let { a -> List(a.length()) { a.getString(it) } } }.getOrNull()
                ?.takeIf { it.size == lines.size }?.let { f.setLastModified(System.currentTimeMillis()); return@withContext it }
        }
        val found = fromChoice(query, lines)
            ?: search(query, lines)
            // The video of a song can run a minute longer than the record the words were written down from.
            ?: search(query.copy(durationMs = 0L), lines)
        if (found != null && file != null) runCatching {
            file.parentFile?.mkdirs()
            file.writeText(JSONArray(found).toString())
            file.parentFile?.listFiles()?.sortedByDescending { it.lastModified() }?.drop(400)?.forEach { it.delete() }
        }
        found
    }

    private suspend fun fromChoice(query: SongQuery, lines: List<LyricLine>) =
        LyricChoices.get(query).second?.let { doc(it) }?.let { paired(it, lines) }

    private suspend fun search(query: SongQuery, lines: List<LyricLine>): List<String>? {
        val accepted = runInterruptible { LyricRepository.find(query).second }.filter { it.accepted && it.source != "lrclib" }
        for (some in (LyricRepository.amllTwins(accepted) + accepted).take(9).chunked(3)) {
            // Three at a time, but the better match is still the one that is used.
            coroutineScope { some.map { c -> async { doc(c)?.let { paired(it, lines) } } }.awaitAll() }
                .firstOrNull { it != null }?.let { return it }
        }
        return null
    }

    private fun paired(doc: LyricDoc, lines: List<LyricLine>): List<String>? {
        if (doc.translation.isEmpty()) return null
        val told = doc.lines.filter { it.text.isNotBlank() }.map { line ->
            val near = doc.translation.minByOrNull { abs(it.startMs - line.startMs) }?.takeIf { abs(it.startMs - line.startMs) <= 400L }
            LyricPairing.Told(line.text, near?.text?.takeUnless(::isFiller)?.let(::script).orEmpty())
        }
        return LyricPairing.pair(lines, told)
    }

    /** What QQ writes where a line was left untranslated. */
    private fun isFiller(text: String) = text.none(Char::isLetterOrDigit)

    private fun script(text: String) = if (traditional()) LyricRepository.toTraditional(text) else text

    // ---- shaping ----

    private val CREDIT = Regex("""^\s*(作?[词詞]|作?曲|[编編]曲|制作人?|製作人?|监制|監製|混音|母[带帶]|录音.{0,3}|錄音.{0,3}|吉他|贝斯|貝斯|鼓|和[声聲].{0,2}|配唱.{0,3}|出品.{0,2}|[发發]行.{0,2}|OP|SP|Lyrics?(\s+by)?|Composed?(\s+by)?|Composer|Arrang\w*(\s+by)?|Produced?r?(\s+by)?|Written by)\s*[:：].*""", RegexOption.IGNORE_CASE)

    internal fun shown(source: LyricDoc): List<LyricLine>? {
        val doc = if (traditional()) LyricFormats.convertChinese(source, LyricRepository::toTraditional) else source
        val body = doc.lines.filterIndexed { i, l ->
            !CREDIT.matches(l.text) &&
                // "歌名 - 歌手" at the very top.
                !(i == 0 && l.startMs < 2_000L && Regex("""\S\s+[-–]\s+\S""").containsMatchIn(l.text))
        }
        return body.map { line ->
            LyricLine(
                timeMs = line.startMs,
                text = line.text.trim(),
                words = words(line.words),
                sungUntilMs = line.words.lastOrNull()?.let { it.startMs + it.durationMs },
            )
        }.takeIf { all -> all.any { it.text.isNotBlank() } }
    }

    /** Pieces of one Latin word are put back together: "e" and "nough" are laid out as one, and sung as two. */
    internal fun words(pieces: List<com.music.bitchord.flowrics.LyricWord>): List<LyricWord> {
        val out = ArrayList<MutableList<com.music.bitchord.flowrics.LyricWord>>()
        for (p in pieces) {
            if (p.text.isBlank()) continue
            val last = out.lastOrNull()?.last()?.text
            if (last != null && latin(last.last()) && latin(p.text.first())) out.last().add(p) else out.add(mutableListOf(p))
        }
        return out.map { group ->
            val text = group.joinToString("") { it.text }
            val lead = text.length - text.trimStart().length
            var at = 0
            val parts = group.map {
                val from = (at - lead).coerceAtLeast(0)
                at += it.text.length
                LyricSyllable(it.startMs, it.startMs + it.durationMs, from, (at - lead).coerceAtMost(text.trim().length))
            }
            LyricWord(
                startMs = group.first().startMs,
                endMs = group.last().let { it.startMs + it.durationMs },
                text = text.trim(),
                syllables = LyricSyllable.normalized(parts, text.trim().length),
            )
        }
    }

    private fun latin(c: Char) = c == '\'' || c == '’' || c.isLetter() && c.code < 0x250
}
