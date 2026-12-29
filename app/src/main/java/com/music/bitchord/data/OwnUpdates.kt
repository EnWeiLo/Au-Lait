package com.music.bitchord.data

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.os.Build
import androidx.annotation.RequiresApi
import androidx.core.content.IntentCompat
import com.music.bitchord.BuildConfig
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.Request
import java.io.File

/**
 * Where this modified build looks for its own updates: a branch holding one
 * small [MANIFEST] and the APKs it names, read straight off GitHub. Nothing has
 * to be built or released there, so a new version is up as soon as it is pushed.
 *
 *     { "version": "1.12.0.2", "notes": "…",
 *       "apks": { "arm64-v8a": { "file": "….apk", "sha256": "…", "size": 1 } } }
 */
internal object OwnUpdates {
    /** The repository's name, and the one it had: whichever answers is where the update is. */
    private val REPOS = listOf("EnWeiLo/Au-Lait", "EnWeiLo/BitChord")
    private const val BRANCH = "olei-update"
    private fun raw(repo: String) = "https://raw.githubusercontent.com/$repo/$BRANCH"
    private const val MANIFEST = "update.json"

    private val json = Json { ignoreUnknownKeys = true }

    /** Only the modified app takes these; an APK signed otherwise couldn't be replaced by them. */
    val active: Boolean get() = BuildConfig.APPLICATION_ID.endsWith(".ink")

    fun latest(): AppUpdateChecker.UpdateInfo? = look().second

    /** Whether there was an answer at all, and what it offers. */
    fun look(): Pair<Boolean, AppUpdateChecker.UpdateInfo?> {
        for (repo in REPOS) lookIn(repo).let { if (it.first) return it }
        return false to null
    }

    private fun lookIn(repo: String): Pair<Boolean, AppUpdateChecker.UpdateInfo?> = runCatching {
        val request = Request.Builder().url("${raw(repo)}/$MANIFEST").header("Cache-Control", "no-cache").build()
        val body = Http.client.newCall(request).execute().use { response ->
            if (response.isSuccessful) response.body?.string() else null
        } ?: return@runCatching false to null
        true to read(body, Build.SUPPORTED_ABIS.toList(), BuildConfig.VERSION_NAME, repo)
    }.getOrDefault(false to null)

    /**
     * What [manifest] offers a phone running [current], or null when that is
     * nothing newer, nothing for its processor, or nothing that could be checked
     * after the download: an entry without a digest is never offered.
     */
    fun read(manifest: String, abis: List<String>, current: String, repo: String = REPOS.last()): AppUpdateChecker.UpdateInfo? {
        val root = json.parseToJsonElement(manifest).jsonObject
        val version = root.text("version") ?: return null
        if (!AppUpdateChecker.isNewer(version, current)) return null
        val apks = root["apks"] as? JsonObject ?: return null
        val apk = abis.firstNotNullOfOrNull { apks[it] as? JsonObject } ?: return null
        val file = apk.text("file")?.takeIf { FILE_NAME.matches(it) } ?: return null
        val sha256 = apk.text("sha256")?.takeIf { it.length == 64 } ?: return null
        return AppUpdateChecker.UpdateInfo(
            version = version,
            releaseUrl = "https://github.com/$repo/tree/$BRANCH",
            apkUrl = "${raw(repo)}/$file",
            apkSha256 = sha256,
            apkSize = apk.text("size")?.toLongOrNull(),
            notes = root.text("notes"),
        )
    }

    /**
     * Installs [file] over this app through an install session, which Android 12
     * and up let an app do to itself without asking each time. Where the phone
     * still wants to ask, [InstallResultReceiver] shows its question.
     */
    @RequiresApi(Build.VERSION_CODES.S)
    fun install(context: Context, file: File) {
        val installer = context.packageManager.packageInstaller
        // Left behind by an install that never finished; each holds a full copy.
        installer.mySessions.forEach { runCatching { installer.abandonSession(it.sessionId) } }
        val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL).apply {
            setAppPackageName(context.packageName)
            setSize(file.length())
            setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED)
        }
        val id = installer.createSession(params)
        installer.openSession(id).use { session ->
            session.openWrite("base.apk", 0, file.length()).use { out ->
                file.inputStream().use { it.copyTo(out, 256 * 1024) }
                session.fsync(out)
            }
            // Mutable because the installer writes its answer into the intent.
            val answer = PendingIntent.getBroadcast(
                context,
                id,
                Intent(context, InstallResultReceiver::class.java),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE,
            )
            session.commit(answer.intentSender)
        }
    }

    private fun JsonObject.text(key: String): String? = this[key]?.jsonPrimitive?.contentOrNull

    private val FILE_NAME = Regex("[A-Za-z0-9._-]+\\.apk")
}

/** The system installer's answer to [OwnUpdates.install]. Reached only by this app's own PendingIntent. */
class InstallResultReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (val status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)) {
            PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                val question = IntentCompat.getParcelableExtra(intent, Intent.EXTRA_INTENT, Intent::class.java)
                runCatching { context.startActivity(question!!.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
                    .onFailure { AppUpdateChecker.installFailed(it.message) }
            }
            // Turning the question down is not an error: Install is still there to press.
            PackageInstaller.STATUS_SUCCESS, PackageInstaller.STATUS_FAILURE_ABORTED -> Unit
            else -> AppUpdateChecker.installFailed(
                intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE) ?: "Install failed ($status)",
            )
        }
    }
}
