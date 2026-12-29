package com.music.bitchord.playback

import com.music.bitchord.data.model.Song
import java.text.Normalizer
import java.util.Locale

/**
 * Whether two rows are one recording, for titles written the way Chinese,
 * Japanese and Korean labels write them.
 *
 * [QueueBuilder.isSameRecording] strips English markers and compares what is
 * left. A catalogue row called 晴天 and the label's upload of it,
 * 周杰倫 Jay Chou【晴天 Sunny Day】Official MV, share neither a title nor always
 * an artist field, so there the song and its video play back to back.
 *
 * Anything that makes it a different performance (live, remix, cover,
 * instrumental, sped up…) is kept as part of the identity.
 */
object SongRepeats {

    /** What a title says once the packaging is off it. */
    internal data class Identity(val cjk: String, val latin: String, val variants: Set<String>) {
        val empty get() = cjk.isEmpty() && latin.isEmpty()

        fun sameSong(other: Identity): Boolean {
            if (empty || other.empty || variants != other.variants) return false
            if (cjk.isNotEmpty() && other.cjk.isNotEmpty()) {
                if (cjk != other.cjk) return false
                // 愛 Story and 愛 Forever are two songs; 晴天 and 晴天 Sunny Day are one.
                return latin.isEmpty() || other.latin.isEmpty() || latin == other.latin
            }
            return latin.isNotEmpty() && latin == other.latin
        }
    }

    fun same(a: Song, b: Song): Boolean {
        if (a.videoId == b.videoId) return true
        val matched = QueueBuilder.isSameRecording(a, b) ||
            (identity(a, b).sameSong(identity(b, a)) && artistsMeet(a, b))
        if (!matched) return false
        // A video runs long for its story and its credits. Two plain tracks that
        // differ by this much are two tracks that share a name.
        if (isVideo(a) || isVideo(b)) return true
        val left = seconds(a.durationText)
        val right = seconds(b.durationText)
        return left == null || right == null || kotlin.math.abs(left - right) <= PLAIN_SLACK_S
    }

    /**
     * Indices of [songs] to pass over because the same recording is elsewhere in
     * the list. The catalogue track is kept over its video, except that [anchor],
     * the row the listener picked, always stands. [known] indices were settled by
     * an earlier call on a shorter list, with [settled] of them repeats.
     */
    fun repeats(songs: List<Song>, anchor: Int?, known: Int = 0, settled: Set<Int> = emptySet()): Set<Int> {
        val out = LinkedHashSet(settled)
        val buckets = HashMap<String, MutableList<Int>>()
        val fresh = (known until songs.size)
        val order = (0 until known).filter { it !in settled } +
            listOfNotNull(anchor?.takeIf { it in fresh }) +
            fresh.filter { it != anchor && !isVideo(songs[it]) } +
            fresh.filter { it != anchor && isVideo(songs[it]) }
        for (index in order) {
            val song = songs[index]
            if (song.isPodcast) continue
            val keys = keys(song)
            val twin = index >= known && keys.any { key ->
                buckets[key]?.any { same(songs[it], song) } == true
            }
            if (twin) out += index else keys.forEach { buckets.getOrPut(it) { mutableListOf() } += index }
        }
        return out
    }

    private fun keys(song: Song): Set<String> {
        val id = identity(song)
        val out = hashSetOf(id.cjk, id.latin, QueueBuilder.normalisedTitle(song.title))
        // Whichever part of the title turns out to be the name, once there is a second row to say who sings it.
        val raw = fold(song.title)
        val parts = QUOTED.findAll(raw).map { it.groupValues[1] } + QUOTED.replace(raw, " ").split(DASH).asSequence()
        for (part in parts) {
            val text = unpack(part)
            out += text.filter(::isCjk)
            out += latinOf(text)
        }
        return out.filterTo(HashSet()) { it.isNotEmpty() }
    }

    private fun isVideo(song: Song) = song.isVideo || song.isVideoOrigin

