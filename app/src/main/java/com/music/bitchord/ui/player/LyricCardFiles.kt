package com.music.bitchord.ui.player

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.media.MediaScannerConnection
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.core.content.FileProvider
import java.io.File
import java.io.OutputStream
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** Where a lyric card goes once it is made. */
internal object LyricCardFiles {
    private const val ALBUM = "Au Lait"
    private const val MIME = "image/png"

    private fun ImageBitmap.write(to: OutputStream) {
        val made = asAndroidBitmap()
        // What the screen drew lives on the GPU, and has to be brought back to be written down.
        val plain = if (Build.VERSION.SDK_INT >= 26 && made.config == Bitmap.Config.HARDWARE) made.copy(Bitmap.Config.ARGB_8888, false) else made
        check(plain.compress(Bitmap.CompressFormat.PNG, 100, to)) { "not written" }
    }

    suspend fun save(context: Context, card: ImageBitmap, title: String): Boolean = withContext(Dispatchers.IO) {
        val name = title.filter { it.isLetterOrDigit() || it in " _-" }.trim().take(40).ifEmpty { "lyrics" } + "-" + System.currentTimeMillis() + ".png"
        runCatching {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val resolver = context.contentResolver
                val uri = resolver.insert(
                    MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
                    ContentValues().apply {
                        put(MediaStore.Images.Media.DISPLAY_NAME, name)
                        put(MediaStore.Images.Media.MIME_TYPE, MIME)
                        put(MediaStore.Images.Media.RELATIVE_PATH, "${Environment.DIRECTORY_PICTURES}/$ALBUM")
                        put(MediaStore.Images.Media.IS_PENDING, 1)
                    },
                ) ?: error("no row")
                try {
                    (resolver.openOutputStream(uri) ?: error("no stream")).use { card.write(it) }
                    resolver.update(uri, ContentValues().apply { put(MediaStore.Images.Media.IS_PENDING, 0) }, null, null)
                } catch (e: Throwable) {
                    runCatching { resolver.delete(uri, null, null) }
                    throw e
                }
            } else {
                @Suppress("DEPRECATION")
                val dir = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES), ALBUM).apply { mkdirs() }
                val file = File(dir, name)
                file.outputStream().use { card.write(it) }
                MediaScannerConnection.scanFile(context, arrayOf(file.path), arrayOf(MIME), null)
            }
        }.isSuccess
    }

    suspend fun send(context: Context, card: ImageBitmap, wallpaper: Boolean): Boolean {
        val uri = withContext(Dispatchers.IO) {
            runCatching {
                // The one folder other apps can be shown; see file_paths.xml.
                val file = File(File(context.cacheDir, "shared").apply { mkdirs() }, "lyric-card.png")
                file.outputStream().use { card.write(it) }
                FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
            }.getOrNull()
        } ?: return false
        val intent = if (wallpaper) Intent(Intent.ACTION_ATTACH_DATA).setDataAndType(uri, MIME).putExtra("mimeType", MIME)
        else Intent(Intent.ACTION_SEND).setType(MIME).putExtra(Intent.EXTRA_STREAM, uri)
        intent.clipData = android.content.ClipData.newRawUri(null, uri)
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        return runCatching { context.startActivity(Intent.createChooser(intent, null).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)) }.isSuccess
    }
}
