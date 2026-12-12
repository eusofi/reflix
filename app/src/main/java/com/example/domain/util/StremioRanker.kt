package com.example.domain.util

import com.example.data.model.StremioStreamItem

object StremioRanker {
    private val NOTICE_TOKENS = listOf(
        "addon", "telegram", "configurar", "settings", "donate", "patreon",
        "no stream", "sem fontes", "indisponivel", "indisponível",
        "configure", "rate limit", "error", "warning", "discord"
    )

    private val PORTUGUESE_TOKENS = listOf(
        "dublado", "dual", "pt-br", "ptbr", "portugues", "português", "🇧🇷", "🇵🇹"
    )

    fun isNoticeStream(stream: StremioStreamItem): Boolean {
        val hasPlayable = !stream.url.isNullOrBlank() ||
            !stream.infoHash.isNullOrBlank() ||
            !stream.externalUrl.isNullOrBlank()
        if (!hasPlayable) return true

        val text = "${stream.name} ${stream.title.orEmpty()} ${stream.description.orEmpty()}".lowercase()
        if (NOTICE_TOKENS.any { text.contains(it) } && stream.infoHash.isNullOrBlank() &&
            !(stream.url?.contains(".mp4", ignoreCase = true) == true || stream.url?.contains(".m3u8", ignoreCase = true) == true)
        ) {
            return true
        }
        return false
    }

    fun enrichAndRank(rawStreams: List<StremioStreamItem>): List<StremioStreamItem> {
        return rawStreams
            .filterNot { isNoticeStream(it) }
            .map { stream ->
                val text = "${stream.name} ${stream.title.orEmpty()} ${stream.description.orEmpty()}"
                val lower = text.lowercase()
                val quality = when {
                    lower.contains("2160p") || lower.contains("4k") || lower.contains("uhd") -> "4K"
                    lower.contains("1080p") || lower.contains("fhd") -> "1080p"
                    lower.contains("720p") -> "720p"
                    lower.contains("480p") -> "480p"
                    else -> "HD"
                }
                val isPt = PORTUGUESE_TOKENS.any { lower.contains(it) }
                val isDirect = !stream.url.isNullOrBlank() && stream.behaviorHints?.notWebReady != true
                val isTorrent = !stream.infoHash.isNullOrBlank() || (stream.url?.startsWith("magnet:") == true)
                val sizeMatch = Regex("(\\d+(?:[.,]\\d+)?)\\s*(GB|MB)", RegexOption.IGNORE_CASE).find(text)
                val sizeStr = sizeMatch?.value ?: ""
                val audio = when {
                    lower.contains("dual") -> "Dual Áudio"
                    lower.contains("dublado") || lower.contains("pt-br") -> "Dublado PT-BR"
                    lower.contains("legendado") || lower.contains("leg") -> "Legendado"
                    else -> ""
                }

                var score = 0
                if (isDirect) score += 120
                if (isPt) score += 80
                when (quality) {
                    "4K" -> score += 55
                    "1080p" -> score += 45
                    "720p" -> score += 25
                    else -> score += 10
                }
                if (lower.contains("hdr") || lower.contains("dolby")) score += 15
                if (isTorrent && !isDirect) score += 10

                stream.copy(
                    parsedQuality = quality,
                    parsedAudio = audio,
                    parsedSize = sizeStr,
                    isDirectPlayable = isDirect,
                    isTorrent = isTorrent,
                    isPortuguese = isPt,
                    rankScore = score
                )
            }
            .sortedByDescending { it.rankScore }
    }

    fun buildMagnetUri(stream: StremioStreamItem, fallbackTitle: String): String? {
        if (stream.url?.startsWith("magnet:") == true) return stream.url
        val hash = stream.infoHash?.takeIf { it.isNotBlank() } ?: return null
        val dn = java.net.URLEncoder.encode(fallbackTitle, "UTF-8")
        val trackers = listOf(
            "udp://tracker.opentrackr.org:1337/announce",
            "udp://open.stealth.si:80/announce",
            "udp://tracker.torrent.eu.org:451/announce"
        ) + stream.sources.filter { it.startsWith("tracker:") }.map { it.removePrefix("tracker:") }
        val trParams = trackers.distinct().joinToString("") {
            "&tr=" + java.net.URLEncoder.encode(it, "UTF-8")
        }
        return "magnet:?xt=urn:btih:$hash&dn=$dn$trParams"
    }
}
