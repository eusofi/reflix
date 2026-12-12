package com.example.domain.util

import android.app.DownloadManager
import android.content.Context
import android.net.Uri
import android.os.Environment
import com.example.data.model.StremioStreamItem

sealed interface DownloadTriggerResult {
    data class Enqueued(val fileName: String) : DownloadTriggerResult
    data class InfoMessage(val message: String) : DownloadTriggerResult
}

object DownloadHelper {
    fun triggerVipDownload(
        context: Context,
        title: String,
        stream: StremioStreamItem?
    ): DownloadTriggerResult {
        if (stream == null) {
            return DownloadTriggerResult.InfoMessage("Selecione uma fonte de vídeo antes de baixar.")
        }
        val url = stream.url
        if (url.isNullOrBlank() || (!url.startsWith("http://") && !url.startsWith("https://"))) {
            return DownloadTriggerResult.InfoMessage(
                "Esta fonte usa P2P/magnet. Selecione uma fonte direta HTTP/MP4 ou abra no app de torrent externo."
            )
        }
        if (url.contains(".m3u8", ignoreCase = true)) {
            return DownloadTriggerResult.InfoMessage(
                "Streams HLS (.m3u8) são otimizados para streaming ao vivo. Escolha uma fonte MP4/MKV direta para download offline."
            )
        }

        val sanitized = title.replace(Regex("[^a-zA-Z0-9._\\- ]"), "").trim().ifBlank { "reflix_video" }
        val ext = when {
            url.contains(".mkv", ignoreCase = true) -> "mkv"
            url.contains(".webm", ignoreCase = true) -> "webm"
            else -> "mp4"
        }
        val fileName = "${sanitized}_${stream.parsedQuality}.$ext"

        return try {
            val dm = context.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
            val request = DownloadManager.Request(Uri.parse(url))
                .setTitle(title)
                .setDescription("REFLIX VIP Offline • ${stream.parsedQuality}")
                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, "REFLIX/$fileName")
                .setAllowedOverMetered(true)
                .setAllowedOverRoaming(false)
            dm.enqueue(request)
            DownloadTriggerResult.Enqueued(fileName)
        } catch (e: Exception) {
            DownloadTriggerResult.InfoMessage("Não foi possível iniciar o download: ${e.message ?: "erro desconhecido"}")
        }
    }
}