    /** [other]'s credits count too: a label's channel uploads under its own name, with the singer in the title. */
    internal fun identity(song: Song, other: Song? = null): Identity {
        val names = names(song.artist) + other?.let { names(it.artist) }.orEmpty()
        val raw = fold(song.title)
        // A guest called DJ someone does not make it a remix.
        val billed = GUESTS.replace(raw, " ")
        val variants = VARIANTS.filterValues { it.containsMatchIn(billed) }.keys
        var text = PROMO.replace(FEATURING.replace(ORIGIN.replace(raw, " "), " "), " ")
        // 【晴天】 in the middle of a credit is the title; 【官方MV】 is packaging.
        val quoted = QUOTED.findAll(text).map { it.groupValues[1] }.map(::unpack).filter { it.isNotBlank() }.toList()
        val outside = withoutNames(unpack(QUOTED.replace(text, " ")), names)
        text = if (outside.isBlank() && quoted.isNotEmpty()) quoted.first() else {
            unpack(QUOTED.replace(text) { " ${it.groupValues[1]} " })
        }
        // "Artist - Title", either way round.
        val halves = text.split(DASH).map(String::trim).filter(String::isNotEmpty)
        if (halves.size >= 2) {
            // The half that bills someone is the credit, however many it bills.
            val kept = halves.filter { half -> names.none { it.length >= 2 && mentions(half, it) } }
            if (kept.isNotEmpty() && kept.size < halves.size) text = kept.joinToString(" ")
        }
        val bare = withoutNames(text, names).ifBlank { text }
        return Identity(
            cjk = bare.filter(::isCjk),
            latin = latinOf(bare),
            variants = variants,
        )
    }

    private fun artistsMeet(a: Song, b: Song): Boolean {
        // YouTube writes one artist's name in the listener's language on one row and
        // not on the next (嘻哈鬥牛梗, Pitbull); the channel and the guests don't change.
        if (channels(a).any { it in channels(b) }) return true
        val left = names(a.artist) + guests(a)
        val right = names(b.artist) + guests(b)
        if (left.isEmpty() || right.isEmpty() || left.any { it in right }) return true
        // An upload's artist is often the label's channel, with the singer in the title.
        val leftTitle = fold(a.title)
        val rightTitle = fold(b.title)
        return left.any { it.length >= 2 && mentions(rightTitle, it) } ||
            right.any { it.length >= 2 && mentions(leftTitle, it) } ||
            (scriptsApart(a.artist, b.artist) && sameLength(a, b))
    }

    private fun channels(song: Song): Set<String> =
        (song.artists.map { it.browseId } + song.artistId).filterNotNull().filterTo(HashSet()) { it.isNotBlank() }

    /** Who the title says it features. */
    private fun guests(song: Song): Set<String> = FEATURING.findAll(fold(song.title))
        .flatMap { it.value.replace(BILLING, " ").split(GUEST_BREAK).asSequence() }
        .map { it.replace(OTHER, " ").trim() }
        .filterTo(HashSet()) { it.length >= 2 }

    /** One credit all in Chinese, Japanese or Korean and the other with none of it: nothing in them can be compared. */
    private fun scriptsApart(a: String, b: String): Boolean {
        fun only(cjk: Boolean, text: String) = text.filter(Char::isLetter).let { it.isNotEmpty() && it.all { c -> isCjk(c) == cjk } }
        return (only(true, a) && only(false, b)) || (only(false, a) && only(true, b))
    }

    private fun sameLength(a: Song, b: Song): Boolean {
        val left = seconds(a.durationText) ?: return false
        val right = seconds(b.durationText) ?: return false
        return kotlin.math.abs(left - right) <= 3
    }

    /** Every name in a credit, and the two halves of a bilingual one: 周杰倫 Jay Chou. */
    private fun names(credit: String): Set<String> = QueueBuilder.artistSet(fold(credit)).flatMapTo(HashSet()) { name ->
        val cjk = name.filter(::isCjk)
        val latin = latinOf(name)
        listOf(name, cjk, latin).filter { it.isNotBlank() }
    }

    private fun withoutNames(text: String, names: Set<String>): String =
        names.sortedByDescending { it.length }.filter { it.length >= 2 }.fold(text) { left, name ->
            if (name.all(::isCjk)) left.replace(name, " ") else left.replace(wordOf(name), " ")
        }.replace(DASH, " ").replace(OTHER, " ").replace(SPACES, " ").trim()

    private fun latinOf(text: String) =
        text.map { if (isCjk(it)) ' ' else it }.joinToString("").replace(OTHER, " ").trim().replace(SPACES, " ")

    private fun mentions(title: String, name: String): Boolean =
        if (name.all(::isCjk)) name in title else wordOf(name).containsMatchIn(title)

    private fun wordOf(name: String) = Regex("""(?<![\p{L}\p{N}])${Regex.escape(name)}(?![\p{L}\p{N}])""")

    private fun unpack(text: String): String = text.substringBefore(" | ").replace(PACKAGING, " ").replace(SPACES, " ").trim()

    private fun fold(raw: String): String =
        Normalizer.normalize(raw, Normalizer.Form.NFKC).lowercase(Locale.ROOT)

