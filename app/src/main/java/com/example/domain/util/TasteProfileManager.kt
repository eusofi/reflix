package com.example.domain.util

import com.example.data.model.MediaItem
import com.example.data.model.TasteProfile

object TasteProfileManager {
    private val GENRE_ID_TO_NAME: Map<Int, String> = mapOf(
        28 to "Ação",
        12 to "Aventura",
        16 to "Animação",
        35 to "Comédia",
        80 to "Crime",
        18 to "Drama",
        10751 to "Família",
        14 to "Fantasia",
        27 to "Terror",
        9648 to "Mistério",
        10749 to "Romance",
        878 to "Ficção Científica",
        53 to "Suspense",
        10759 to "Ação e Aventura",
        10765 to "Ficção Científica e Fantasia"
    )

    fun extractGenres(item: MediaItem): List<String> {
        val fromNames = item.genres.map { it.trim() }.filter { it.isNotEmpty() }
        if (fromNames.isNotEmpty()) return fromNames
        return item.genreIds.mapNotNull { GENRE_ID_TO_NAME[it] }
    }

    fun recordInteraction(
        current: TasteProfile,
        item: MediaItem,
        weight: Double
    ): TasteProfile {
        val genres = extractGenres(item)
        if (genres.isEmpty()) return current
        val nextWeights = current.genreWeights.toMutableMap()
        genres.forEach { genre ->
            nextWeights[genre] = (nextWeights[genre] ?: 0.0) + weight
        }
        val nextIds = (listOf(item.id) + current.interactedIds.filter { it != item.id }).take(50)
        return TasteProfile(
            genreWeights = nextWeights,
            interactedIds = nextIds,
            updatedAt = System.currentTimeMillis()
        )
    }

    fun getTopFavoriteGenre(profile: TasteProfile): String? =
        profile.genreWeights.entries.maxByOrNull { it.value }?.takeIf { it.value > 0.0 }?.key

    fun scoreItemsForTaste(
        items: List<MediaItem>,
        profile: TasteProfile,
        limit: Int = 20
    ): List<MediaItem> {
        if (profile.genreWeights.isEmpty()) return emptyList()
        return items
            .map { item ->
                val genres = extractGenres(item)
                val genreScore = genres.sumOf { profile.genreWeights[it] ?: 0.0 }
                val ratingBonus = item.rating * 0.25
                item to (genreScore + ratingBonus)
            }
            .filter { it.second > 0.0 }
            .sortedByDescending { it.second }
            .map { it.first }
            .take(limit)
    }
}
