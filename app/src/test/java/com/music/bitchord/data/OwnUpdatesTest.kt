package com.music.bitchord.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class OwnUpdatesTest {
    private val digest = "a".repeat(64)
    private fun manifest(version: String = "1.12.0.2", file: String = "Au-Lait-1.12.0.2.apk", sha: String = digest) =
        """{"version":"$version","notes":"改了**封面**","apks":{"arm64-v8a":{"file":"$file","sha256":"$sha","size":57}}}"""
    private val phone = listOf("arm64-v8a", "armeabi-v7a")

    @Test fun `a newer version is offered with what it takes to check it`() {
        val update = OwnUpdates.read(manifest(), phone, "1.12.0.1")!!
        assertEquals("1.12.0.2", update.version)
        assertEquals("https://raw.githubusercontent.com/EnWeiLo/BitChord/olei-update/Au-Lait-1.12.0.2.apk", update.apkUrl)
        assertEquals(digest, update.apkSha256)
        assertEquals(57L, update.apkSize)
        assertEquals("改了**封面**", update.notes)
    }

    @Test fun `the same or an older version is not`() {
        assertNull(OwnUpdates.read(manifest(), phone, "1.12.0.2"))
        assertNull(OwnUpdates.read(manifest(), phone, "1.12.0.10"))
        assertNull(OwnUpdates.read(manifest("1.12.0.9"), phone, "1.13.0.1"))
    }

    @Test fun `moving to a newer BitChord counts as newer`() {
        assertEquals("1.13.0.1", OwnUpdates.read(manifest("1.13.0.1"), phone, "1.12.0.9")?.version)
        assertEquals("1.12.1.1", OwnUpdates.read(manifest("1.12.1.1"), phone, "1.12.0.9")?.version)
    }

    @Test fun `nothing is offered that is unchecked, elsewhere, or for another processor`() {
        assertNull(OwnUpdates.read(manifest(sha = ""), phone, "1.12.0.1"))
        assertNull(OwnUpdates.read(manifest(file = "../../x/y.apk"), phone, "1.12.0.1"))
        assertNull(OwnUpdates.read(manifest(), listOf("x86_64"), "1.12.0.1"))
    }
}
