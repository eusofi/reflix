package com.example.domain.util

import com.example.data.model.ContinueWatchingItem
import com.example.data.model.MediaItem

object ContinueWatchingManager {
    fun upsertProgress(
        current: List<ContinueWatchingItem>,
        item: MediaItem,
        progressSeconds: Double,
        durationSeconds: Double,
        season: Int? = null,
        episode: Int? = null,
        episodeTitle: String? = null
    ): List<ContinueWatchingItem> {
        if (durationSeconds > 30.0 && (progressSeconds / durationSeconds) >= 0.95) {
            return removeEntry(current, item.id, item.type.asApiString())
        }
        val entry = ContinueWatchingItem(
            id = item.id,
            type = item.type,
            title = item.title,
            posterUrl = item.posterUrl,
            backdropUrl = item.backdropUrl.ifBlank { item.posterUrl },
            releaseYear = item.releaseYear,
            progressSeconds = progressSeconds,
            durationSeconds = durationSeconds,
            season = season,
            episode = episode,
            episodeTitle = episodeTitle,
            updatedAt = System.currentTimeMillis()
        )
        val filtered = current.filterNot { it.id == item.id && it.type == item.type }
        return (listOf(entry) + filtered).take(24)
    }

    fun removeEntry(
        current: List<ContinueWatchingItem>,
        id: Int,
        mediaType: String
    ): List<ContinueWatchingItem> =
        current.filterNot { it.id == id && it.type.asApiString() == mediaType }
}
