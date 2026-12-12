package com.example.data.model

import androidx.annotation.Keep
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.PropertyName
import kotlinx.serialization.Serializable

@Serializable
enum class MediaType {
    movie,
    tv;

    fun asApiString(): String = if (this == movie) "movie" else "tv"
}

@Serializable
data class Genre(
    val id: Int,
    val name: String
)

@Serializable
data class CastMember(
    val id: Int,
    val name: String,
    val character: String = "",
    val profileUrl: String = ""
)

@Serializable
data class SeasonSummary(
    val id: Int = 0,
    val seasonNumber: Int,
    val name: String,
    val episodeCount: Int,
    val posterUrl: String = "",
    val airDate: String = ""
)

@Serializable
data class EpisodeInfo(
    val id: Int,
    val episodeNumber: Int,
    val seasonNumber: Int,
    val name: String,
    val overview: String = "",
    val stillUrl: String = "",
    val airDate: String = "",
    val runtime: Int? = null,
    val voteAverage: Double? = null
)

@Serializable
data class MediaAwardInfo(
    val wins: Int,
    val nominations: Int? = null,
    val ceremony: String,
    val label: String,
    val isBestOfYear: Boolean = true
)

@Serializable
data class MediaPalette(
    val fromHex: Long = 0xFF141824,
    val toHex: Long = 0xFF283044,
    val accentHex: Long = 0xFFE50914
)

@Serializable
data class MediaItem(
    val id: Int,
    val title: String,
    val originalTitle: String? = null,
    val overview: String = "",
    val posterUrl: String = "",
    val backdropUrl: String = "",
    val logoUrl: String? = null,
    val type: MediaType = MediaType.movie,
    val releaseYear: Int = 2024,
    val releaseDate: String? = null,
    val status: String? = null,
    val originalLanguage: String? = null,
    val rating: Double = 8.0,
    val runtime: String? = null,
    val maturityRating: String? = null,
    val tagline: String? = null,
    val genres: List<String> = emptyList(),
    val genreIds: List<Int> = emptyList(),
    val popularity: Double? = null,
    val imdbId: String? = null,
    val trailerKey: String? = null,
    val trailerUrl: String? = null,
    val directTrailerUrl: String? = null,
    val directorOrCreator: String? = null,
    val studios: List<String> = emptyList(),
    val cast: List<CastMember> = emptyList(),
    val seasons: List<SeasonSummary> = emptyList(),
    val numberOfSeasons: Int? = null,
    val recommendations: List<MediaItem> = emptyList(),
    val platformBadge: String? = null,
    val awardInfo: MediaAwardInfo? = null,
    val voteCount: Int = 0,
    val palette: MediaPalette? = null
)

enum class StreamingPlatformId(val rawId: String) {
    netflix("netflix"),
    hulu("hulu"),
    prime("prime"),
    apple("appletv"),
    disney("disney"),
    max("hbomax");

    companion object {
        fun fromId(raw: String): StreamingPlatformId? = entries.firstOrNull {
            it.rawId == raw || (raw == "apple" && it == apple) || (raw == "max" && it == max)
        }
    }
}

data class StreamingPlatformConfig(
    val id: StreamingPlatformId,
    val name: String,
    val tagline: String,
    val originalsHeading: String,
    val highlightsHeading: String,
    val exploreHeading: String,
    val accentColorHex: Long,
    val glowColorHex: Long,
    val pageBgColorHex: Long,
    val emblemBgColorHex: Long,
    val bannerUrl: String,
    val officialLogoUrl: String,
    val invertLogoOnDark: Boolean,
    val tmdbProviderId: String,
    val tmdbNetworkIds: String,
    val watchRegion: String
)

@Serializable
data class StremioAddon(
    val id: String,
    val name: String,
    val version: String = "1.0.0",
    val description: String = "",
    val manifestUrl: String,
    val transportUrl: String,
    val icon: String? = null,
    val isBuiltIn: Boolean = false
)

@Serializable
data class StremioBehaviorHints(
    val bingeGroup: String? = null,
    val notWebReady: Boolean = false,
    val filename: String? = null
)

@Serializable
data class StremioStreamItem(
    val name: String = "",
    val title: String? = null,
    val description: String? = null,
    val url: String? = null,
    val externalUrl: String? = null,
    val infoHash: String? = null,
    val fileIdx: Int? = null,
    val sources: List<String> = emptyList(),
    val behaviorHints: StremioBehaviorHints? = null,
    val addonName: String = "",
    val addonId: String = "",
    val parsedQuality: String = "HD",
    val parsedAudio: String = "",
    val parsedSize: String = "",
    val isDirectPlayable: Boolean = false,
    val isTorrent: Boolean = false,
    val isPortuguese: Boolean = false,
    val rankScore: Int = 0
)

