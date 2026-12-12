package com.example.domain.util

import com.example.data.model.MediaItem

object KidsFilter {
    private val BLOCKED_GENRE_IDS = setOf(27, 53, 80, 10752, 9648)
    private val KIDS_ALLOWED_GENRE_IDS = setOf(16, 10751, 10762)
    private val BLOCKED_CERTIFICATIONS = setOf(
        "R", "NC-17", "TV-MA", "TV-14", "16", "18", "14"
    )
    private val KIDS_SAFE_CERTIFICATIONS = setOf(
        "L", "AL", "G", "PG", "TV-Y", "TV-Y7", "TV-G", "0", "6", "10", "12"
    )

    private val BLOCKED_GENRE_KEYWORDS = listOf(
        "terror", "horror", "crime", "suspense", "thriller", "guerra",
        "war", "adulto", "adult", "erotic", "slasher", "mistério", "mystery"
    )

    private val KIDS_FRIENDLY_KEYWORDS = listOf(
        "animacao", "animação", "animation", "familia", "família", "family",
        "infantil", "kids", "crianca", "criança", "children", "desenho",
        "pixar", "disney", "dreamworks", "natal", "christmas", "santa", "grinch", "klaus"
    )

    private val BLOCKED_TMDB_IDS = setOf(
        1396, 1399, 155, 872585, 496243, 95396, 335984, 94997, 1429,
        550, 1100782, 419430, 603692, 238, 680, 60574, 1398, 70523,
        136315, 94605, 119051, 87108, 76331, 60059, 1402, 71446, 85552,
        110316, 13916, 475557, 414906, 76479, 106379, 108978, 95557,
        93405, 42009, 69740, 69478, 593643, 792307, 194764, 46648, 60625
    )

    fun isItemAllowedForKids(item: MediaItem): Boolean {
        if (BLOCKED_TMDB_IDS.contains(item.id)) return false

        val cert = item.maturityRating?.trim()?.uppercase().orEmpty()
        if (cert.isNotEmpty() && BLOCKED_CERTIFICATIONS.contains(cert)) return false

        if (item.genreIds.any { BLOCKED_GENRE_IDS.contains(it) }) return false

        val normalizedGenres = item.genres.joinToString(" ") { MediaUtils.normalizeText(it) }
        if (BLOCKED_GENRE_KEYWORDS.any { normalizedGenres.contains(MediaUtils.normalizeText(it)) }) {
            return false
        }

        val hasKidsGenreId = item.genreIds.any { KIDS_ALLOWED_GENRE_IDS.contains(it) }
        val normalizedMeta = MediaUtils.normalizeText(
            "${item.title} ${item.originalTitle.orEmpty()} ${item.overview} ${item.genres.joinToString(" ")}"
        )
        val hasKidsKeyword = KIDS_FRIENDLY_KEYWORDS.any { normalizedMeta.contains(MediaUtils.normalizeText(it)) }
        val hasSafeCert = cert.isNotEmpty() && KIDS_SAFE_CERTIFICATIONS.contains(cert)

        return hasKidsGenreId || hasKidsKeyword || hasSafeCert
    }

    fun filterCatalogForKids(items: List<MediaItem>): List<MediaItem> =
        items.filter { isItemAllowedForKids(it) }
}
