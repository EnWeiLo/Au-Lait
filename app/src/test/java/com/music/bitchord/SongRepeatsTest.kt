package com.music.bitchord

import com.music.bitchord.data.model.Song
import com.music.bitchord.playback.QueueWindow
import com.music.bitchord.playback.SongRepeats
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SongRepeatsTest {
    private var n = 0
    private fun song(title: String, artist: String, time: String? = null) =
        Song(videoId = "s${n++}", title = title, artist = artist, thumbnailUrl = null, durationText = time)
    private fun mv(title: String, artist: String, time: String? = null) = song(title, artist, time).copy(isVideo = true, isVideoOrigin = true)

    private fun same(a: Song, b: Song) = assertTrue("${a.title} / ${b.title}", SongRepeats.same(a, b) && SongRepeats.same(b, a))
    private fun differ(a: Song, b: Song) = assertFalse("${a.title} / ${b.title}", SongRepeats.same(a, b) || SongRepeats.same(b, a))

    @Test fun `a chinese track and its music video are one song`() {
        val s = song("晴天", "周杰倫", "4:30")
        same(s, mv("周杰倫 Jay Chou【晴天 Sunny Day】Official MV", "周杰倫 Jay Chou", "5:12"))
        same(s, mv("周杰倫【晴天】官方 MV", "杰威爾音樂 JVR Music"))
        same(s, mv("周杰倫 - 晴天 (動態歌詞版)", "某某頻道"))
        same(s, mv("晴天-周杰倫", "周杰倫"))
        same(song("傾雨", "荷爾蒙少年 Hormone Boys"), mv("荷爾蒙少年 Hormone Boys - 傾雨 Official Music Video", "荷爾蒙少年"))
        same(song("告白氣球", "周杰倫"), mv("告白氣球 Love Confession (Official Music Video)", "周杰倫"))
        same(song("如果可以", "韋禮安"), mv("韋禮安 WeiBird《如果可以 Red Scarf》MV - 電影「月老」主題曲", "韋禮安 WeiBird"))
        same(song("夜に駆ける", "YOASOBI"), mv("YOASOBI「夜に駆ける」 Official Music Video", "YOASOBI"))
        same(song("Kesariya", "Arijit Singh"), mv("Kesariya (Official Video)", "Arijit Singh"))
        same(song("Stay (feat. Justin Bieber)", "The Kid LAROI"), mv("The Kid LAROI, Justin Bieber - STAY (Official Video)", "The Kid LAROI"))
    }

    @Test fun `credits in two languages are one artist`() {
        same(
            song("Moves Like Jagger (Studio Recording from “The Voice” Performance) (合作演出：Christina Aguilera)", "Maroon 5", "3:21"),
            mv("Moves Like Jagger ft. Christina Aguilera (Official Music Video) (合作演出：Christina Aguilera)", "Maroon 5", "4:39"),
        )
        val pitbull = song("Give Me Everything (合作演出：Nayer)", "嘻哈鬥牛梗、Afrojack 和 尼歐", "4:12")
        same(pitbull, mv("Give Me Everything (合作演出：Ne-Yo、Afrojack和Nayer)", "Pitbull", "4:17"))
        same(song("Right Round (合作演出：凱莎)", "佛羅·里達").copy(artistId = "UC1"), mv("Right Round (feat. Ke${'$'}ha) [Official Video]", "Flo Rida").copy(artistId = "UC1"))
        same(song("This Is What You Came For", "凱文哈里斯 和 蕾哈娜", "3:42"), song("This Is What You Came For", "Calvin Harris", "3:43"))
        same(song("Tonight (I'm Lovin' You) (合作演出：Ludacris和DJ Frank E)", "Enrique Iglesias"), mv("Enrique Iglesias - Tonight (I'm Lovin' You)", "Enrique Iglesias"))
        differ(song("Right Round (合作演出：凱莎)", "佛羅·里達"), mv("Flo Rida x  Rune x Fisboh - Right Round Calabria", "bees skull"))
        differ(song("Stay", "蕾哈娜", "4:00"), song("Stay", "Zedd", "3:30"))
        differ(song("Hello", "Adele"), song("Hello (合作演出：Drama)", "Lionel Richie"))
    }

    @Test fun `another performance is another song`() {
        val s = song("晴天", "周杰倫")
        differ(s, mv("周杰倫【晴天】Live 演唱會", "周杰倫"))
        differ(s, song("晴天 (伴奏)", "周杰倫"))
        differ(s, song("晴天 (Remix)", "周杰倫"))
        differ(s, mv("晴天 翻唱 cover", "某人 周杰倫"))
        differ(s, song("陰天", "周杰倫"))
        differ(s, song("晴天", "孫燕姿"))
        differ(song("愛 Story", "甲"), song("愛 Forever", "甲"))
        differ(song("Intro", "Band", "0:40"), song("Intro", "Band", "2:10"))
        differ(song("第一章", "甲"), song("第二章", "甲"))
    }

    @Test fun `the track is kept over the video, and the picked row over both`() {
        val list = listOf(mv("周杰倫【晴天】MV", "周杰倫"), song("晴天", "周杰倫"), song("夜曲", "周杰倫"))
        assertEquals(setOf(0), SongRepeats.repeats(list, anchor = 2))
        assertEquals(setOf(1), SongRepeats.repeats(list, anchor = 0))
        val more = list + mv("夜曲 Nocturne 官方MV", "周杰倫")
        assertEquals(setOf(1, 3), SongRepeats.repeats(more, null, known = 3, settled = setOf(1)))
    }

    @Test fun `a shuffled queue never offers the second cut`() {
        val songs = (0 until 30).flatMap { listOf(song("歌曲第${('甲'.code + it * 7).toChar()}首", "歌手"), mv("歌手【歌曲第${('甲'.code + it * 7).toChar()}首】官方MV", "歌手")) }
        repeat(20) { seed ->
            val w = QueueWindow(songs.size, seed.toLong()).startAt(seed, shuffle = true)
                .settleRepeats { k, s -> SongRepeats.repeats(songs, seed, k, s) }
            val played = mutableListOf(w.currentCanonicalIndex!!)
            while (true) {
                val shown = w.upcoming().firstOrNull()
                val next = w.advanceAutomatically()
                assertEquals(shown, next)
                played += (next ?: break).canonicalIndex
            }
            assertEquals(30, played.size)
            assertEquals(30, played.map { it / 2 }.toSet().size)
        }
        val saved = QueueWindow.restore(QueueWindow(4, 1).startAt(0, true).settleRepeats { _, _ -> setOf(2) }.snapshot())
        assertTrue(saved.upcoming().none { it.canonicalIndex == 2 })
    }
}