@Serializable
data class PlayerPreferences(
    val volumeBoost: Float = 1f,
    val brightness: Float = 1f,
    val aspectRatioMode: String = "contain",
    val playbackSpeed: Float = 1f,
    val audioLanguage: String = "pt",
    val subtitleLanguage: String = "pt"
)

@Serializable
data class ContinueWatchingItem(
    val id: Int,
    val type: MediaType,
    val title: String,
    val posterUrl: String,
    val backdropUrl: String,
    val releaseYear: Int = 2024,
    val progressSeconds: Double = 0.0,
    val durationSeconds: Double = 0.0,
    val season: Int? = null,
    val episode: Int? = null,
    val episodeTitle: String? = null,
    val updatedAt: Long = 0L
) {
    val progressFraction: Float
        get() = if (durationSeconds > 1.0) {
            (progressSeconds / durationSeconds).toFloat().coerceIn(0f, 1f)
        } else 0f
}

@Serializable
data class TasteProfile(
    val genreWeights: Map<String, Double> = emptyMap(),
    val interactedIds: List<Int> = emptyList(),
    val updatedAt: Long = 0L
)

enum class ProfileDataUsageTier(val raw: String) {
    low("low"),
    medium("medium"),
    high("high");

    companion object {
        fun fromRaw(raw: String?): ProfileDataUsageTier =
            entries.firstOrNull { it.raw == raw } ?: high
    }
}

@Keep
@IgnoreExtraProperties
data class AllowedUserRecord(
    @DocumentId val id: String = "",
    val emailLower: String = "",
    val displayName: String? = null,
    val role: String = "member",
    val active: Boolean = true,
    val addedByUid: String = "",
    val addedByEmail: String = "",
    val createdAt: Timestamp? = null,
    val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class VipUserRecord(
    @DocumentId val id: String = "",
    val emailLower: String = "",
    val displayName: String? = null,
    val planLabel: String? = null,
    val active: Boolean = true,
    val addedByUid: String = "",
    val addedByEmail: String = "",
    val createdAt: Timestamp? = null,
    val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class UserProfile(
    @DocumentId val id: String = "",
    val ownerUid: String = "",
    val name: String = "Principal",
    val avatarId: String = "cl_furry_red",
    val avatarUrl: String? = null,
    @get:PropertyName("isKids") @PropertyName("isKids")
    val isKids: Boolean = false,
    @get:PropertyName("isLocked") @PropertyName("isLocked")
    val isLocked: Boolean = false,
    val pinHash: String? = null,
    val displayLanguage: String? = null,
    val subtitleLanguage: String? = null,
    val autoplayNextEpisode: Boolean = true,
    val autoplayPreviews: Boolean = true,
    val autoSkipIntro: Boolean = false,
    val dataUsage: String = "high",
    val createdAt: Timestamp? = null,
    val updatedAt: Timestamp? = null
) {
    val dataUsageTier: ProfileDataUsageTier
        get() = ProfileDataUsageTier.fromRaw(dataUsage)
}

data class ProfileAvatarOption(
    val id: String,
    val label: String,
    val category: String,
    val imageSrc: String,
    val accentColorHex: Long
)

data class ProfileAvatarGroup(
    val id: String,
    val title: String,
    val avatars: List<ProfileAvatarOption>
)

data class CharacterAvatarResult(
    val id: String,
    val name: String,
    val franchise: String,
    val imageUrl: String
)

data class CategoryShelfConfig(
    val id: String,
    val titleFallback: String,
    val movieGenreExpr: String,
    val tvGenreExpr: String,
    val seedGenreIds: List<Int> = emptyList(),
    val supportedScopes: Set<String> = setOf("all", "movie", "tv"),
    val tmdbSort: String = "popularity.desc",
    val tmdbExtraParams: Map<String, String> = emptyMap()
)

data class ResolvedShelf(
    val id: String,
    val title: String,
    val items: List<MediaItem>
)

sealed interface UiState<out T> {
    data object Loading : UiState<Nothing>
    data class Success<T>(val data: T) : UiState<T>
    data class Error(val message: String, val isRecoverable: Boolean = true) : UiState<Nothing>
}

enum class MainNavTab {
    home,
    movies,
    series,
    mylist,
    search
}

enum class AccessGateState {
    Loading,
    SignedOut,
    Authorized,
    Denied
}
