package com.music.bitchord.ui.player

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Matrix
import android.net.Uri
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.media3.common.Effect
import androidx.media3.common.MediaItem
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.BitmapOverlay
import androidx.media3.effect.MatrixTransformation
import androidx.media3.effect.Presentation
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.EditedMediaItemSequence
import androidx.media3.transformer.Effects
import com.music.bitchord.data.canvas.CanvasArtwork
import java.io.File
import kotlin.math.ceil
import kotlin.math.roundToInt
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** A lyric card whose cover moves: the clip, going round, under a card that keeps still. No sound. */
internal object LyricCardVideo {
    private const val WIDTH = 1_080
    /** Long enough to read; a story is cut off at sixty seconds, and nobody watches one that long. */
    private const val LEAST_MS = 8_000L
    private const val MOST_MS = 15_000L

    /** How many times round, and where to stop if once is already too long. */
    fun rounds(lengthMs: Long): Pair<Int, Long?> =
        if (lengthMs > MOST_MS) 1 to MOST_MS else ceil(LEAST_MS / lengthMs.coerceAtLeast(1).toDouble()).toInt().coerceIn(1, 20) to null

    @androidx.annotation.OptIn(UnstableApi::class)
    suspend fun make(context: Context, clip: CanvasArtwork, card: ImageBitmap, picture: Float, onProgress: (Int) -> Unit): File? {
        val height = (WIDTH * card.height / card.width) and 1.inv()
        val over = withContext(Dispatchers.Default) {
            val drawn = card.asAndroidBitmap()
            // What the screen drew lives on the GPU, and has to be brought back.
            val plain = if (drawn.config != Bitmap.Config.ARGB_8888) drawn.copy(Bitmap.Config.ARGB_8888, false) else drawn
            Bitmap.createScaledBitmap(plain, WIDTH, height, true)
        }
        val deep = (height * picture).roundToInt().coerceIn(2, height) and 1.inv()
        val effects: List<Effect> = buildList {
            add(Presentation.createForWidthAndHeight(WIDTH, deep, Presentation.LAYOUT_SCALE_TO_FIT_WITH_CROP))
            if (deep < height) {
                // Out to the whole card, where it lands in the middle, and up to the top from there.
                add(Presentation.createForWidthAndHeight(WIDTH, height, Presentation.LAYOUT_SCALE_TO_FIT))
                val up = Matrix().apply { setTranslate(0f, (height - deep) / height.toFloat()) }
                add(MatrixTransformation { up })
            }
        }
        val out = File(File(context.cacheDir, "shared").apply { mkdirs() }, "lyric-card.mp4")
        for (url in listOfNotNull(clip.url, clip.fallbackUrl).distinct()) {
            val (times, stop) = rounds(probeLengthMs(context, url) ?: continue)
            val source = MediaItem.Builder().setUri(url).apply {
                if (stop != null) setClippingConfiguration(MediaItem.ClippingConfiguration.Builder().setEndPositionMs(stop).build())
            }.build()
            val item = EditedMediaItem.Builder(source).setRemoveAudio(true).setEffects(Effects(emptyList(), effects)).build()
            val film = EditedMediaItemSequence.Builder(List(times) { item }).build()
            if (transform(context, film, null, BitmapOverlay.createStaticBitmapOverlay(over), out, onProgress)) return out
        }
        return null
    }

    suspend fun save(context: Context, file: File, title: String): Boolean = saveVideoToGallery(
        context, file, title, album = "Au Lait",
        named = title.filter { it.isLetterOrDigit() || it in " _-" }.trim().take(40).ifEmpty { "lyrics" } + "-" + System.currentTimeMillis() + ".mp4",
    )

    fun share(context: Context, file: File): Boolean {
        val intent = shareVideoIntent(context, file) ?: return false
        intent.clipData = android.content.ClipData.newRawUri(null, intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM))
        return runCatching { context.startActivity(Intent.createChooser(intent, null).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)) }.isSuccess
    }
}
