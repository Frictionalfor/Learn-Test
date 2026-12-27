package com.learntest.app

import com.learntest.app.data.UpdateChecker
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class UpdateCheckerTest {

    @Test
    fun comparesSemanticVersionsCorrectly() {
        assertTrue(UpdateChecker.isNewerVersion("1.0.0", "1.0.1"))
        assertTrue(UpdateChecker.isNewerVersion("1.0.0", "v1.2.0"))
        assertTrue(UpdateChecker.isNewerVersion("1.2.3", "2.0.0"))
        assertFalse(UpdateChecker.isNewerVersion("1.0.0", "1.0.0"))
        assertFalse(UpdateChecker.isNewerVersion("2.0.0", "1.9.9"))
        assertFalse(UpdateChecker.isNewerVersion("1.0.0", "bad"))
    }

    @Test
    fun parsesReleaseJsonAndValidatesOfficialUrl() {
        val json = """
            {
              "tag_name": "v1.3.0",
              "html_url": "https://github.com/Frictionalfor/Learn-Test/releases/tag/v1.3.0",
              "body": "Faster sync and export improvements.",
              "draft": false,
              "prerelease": false
            }
        """.trimIndent()
        val info = UpdateChecker.parseReleaseResponse("1.0.0", json)
        assertNotNull(info)
        assertTrue(info!!.updateAvailable)
        assertEquals("1.3.0", info.latestVersion)
        assertTrue(info.releaseUrl.startsWith(UpdateChecker.ALLOWED_RELEASE_PREFIX))

        val untrusted = """
            {
              "tag_name": "v2.0.0",
              "html_url": "https://evil.example/app.apk",
              "draft": false,
              "prerelease": false
            }
        """.trimIndent()
        val safe = UpdateChecker.parseReleaseResponse("1.0.0", untrusted)
        assertNotNull(safe)
        assertTrue(safe!!.releaseUrl.startsWith(UpdateChecker.ALLOWED_RELEASE_PREFIX))

        val draft = """{"tag_name":"v9.9.9","draft":true,"prerelease":false}"""
        assertNull(UpdateChecker.parseReleaseResponse("1.0.0", draft))
    }

    @Test
    fun parseReleaseResponse_prefersTrustedApkAsset() {
        val json = """
            {
              "tag_name": "v26.0.1",
              "html_url": "https://github.com/Frictionalfor/Learn-Test/releases/tag/v26.0.1",
              "body": "Release 26.0.1",
              "assets": [
                {
                  "name": "LearnAndTest-26.0.1-android.apk",
                  "browser_download_url": "https://github.com/Frictionalfor/Learn-Test/releases/download/v26.0.1/LearnAndTest-26.0.1-android.apk"
                }
              ]
            }
        """.trimIndent()
        val info = UpdateChecker.parseReleaseResponse("1.0.0", json)
        assertNotNull(info)
        assertTrue(info!!.updateAvailable)
        assertEquals(
            "https://github.com/Frictionalfor/Learn-Test/releases/download/v26.0.1/LearnAndTest-26.0.1-android.apk",
            info.releaseUrl
        )
    }
}