    private fun isCjk(c: Char): Boolean = c in '\u3040'..'\u30ff' || c in '\u3400'..'\u9fff' ||
        c in '\uac00'..'\ud7a3' || c in '\uf900'..'\ufaff'

    private fun seconds(text: String?): Int? {
        val parts = text?.split(':')?.map { it.trim().toIntOrNull() ?: return null } ?: return null
        return parts.fold(0) { total, part -> total * 60 + part }
    }

    private const val PLAIN_SLACK_S = 15

    /** Different performances. Matched on the whole title, before anything is stripped. */
    private val VARIANTS = mapOf(
        "live" to Regex("""\blive\b|現場|现场|演唱會|演唱会|音樂會|音乐会|ライブ|라이브"""),
        "remix" to Regex("""\b(?:re)?mix(?:ed)?\b|\bdj\b|\bedit\b|混音|リミックス"""),
        "instrumental" to Regex("""\binst(?:rumental|\.)|\bkaraoke\b|\boff vocal\b|伴奏|卡拉ok|純音樂|纯音乐|カラオケ"""),
        "cover" to Regex("""\bcover(?:ed)?\b|翻唱|歌ってみた|커버"""),
        "acoustic" to Regex("""\bacoustic\b|\bunplugged\b|不插電|不插电|木吉他版"""),
        "piano" to Regex("""\bpiano\b|鋼琴|钢琴|ピアノ"""),
        "demo" to Regex("""\bdemo\b"""),
        "speed" to Regex("""\bsped up\b|\bslowed\b|\bnightcore\b|加速版|降速版|倍速"""),
        "short" to Regex("""\btv size\b|\bteaser\b|\btrailer\b|預告|预告|片段"""),
        "other" to Regex("""合唱版|對唱版|对唱版|女聲版|女声版|男聲版|男声版|國語版|国语版|粵語版|粤语版|台語版|日文版|英文版|韓文版|重製版|重制版"""),
    )

    private val PACKAGING = Regex(
        """\bofficial\b|\bmusic\b(?=\s*videos?\b)|\bm\s*/\s*v\b|\bmv\b|\bvideos?\b|\blyrics?\b|\blyrical\b|\baudio\b|\bvisuali[sz]er\b""" +
            """|\bfull version\b|\b(?:hd|4k|1080p|60fps|hq)\b|\bcolor coded\b""" +
            """|官方版?|完整版|高畫質|高画质|高清|正式版|動態歌詞版?|动态歌词版?|歌詞版?|歌词版?|字幕版?|音檔|音频|音源|首播|原版|公式|뮤직비디오""",
    )
    /** What it was the theme of: 電影「月老」主題曲. */
    private val PROMO = Regex(
        """(?:電影|电影|電視劇|电视剧|戲劇|戏剧|影集|韓劇|韩剧|動畫|动画|遊戲|游戏)\s*[「『《〈【][^」』》〉】]*[」』》〉】]\s*(?:主題曲|主题曲|片頭曲|片头曲|片尾曲|插曲)?""" +
            """|[「『《〈【][^」』》〉】]*[」』》〉】]\s*(?:主題曲|主题曲|片頭曲|片头曲|片尾曲|插曲)""",
    )
    /** 合作演出： is what YouTube makes of "feat." for a listener in Taiwan. */
    private val GUESTS = Regex("""[(\[]\s*(?:(?:feat|ft|with)\b|合作演出)[^)\]]*[)\]]""")
    private val FEATURING = Regex("""${GUESTS.pattern}|\b(?:feat|ft)\b\.?.*$|合作演出\s*:.*$""")
    private val BILLING = Regex("""\b(?:feat|ft|with)\b\.?|合作演出""")
    private val GUEST_BREAK = Regex("""[,&;:()\[\]、和與]|\band\b""")
    /** Where a recording was made or first came out says nothing of which song it is. */
    private val ORIGIN = Regex("""[(\[]\s*(?:studio (?:recording|version)|(?:album|single|original) version|from)\b[^)\]]*[)\]]""")
    private val QUOTED = Regex("""[【《〈「『\[(]([^】》〉」』\])]*)[】》〉」』\])]""")
    private val DASH = Regex("""\s+[-–—―]\s+|\s*[–—―]\s*|(?<=[\u3040-\u9fff])\s*-\s*|\s*-\s*(?=[\u3040-\u9fff])""")
    private val OTHER = Regex("""[^\p{L}\p{N}]+""")
    private val SPACES = Regex("""\s+""")
}
