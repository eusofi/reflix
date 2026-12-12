package com.example.domain.util

import com.example.data.model.MediaItem
import com.example.data.model.MediaType
import java.text.Normalizer

object MediaUtils {
    fun getMediaKey(item: MediaItem): String = "${item.type.asApiString()}:${item.id}"
    fun getMediaKey(type: MediaType, id: Int): String = "${type.asApiString()}:$id"

    fun normalizeText(input: String): String {
        val decomposed = Normalizer.normalize(input.lowercase(), Normalizer.Form.NFD)
        return decomposed.replace(Regex("\\p{InCombiningDiacriticalMarks}+"), "").trim()
    }

    /**
     * Resolves bundled assets (/src/assets/images/..., /assets/...) into Coil-loadable
     * file:///android_asset/assets/... URIs while passing through remote HTTPS URLs unchanged.
     */
    fun resolveAssetModel(rawUrl: String?): Any? {
        if (rawUrl.isNullOrBlank()) return null
        val trimmed = rawUrl.trim()
        return when {
            trimmed.startsWith("http://") || trimmed.startsWith("https://") -> trimmed
            trimmed.startsWith("file:///android_asset/") -> trimmed
            trimmed.startsWith("/src/assets/images/") -> {
                val fileName = trimmed.removePrefix("/src/assets/images/")
                "file:///android_asset/assets/images/$fileName"
            }
            trimmed.startsWith("/assets/") -> {
                val rel = trimmed.removePrefix("/")
                "file:///android_asset/$rel"
            }
            trimmed.startsWith("assets/") -> "file:///android_asset/$trimmed"
            else -> trimmed
        }
    }

    fun getPosterModel(item: MediaItem): Any? =
        resolveAssetModel(item.posterUrl.ifBlank { item.backdropUrl })

    fun getBackdropModel(item: MediaItem): Any? =
        resolveAssetModel(item.backdropUrl.ifBlank { item.posterUrl })

    fun getRatingText(item: MediaItem): String =
        if (item.rating > 0.0) String.format("%.1f", item.rating) else "8.0"

    fun mergeCatalogUnique(primary: List<MediaItem>, secondary: List<MediaItem>): List<MediaItem> {
        val seen = HashSet<String>()
        val result = ArrayList<MediaItem>(primary.size + secondary.size)
        for (item in primary + secondary) {
            val key = getMediaKey(item)
            if (seen.add(key)) {
                result.add(item)
            }
        }
        return result
    }
}
