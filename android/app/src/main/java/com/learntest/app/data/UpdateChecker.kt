package com.learntest.app.data

import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL

data class AppUpdateInfo(
    val currentVersion: String,
    val latestVersion: String,
    val updateAvailable: Boolean,
    val releaseUrl: String,
    val releaseNotes: String
)

object UpdateChecker {
    private const val REPO_API_URL =
        "https://api.github.com/repos/Frictionalfor/Learn-Test/releases/latest"
    const val ALLOWED_RELEASE_PREFIX =
        "https://github.com/Frictionalfor/Learn-Test/"
    private const val TIMEOUT_MS = 8000

    private fun parseSemver(raw: String): Triple<Int, Int, Int>? {
        val cleaned = raw.trim().removePrefix("v").removePrefix("V").substringBefore('-')
        val parts = cleaned.split('.')
        if (parts.size !in 2..3) return null
        val nums = parts.map { it.toIntOrNull() ?: return null }
        if (nums.any { it < 0 }) return null
        return Triple(nums[0], nums[1], nums.getOrElse(2) { 0 })
    }

    fun isNewerVersion(current: String, candidate: String): Boolean {
        val a = parseSemver(current) ?: return false
        val b = parseSemver(candidate) ?: return false
        if (b.first != a.first) return b.first > a.first
        if (b.second != a.second) return b.second > a.second
        return b.third > a.third
    }

    fun isAllowedReleaseUrl(url: String): Boolean =
        url.startsWith("https://") && url.startsWith(ALLOWED_RELEASE_PREFIX)

    fun parseReleaseResponse(currentVersion: String, jsonBody: String): AppUpdateInfo? {
        return try {
            val obj = JSONObject(jsonBody)
            if (obj.optBoolean("draft", false) || obj.optBoolean("prerelease", false)) {
                return null
            }
            val tag = obj.optString("tag_name").trim().removePrefix("v").removePrefix("V")
            if (tag.isEmpty()) return null
            val available = isNewerVersion(currentVersion, tag)
            val assets = obj.optJSONArray("assets")
            var apkUrl: String? = null
            if (assets != null) {
                for (i in 0 until assets.length()) {
                    val asset = assets.optJSONObject(i) ?: continue
                    val name = asset.optString("name").lowercase()
                    val dlUrl = asset.optString("browser_download_url")
                    if (name.endsWith(".apk") && isAllowedReleaseUrl(dlUrl)) {
                        apkUrl = dlUrl
                        break
                    }
                }
            }
            val rawUrl = obj.optString("html_url")
            val safeUrl = apkUrl ?: if (isAllowedReleaseUrl(rawUrl)) rawUrl else "${ALLOWED_RELEASE_PREFIX}releases"
            val notes = obj.optString("body").trim().take(480)
            AppUpdateInfo(
                currentVersion = currentVersion,
                latestVersion = tag,
                updateAvailable = available,
                releaseUrl = safeUrl,
                releaseNotes = notes
            )
        } catch (_: Exception) {
            null
        }
    }

    fun checkLatestRelease(currentVersion: String): AppUpdateInfo? {
        var conn: HttpURLConnection? = null
        return try {
            conn = (URL(REPO_API_URL).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = TIMEOUT_MS
                readTimeout = TIMEOUT_MS
                setRequestProperty("Accept", "application/vnd.github+json")
                setRequestProperty("User-Agent", "LearnAndTest-Android/$currentVersion")
            }
            if (conn.responseCode !in 200..299) return null
            val body = BufferedReader(InputStreamReader(conn.inputStream, Charsets.UTF_8)).use { it.readText() }
            parseReleaseResponse(currentVersion, body)
        } catch (_: Exception) {
            null
        } finally {
            conn?.disconnect()
        }
    }
}
