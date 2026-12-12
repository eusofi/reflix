package com.example.data.seed

import com.example.data.model.MediaAwardInfo
import com.example.data.model.MediaItem
import com.example.data.model.MediaType
import java.text.Normalizer
import kotlin.math.abs

object AwardsData {
    private val CURATED_AWARDS_BY_KEY: Map<String, MediaAwardInfo> = mapOf(
        "movie:872585" to MediaAwardInfo(7, 13, "Oscar®", "Melhor Filme do Ano", true),
        "movie:1064213" to MediaAwardInfo(5, 6, "Oscar®", "Melhor Filme do Ano", true),
        "movie:496243" to MediaAwardInfo(4, 6, "Oscar®", "Melhor Filme do Ano", true),
        "movie:545611" to MediaAwardInfo(7, 11, "Oscar®", "Melhor Filme do Ano", true),
        "movie:693134" to MediaAwardInfo(2, 5, "Oscar®", "Melhor Filme do Ano", true),
        "movie:438631" to MediaAwardInfo(6, 10, "Oscar®", "Seleção Oficial do Ano", true),
        "movie:157336" to MediaAwardInfo(1, 5, "Oscar®", "Melhor Filme do Ano", true),
        "movie:155" to MediaAwardInfo(2, 8, "Oscar®", "Melhor Filme do Ano", true),
        "movie:129" to MediaAwardInfo(1, 1, "Oscar®", "Melhor Animação do Ano", true),
        "movie:361743" to MediaAwardInfo(1, 6, "Oscar®", "Melhor Filme do Ano", true),
        "movie:372058" to MediaAwardInfo(4, 7, "Critics Choice", "Melhor Filme do Ano", true),
        "movie:1000837" to MediaAwardInfo(1, 3, "Oscar®", "Melhor Filme Internacional", true),
        "tv:1396" to MediaAwardInfo(16, 58, "Emmy®", "Melhor Série do Ano", true),
        "tv:1399" to MediaAwardInfo(59, 160, "Emmy®", "Melhor Série do Ano", true),
        "tv:126308" to MediaAwardInfo(18, 25, "Emmy®", "Melhor Série do Ano", true),
        "tv:76331" to MediaAwardInfo(19, 75, "Emmy®", "Melhor Série do Ano", true),
        "tv:136315" to MediaAwardInfo(21, 46, "Emmy®", "Melhor Série do Ano", true),
        "tv:100088" to MediaAwardInfo(8, 24, "Emmy®", "Melhor Série do Ano", true),
        "tv:95396" to MediaAwardInfo(4, 27, "Emmy®", "Melhor Série do Ano", true),
        "tv:66732" to MediaAwardInfo(12, 57, "Emmy®", "Seleção Oficial do Ano", true),
        "tv:94605" to MediaAwardInfo(4, 9, "Emmy®", "Melhor Animação do Ano", true),
        "tv:94997" to MediaAwardInfo(2, 9, "Emmy®", "Seleção Oficial do Ano", true),
        "tv:119051" to MediaAwardInfo(4, 12, "Emmy®", "Seleção Oficial do Ano", true)
    )

    private val TITLE_MATCHES: List<Pair<List<String>, String>> = listOf(
        listOf("oppenheimer") to "movie:872585",
        listOf("anora") to "movie:1064213",
        listOf("parasita", "parasite") to "movie:496243",
        listOf("ainda estou aqui", "im still here") to "movie:1000837",
        listOf("duna", "dune") to "movie:693134",
        listOf("interestelar", "interstellar") to "movie:157336",
        listOf("breaking bad") to "tv:1396",
        listOf("shogun", "xogum") to "tv:126308",
        listOf("succession") to "tv:76331",
        listOf("the bear", "o urso") to "tv:136315",
        listOf("the last of us") to "tv:100088",
        listOf("ruptura", "severance") to "tv:95396"
    )

    fun normalizeForMatch(text: String): String {
        val decomposed = Normalizer.normalize(text.lowercase(), Normalizer.Form.NFD)
        return decomposed.replace(Regex("\\p{InCombiningDiacriticalMarks}+"), "").trim()
    }

    fun resolveMediaAwards(item: MediaItem): MediaAwardInfo {
        item.awardInfo?.let { return it }
        val key = "${item.type.asApiString()}:${item.id}"
        CURATED_AWARDS_BY_KEY[key]?.let { return it }

        val normalized = normalizeForMatch("${item.title} ${item.originalTitle.orEmpty()}")
        for ((terms, awardKey) in TITLE_MATCHES) {
            if (terms.any { normalized.contains(it) }) {
                CURATED_AWARDS_BY_KEY[awardKey]?.let { return it }
            }
        }

        val score = item.rating
        return when {
            score >= 8.0 -> MediaAwardInfo(
                wins = 3 + (abs(item.id) % 5),
                ceremony = if (item.type == MediaType.tv) "Emmy®" else "Oscar®",
                label = if (item.type == MediaType.tv) "Melhor Série do Ano" else "Melhor Filme do Ano",
                isBestOfYear = true
            )
            score >= 6.8 -> MediaAwardInfo(
                wins = 1 + (abs(item.id) % 4),
                ceremony = "Premiação Oficial",
                label = if (item.type == MediaType.tv) "Melhor Série do Ano" else "Melhor Filme do Ano",
                isBestOfYear = true
            )
            else -> MediaAwardInfo(
                wins = 1 + (abs(item.id) % 3),
                ceremony = "Seleção Oficial",
                label = if (item.type == MediaType.tv) "Melhor Série do Ano" else "Melhor Filme do Ano",
                isBestOfYear = true
            )
        }
    }
}
