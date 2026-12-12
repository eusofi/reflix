package com.example.data.remote

import android.util.Log
import com.example.BuildConfig
import com.example.data.model.CastMember
import com.example.data.model.CategoryShelfConfig
import com.example.data.model.EpisodeInfo
import com.example.data.model.Genre
import com.example.data.model.MediaItem
import com.example.data.model.MediaPalette
import com.example.data.model.MediaType
import com.example.data.model.ResolvedShelf
import com.example.data.model.SeasonSummary
import com.example.data.model.StreamingPlatformConfig
import com.example.data.seed.AwardsData
import com.example.data.seed.CatalogCategoriesData
import com.example.data.seed.CatalogSeedData
import com.example.data.seed.StreamingPlatformsData
import com.example.data.seed.TranslationsData
import com.example.domain.util.KidsFilter
import com.example.domain.util.MediaUtils
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.OkHttpClient
import okhttp3.Request
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit

data class PlatformShowcaseData(
    val platform: StreamingPlatformConfig,
    val originals: List<MediaItem>,
    val highlights: List<MediaItem>,
    val explore: List<MediaItem>,
    val fromTmdb: Boolean
)

data class MediaDetailsResult(
    val item: MediaItem,
    val youMightAlsoLike: List<MediaItem>,
    val trendingNow: List<MediaItem>,
    val fromTmdb: Boolean
)

class TmdbApiClient(
    private val httpClient: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(8, TimeUnit.SECONDS)
        .readTimeout(10, TimeUnit.SECONDS)
        .build()
) {
    private val json = Json { ignoreUnknownKeys = true }

    private data class CacheEntry<T>(val expiresAt: Long, val value: T)

    private val logoCache = ConcurrentHashMap<String, String?>()
    private val shelvesCache = ConcurrentHashMap<String, CacheEntry<List<ResolvedShelf>>>()
    private val recsCache = ConcurrentHashMap<String, CacheEntry<List<MediaItem>>>()
    private val platformCache = ConcurrentHashMap<String, CacheEntry<PlatformShowcaseData>>()
    private val top10Cache = ConcurrentHashMap<String, CacheEntry<List<MediaItem>>>()

    companion object {
        private const val TAG = "TmdbApiClient"
        private const val TMDB_BASE = "https://api.themoviedb.org/3"
        private const val TMDB_POSTER_BASE = "https://image.tmdb.org/t/p/w500"
        private const val TMDB_BACKDROP_BASE = "https://image.tmdb.org/t/p/w1280"
        private const val TMDB_PROFILE_BASE = "https://image.tmdb.org/t/p/w185"
        private const val CACHE_TTL_MS = 10 * 60 * 1000L

        val CURATED_TRAILER_KEYS: Map<String, String> = mapOf(
            "movie:693134" to "Way9Dexny3w",
            "movie:872585" to "uYPbbksJxIg",
            "movie:157336" to "zSWdZVtXT7E",
            "movie:155" to "EXeTwQWrcwY",
            "movie:496243" to "5xH0HfJHsaY",
            "movie:545611" to "wxN1T1uxQ2g",
            "movie:129" to "ByXuk9QqQkk",
            "movie:361743" to "giXco2jaZ_4",
            "movie:1064213" to "GuPkf0-3vE0",
            "tv:1396" to "HhesaQXLuRY",
            "tv:1399" to "KPLWWIOCOOQ",
            "tv:126308" to "yAN5uspO_hk",
            "tv:100088" to "uLtkt8BonwM",
            "tv:95396" to "xEQP4VVuyrY",
            "tv:66732" to "b9EkMc79ZSU",
            "tv:94605" to "fXmAurh012s",
            "tv:136315" to "yBdaj5pI00E"
        )
    }

    private fun resolveToken(): Pair<Boolean, String> {
        var raw = BuildConfig.TMDB_API_KEY.trim().trim('"', '\'')
        if (raw.isEmpty() || raw.startsWith("MY_") || raw == "TMDB_API_KEY_DEFAULT_VALUE") return false to ""
        if (raw.lowercase().startsWith("bearer ")) {
            raw = raw.drop(7).trim()
        }
        val isBearer = raw.startsWith("eyJ") || (raw.contains('.') && raw.length > 45)
        return isBearer to raw
    }

    fun hasTmdbConfig(): Boolean = resolveToken().second.isNotEmpty()

    private suspend fun getTmdbJson(
        endpoint: String,
        params: Map<String, String> = emptyMap(),
        lang: String = TranslationsData.DEFAULT_LANGUAGE
    ): JsonObject = withContext(Dispatchers.IO) {
        val (isBearer, token) = resolveToken()
        if (token.isEmpty()) throw IllegalStateException("TMDB_API_KEY not configured")

        val urlBuilder = ("$TMDB_BASE$endpoint").toHttpUrl().newBuilder()
        urlBuilder.addQueryParameter("language", TranslationsData.normalizeLanguageCode(lang))
        params.forEach { (k, v) -> urlBuilder.addQueryParameter(k, v) }
        if (!isBearer) {
            urlBuilder.addQueryParameter("api_key", token)
        }

        val reqBuilder = Request.Builder()
            .url(urlBuilder.build())
            .header("Accept", "application/json")
        if (isBearer) {
            reqBuilder.header("Authorization", "Bearer $token")
        }

        httpClient.newCall(reqBuilder.build()).execute().use { response ->
            if (!response.isSuccessful) {
                throw IllegalStateException("TMDB HTTP ${response.code}")
            }
            val body = response.body?.string() ?: "{}"
            json.parseToJsonElement(body).jsonObject
        }
    }

    suspend fun fetchGenres(lang: String): List<Genre> {
        val normLang = TranslationsData.normalizeLanguageCode(lang)
        val t = TranslationsData.getTranslations(normLang)
        if (!hasTmdbConfig()) {
            return CatalogSeedData.PORTUGUESE_GENRES.map { g ->
                g.copy(name = t.genres[g.id] ?: g.name)
            }
        }
        return try {
            coroutineScope {
                val mDef = async { getTmdbJson("/genre/movie/list", emptyMap(), normLang) }
                val tDef = async { getTmdbJson("/genre/tv/list", emptyMap(), normLang) }
                val mObj = mDef.await()
                val tObj = tDef.await()
                val merged = linkedMapOf<Int, String>()
                listOf(mObj["genres"]?.jsonArray, tObj["genres"]?.jsonArray).forEach { arr ->
                    arr?.forEach { el ->
                        val o = el.jsonObject
                        val id = o["id"]?.jsonPrimitive?.intOrNull
                        val name = o["name"]?.jsonPrimitive?.content
                        if (id != null && !name.isNullOrBlank() && !merged.containsKey(id)) {
                            merged[id] = name
                        }
                    }
                }
                merged.entries.take(12).map { Genre(it.key, it.value) }
            }
        } catch (e: Exception) {
            Log.w(TAG, "fetchGenres fallback: ${e.message}")
            CatalogSeedData.PORTUGUESE_GENRES.map { g ->
                g.copy(name = t.genres[g.id] ?: g.name)
            }
        }
    }

    suspend fun fetchTop10(
        type: String,
        isKids: Boolean,
        lang: String
    ): List<MediaItem> {
        val normLang = TranslationsData.normalizeLanguageCode(lang)
        val cleanType = if (type == "movie" || type == "tv") type else "all"
        val cacheKey = "$cleanType:$normLang:$isKids"
        top10Cache[cacheKey]?.takeIf { it.expiresAt > System.currentTimeMillis() }?.let {
            return it.value
        }

        if (hasTmdbConfig()) {
            try {
                var rawItems: List<MediaItem> = if (isKids) {
                    when (cleanType) {
                        "movie" -> {
                            val res = getTmdbJson("/discover/movie", kidsMovieParams(minVotes = 100), normLang)
                            KidsFilter.filterCatalogForKids(
                                parseResultsList(res["results"]?.jsonArray, MediaType.movie, normLang)
                            ).take(10)
                        }
                        "tv" -> {
                            val res = getTmdbJson("/discover/tv", kidsTvParams(minVotes = 40), normLang)
                            KidsFilter.filterCatalogForKids(
                                parseResultsList(res["results"]?.jsonArray, MediaType.tv, normLang)
                            ).take(10)
                        }
                        else -> coroutineScope {
                            val dm = async { runCatching { getTmdbJson("/discover/movie", kidsMovieParams(minVotes = 100), normLang) }.getOrNull() }
                            val dt = async { runCatching { getTmdbJson("/discover/tv", kidsTvParams(minVotes = 40), normLang) }.getOrNull() }
                            val m = KidsFilter.filterCatalogForKids(parseResultsList(dm.await()?.get("results")?.jsonArray, MediaType.movie, normLang))
                            val t = KidsFilter.filterCatalogForKids(parseResultsList(dt.await()?.get("results")?.jsonArray, MediaType.tv, normLang))
                            interleaveLists(m, t, 10)
                        }
                    }
                } else {
                    val res = getTmdbJson("/trending/$cleanType/day", mapOf("page" to "1"), normLang)
                    val fallbackType = when (cleanType) {
                        "movie" -> MediaType.movie
                        "tv" -> MediaType.tv
                        else -> null
                    }
                    res["results"]?.jsonArray.orEmpty()
                        .mapNotNull { el ->
                            val o = el.jsonObject
                            val mt = o["media_type"]?.jsonPrimitive?.content
                            if (mt != "movie" && mt != "tv" && fallbackType == null) null
                            else mapRawItem(o, fallbackType, normLang)
                        }
                        .take(10)
                }

                if (rawItems.isNotEmpty()) {
                    rawItems = enrichWithLogos(rawItems, rawItems.size, normLang).map { item ->
                        item.copy(
                            backdropUrl = upgradeBackdropToOriginal(item.backdropUrl),
                            awardInfo = AwardsData.resolveMediaAwards(item)
                        )
                    }
                    top10Cache[cacheKey] = CacheEntry(System.currentTimeMillis() + CACHE_TTL_MS, rawItems)
                    return rawItems
                }
            } catch (e: Exception) {
                Log.w(TAG, "fetchTop10 TMDB failed: ${e.message}")
            }
        }

        val pool = if (isKids) KidsFilter.filterCatalogForKids(CatalogSeedData.CURATED_CATALOG) else CatalogSeedData.CURATED_CATALOG
        val filtered = when (cleanType) {
            "movie" -> pool.filter { it.type == MediaType.movie }
            "tv" -> pool.filter { it.type == MediaType.tv }
            else -> pool
        }
        return filtered.sortedByDescending { it.rating }.take(10).map {
            it.copy(awardInfo = AwardsData.resolveMediaAwards(it))
        }
    }

    suspend fun fetchCatalog(
        category: String,
        query: String,
        genreId: Int?,
        page: Int,
        isKids: Boolean,
        lang: String
    ): Pair<List<MediaItem>, Int> {
        val normLang = TranslationsData.normalizeLanguageCode(lang)
        val trimmedQuery = query.trim()

        if (hasTmdbConfig()) {
            try {
                if (trimmedQuery.isNotEmpty()) {
                    val endpoint = when (category) {
                        "movie" -> "/search/movie"
                        "tv" -> "/search/tv"
                        else -> "/search/multi"
                    }
                    val fallbackType = when (category) {
                        "movie" -> MediaType.movie
                        "tv" -> MediaType.tv
                        else -> null
                    }
                    val params = buildMap<String, String> {
                        put("query", trimmedQuery)
                        put("page", page.toString())
                        if (isKids) put("include_adult", "false")
                    }
                    val data = getTmdbJson(endpoint, params, normLang)
                    val mapped = data["results"]?.jsonArray.orEmpty().mapNotNull { el ->
                        val o = el.jsonObject
                        val mt = o["media_type"]?.jsonPrimitive?.content
                        if (mt != "movie" && mt != "tv" && fallbackType == null) null
                        else mapRawItem(o, fallbackType, normLang)
                    }
                    val items = if (isKids) KidsFilter.filterCatalogForKids(mapped) else mapped
                    val totalPages = (data["total_pages"]?.jsonPrimitive?.intOrNull ?: 1).coerceIn(1, 20)
                    return items to totalPages
                }

                if (isKids) {
                    val gMovie = if (genreId != null && genreId > 0) "$genreId,16|10751" else "16|10751"
                    val gTv = if (genreId != null && genreId > 0) "$genreId,16|10751|10762" else "16|10751|10762"
                    if (category == "movie") {
                        val data = getTmdbJson("/discover/movie", kidsMovieParams(withGenres = gMovie, page = page), normLang)
                        val items = KidsFilter.filterCatalogForKids(parseResultsList(data["results"]?.jsonArray, MediaType.movie, normLang))
                        val tp = (data["total_pages"]?.jsonPrimitive?.intOrNull ?: 1).coerceIn(1, 20)
                        if (items.isNotEmpty()) return items to tp
                    } else if (category == "tv") {
                        val data = getTmdbJson("/discover/tv", kidsTvParams(withGenres = gTv, page = page), normLang)
                        val items = KidsFilter.filterCatalogForKids(parseResultsList(data["results"]?.jsonArray, MediaType.tv, normLang))
                        val tp = (data["total_pages"]?.jsonPrimitive?.intOrNull ?: 1).coerceIn(1, 20)
                        if (items.isNotEmpty()) return items to tp
                    } else {
                        val (mItems, tItems, tp) = coroutineScope {
                            val dm = async { runCatching { getTmdbJson("/discover/movie", kidsMovieParams(withGenres = gMovie, minVotes = 60, page = page), normLang) }.getOrNull() }
                            val dt = async { runCatching { getTmdbJson("/discover/tv", kidsTvParams(withGenres = gTv, minVotes = 30, page = page), normLang) }.getOrNull() }
                            val mObj = dm.await()
                            val tObj = dt.await()
                            val m = KidsFilter.filterCatalogForKids(parseResultsList(mObj?.get("results")?.jsonArray, MediaType.movie, normLang))
                            val t = KidsFilter.filterCatalogForKids(parseResultsList(tObj?.get("results")?.jsonArray, MediaType.tv, normLang))
                            val maxTp = maxOf(
                                mObj?.get("total_pages")?.jsonPrimitive?.intOrNull ?: 1,
                                tObj?.get("total_pages")?.jsonPrimitive?.intOrNull ?: 1
                            ).coerceIn(1, 20)
                            Triple(m, t, maxTp)
                        }
                        var items = interleaveLists(mItems, tItems, 24)
                        if (items.isNotEmpty() && page == 1) {
                            items = enrichWithLogos(items, minOf(10, items.size), normLang)
                        }
                        if (items.isNotEmpty()) return items to tp
                    }
                }

                if (genreId != null && genreId > 0) {
                    if (category == "movie" || category == "tv") {
                        val forced = if (category == "tv") MediaType.tv else MediaType.movie
                        val data = getTmdbJson(
                            "/discover/$category",
                            mapOf("with_genres" to genreId.toString(), "sort_by" to "popularity.desc", "page" to page.toString()),
                            normLang
                        )
                        val items = parseResultsList(data["results"]?.jsonArray, forced, normLang)
                        val tp = (data["total_pages"]?.jsonPrimitive?.intOrNull ?: 1).coerceIn(1, 20)
                        return items to tp
                    } else {
                        return coroutineScope {
                            val dm = async { getTmdbJson("/discover/movie", mapOf("with_genres" to genreId.toString(), "sort_by" to "popularity.desc", "page" to page.toString()), normLang) }
                            val dt = async { getTmdbJson("/discover/tv", mapOf("with_genres" to genreId.toString(), "sort_by" to "popularity.desc", "page" to page.toString()), normLang) }
                            val mObj = dm.await()
                            val tObj = dt.await()
                            val m = parseResultsList(mObj["results"]?.jsonArray, MediaType.movie, normLang)
                            val t = parseResultsList(tObj["results"]?.jsonArray, MediaType.tv, normLang)
                            val tp = maxOf(
                                mObj["total_pages"]?.jsonPrimitive?.intOrNull ?: 1,
                                tObj["total_pages"]?.jsonPrimitive?.intOrNull ?: 1
                            ).coerceIn(1, 20)
                            interleaveLists(m, t, 40) to tp
                        }
                    }
                }

                when (category) {
                    "movie" -> {
                        val data = getTmdbJson("/movie/popular", mapOf("page" to page.toString()), normLang)
                        val items = parseResultsList(data["results"]?.jsonArray, MediaType.movie, normLang)
                        val tp = (data["total_pages"]?.jsonPrimitive?.intOrNull ?: 1).coerceIn(1, 20)
                        return items to tp
                    }
                    "tv" -> {
                        val data = getTmdbJson("/tv/popular", mapOf("page" to page.toString()), normLang)
                        val items = parseResultsList(data["results"]?.jsonArray, MediaType.tv, normLang)
                        val tp = (data["total_pages"]?.jsonPrimitive?.intOrNull ?: 1).coerceIn(1, 20)
                        return items to tp
                    }
                    else -> {
                        val endpoint = if (category == "trending") "/trending/all/week" else "/trending/all/day"
                        val data = getTmdbJson(endpoint, mapOf("page" to page.toString()), normLang)
                        var items = data["results"]?.jsonArray.orEmpty().mapNotNull { el ->
                            val o = el.jsonObject
                            val mt = o["media_type"]?.jsonPrimitive?.content
                            if (mt != "movie" && mt != "tv") null else mapRawItem(o, null, normLang)
                        }
                        if (category == "home" && page == 1 && items.isNotEmpty()) {
                            items = enrichWithLogos(items, minOf(12, items.size), normLang)
                        }
                        val tp = (data["total_pages"]?.jsonPrimitive?.intOrNull ?: 1).coerceIn(1, 20)
                        return items to tp
                    }
                }
            } catch (e: Exception) {
                Log.w(TAG, "fetchCatalog TMDB fallback: ${e.message}")
            }
        }

        var pool = if (isKids) KidsFilter.filterCatalogForKids(CatalogSeedData.CURATED_CATALOG) else CatalogSeedData.CURATED_CATALOG
        if (category == "movie") pool = pool.filter { it.type == MediaType.movie }
        else if (category == "tv") pool = pool.filter { it.type == MediaType.tv }
        if (genreId != null && genreId > 0) pool = pool.filter { it.genreIds.contains(genreId) }
        if (trimmedQuery.isNotEmpty()) {
            val normQ = MediaUtils.normalizeText(trimmedQuery)
            pool = pool.filter { item ->
                val hay = MediaUtils.normalizeText("${item.title} ${item.originalTitle.orEmpty()} ${item.genres.joinToString(" ")} ${item.overview}")
                hay.contains(normQ)
            }
        }
        if (category == "trending" && trimmedQuery.isEmpty() && (genreId == null || genreId <= 0)) {
            pool = pool.sortedByDescending { it.rating }
        }
        return pool.map { it.copy(awardInfo = AwardsData.resolveMediaAwards(it)) } to 1
    }

    suspend fun fetchCategoryShelves(
        scope: String,
        isKids: Boolean,
        lang: String
    ): List<ResolvedShelf> {
        val normLang = TranslationsData.normalizeLanguageCode(lang)
        val cleanScope = if (scope == "movie" || scope == "tv") scope else "all"
        val cacheKey = "$cleanScope:$normLang:$isKids"
        shelvesCache[cacheKey]?.takeIf { it.expiresAt > System.currentTimeMillis() }?.let {
            return it.value
        }

        val translations = TranslationsData.getTranslations(normLang)
        val hiddenForKids = setOf("terror-misterio", "crime-suspense", "misterio-investigacao", "romance", "aclamados-critica")
        val seedPool = if (isKids) KidsFilter.filterCatalogForKids(CatalogSeedData.CURATED_CATALOG) else CatalogSeedData.CURATED_CATALOG
        val configs = CatalogCategoriesData.PORTUGUESE_CATEGORY_SHELVES.filter { cfg ->
            cfg.supportedScopes.contains(cleanScope) && (!isKids || !hiddenForKids.contains(cfg.id))
        }

        val seedShelves = configs.map { cfg ->
            val title = translations.categories[cfg.id] ?: cfg.titleFallback
            val matched = seedPool.filter { item ->
                val typeOk = when (cleanScope) {
                    "movie" -> item.type == MediaType.movie
                    "tv" -> item.type == MediaType.tv
                    else -> true
                }
                if (!typeOk) return@filter false
                when (cfg.id) {
                    "filmes-de-natal" -> CatalogCategoriesData.CHRISTMAS_MOVIE_TMDB_IDS.contains(item.id) || item.genreIds.any { it == 10751 || it == 16 }
                    "espetaculos-de-natal" -> CatalogCategoriesData.CHRISTMAS_TV_TMDB_IDS.contains(item.id) || item.genreIds.any { it == 10751 || it == 35 }
                    else -> item.genreIds.any { cfg.seedGenreIds.contains(it) }
                }
            }.ifEmpty { seedPool.take(12) }
            ResolvedShelf(cfg.id, title, matched.take(22))
        }

        if (hasTmdbConfig()) {
            try {
                val rawShelves = coroutineScope {
                    configs.mapIndexed { idx, cfg ->
                        async {
                            val title = translations.categories[cfg.id] ?: cfg.titleFallback
                            val seedMatch = seedShelves.getOrNull(idx)?.items.orEmpty()
                            val supportsMovie = cfg.supportedScopes.contains("movie")
                            val supportsTv = cfg.supportedScopes.contains("tv")
                            val items = when {
                                cfg.id == "filmes-de-natal" -> {
                                    discoverCandidates(MediaType.movie, mapOf("with_keywords" to "207317", "vote_count.gte" to "120", "sort_by" to "popularity.desc"), isKids, normLang)
                                }
                                cfg.id == "espetaculos-de-natal" -> {
                                    discoverCandidates(MediaType.tv, mapOf("with_keywords" to "207317", "without_genres" to "10763,10764,10767", "vote_count.gte" to "20", "sort_by" to "popularity.desc"), isKids, normLang)
                                }
                                cleanScope == "movie" || (supportsMovie && !supportsTv) -> {
                                    val mParams = buildMap {
                                        put("with_genres", cfg.movieGenreExpr)
                                        put("vote_count.gte", if (isKids) "40" else "120")
                                        put("sort_by", cfg.tmdbSort)
                                        putAll(cfg.tmdbExtraParams)
                                    }
                                    discoverCandidates(MediaType.movie, mParams, isKids, normLang)
                                }
                                cleanScope == "tv" || (supportsTv && !supportsMovie) -> {
                                    val tvSort = if (cfg.tmdbSort == "primary_release_date.desc") "first_air_date.desc" else cfg.tmdbSort
                                    val tParams = buildMap {
                                        put("with_genres", cfg.tvGenreExpr)
                                        put("without_genres", "10763,10764,10767")
                                        put("vote_count.gte", if (isKids) "25" else "100")
                                        put("sort_by", tvSort)
                                        putAll(cfg.tmdbExtraParams)
                                    }
                                    discoverCandidates(MediaType.tv, tParams, isKids, normLang)
                                }
                                else -> {
                                    val mDef = async {
                                        discoverCandidates(MediaType.movie, buildMap {
                                            put("with_genres", cfg.movieGenreExpr)
                                            put("vote_count.gte", if (isKids) "40" else "120")
                                            put("sort_by", cfg.tmdbSort)
                                            putAll(cfg.tmdbExtraParams)
                                        }, isKids, normLang)
                                    }
                                    val tvSort = if (cfg.tmdbSort == "primary_release_date.desc") "first_air_date.desc" else cfg.tmdbSort
                                    val tDef = async {
                                        discoverCandidates(MediaType.tv, buildMap {
                                            put("with_genres", cfg.tvGenreExpr)
                                            put("without_genres", "10763,10764,10767")
                                            put("vote_count.gte", if (isKids) "25" else "100")
                                            put("sort_by", tvSort)
                                            putAll(cfg.tmdbExtraParams)
                                        }, isKids, normLang)
                                    }
                                    interleaveLists(mDef.await(), tDef.await(), 30)
                                }
                            }
                            ResolvedShelf(cfg.id, title, if (items.isNotEmpty()) items.take(22) else seedMatch)
                        }
                    }.awaitAll()
                }.filter { it.items.isNotEmpty() }

                if (rawShelves.isNotEmpty()) {
                    shelvesCache[cacheKey] = CacheEntry(System.currentTimeMillis() + CACHE_TTL_MS, rawShelves)
                    return rawShelves
                }
            } catch (e: Exception) {
                Log.w(TAG, "fetchCategoryShelves TMDB fallback: ${e.message}")
            }
        }
        return seedShelves.filter { it.items.isNotEmpty() }
    }

    suspend fun fetchRecommendations(
        scope: String,
        genreIds: List<Int>,
        excludeKeys: Set<String>,
        isKids: Boolean,
        lang: String,
        limit: Int = 24
    ): List<MediaItem> {
        val normLang = TranslationsData.normalizeLanguageCode(lang)
        val cleanScope = if (scope == "movie" || scope == "tv") scope else "all"
        val genresKey = genreIds.take(3).joinToString("|").ifEmpty { "trending" }
        val cacheKey = "$cleanScope:$normLang:$genresKey:$isKids"
        recsCache[cacheKey]?.takeIf { it.expiresAt > System.currentTimeMillis() }?.let { cached ->
            val filtered = cached.value.filterNot { excludeKeys.contains(MediaUtils.getMediaKey(it)) }.take(limit)
            if (filtered.isNotEmpty()) return filtered
        }

        if (hasTmdbConfig()) {
            try {
                var candidates: List<MediaItem> = when {
                    isKids -> coroutineScope {
                        if (cleanScope == "movie") {
                            KidsFilter.filterCatalogForKids(parseResultsList(getTmdbJson("/discover/movie", kidsMovieParams(), normLang)["results"]?.jsonArray, MediaType.movie, normLang))
                        } else if (cleanScope == "tv") {
                            KidsFilter.filterCatalogForKids(parseResultsList(getTmdbJson("/discover/tv", kidsTvParams(), normLang)["results"]?.jsonArray, MediaType.tv, normLang))
                        } else {
                            val dm = async { runCatching { getTmdbJson("/discover/movie", kidsMovieParams(), normLang) }.getOrNull() }
                            val dt = async { runCatching { getTmdbJson("/discover/tv", kidsTvParams(), normLang) }.getOrNull() }
                            val m = KidsFilter.filterCatalogForKids(parseResultsList(dm.await()?.get("results")?.jsonArray, MediaType.movie, normLang))
                            val t = KidsFilter.filterCatalogForKids(parseResultsList(dt.await()?.get("results")?.jsonArray, MediaType.tv, normLang))
                            interleaveLists(m, t, 32)
                        }
                    }
                    genreIds.isNotEmpty() -> coroutineScope {
                        val g0 = genreIds.first()
                        val tvG = when (g0) {
                            28, 12 -> 10759
                            878, 14 -> 10765
                            else -> g0
                        }
                        if (cleanScope == "movie") {
                            parseResultsList(getTmdbJson("/discover/movie", mapOf("with_genres" to g0.toString(), "vote_count.gte" to "150", "sort_by" to "popularity.desc"), normLang)["results"]?.jsonArray, MediaType.movie, normLang)
                        } else if (cleanScope == "tv") {
                            parseResultsList(getTmdbJson("/discover/tv", mapOf("with_genres" to tvG.toString(), "without_genres" to "10763,10764,10767", "vote_count.gte" to "100", "sort_by" to "popularity.desc"), normLang)["results"]?.jsonArray, MediaType.tv, normLang)
                        } else {
                            val dm = async { runCatching { getTmdbJson("/discover/movie", mapOf("with_genres" to g0.toString(), "vote_count.gte" to "150", "sort_by" to "popularity.desc"), normLang) }.getOrNull() }
                            val dt = async { runCatching { getTmdbJson("/discover/tv", mapOf("with_genres" to tvG.toString(), "without_genres" to "10763,10764,10767", "vote_count.gte" to "100", "sort_by" to "popularity.desc"), normLang) }.getOrNull() }
                            interleaveLists(
                                parseResultsList(dm.await()?.get("results")?.jsonArray, MediaType.movie, normLang),
                                parseResultsList(dt.await()?.get("results")?.jsonArray, MediaType.tv, normLang),
                                32
                            )
                        }
                    }
                    else -> {
                        val ep = when (cleanScope) {
                            "movie" -> "/trending/movie/week"
                            "tv" -> "/trending/tv/week"
                            else -> "/trending/all/week"
                        }
                        val fallbackType = when (cleanScope) {
                            "movie" -> MediaType.movie
                            "tv" -> MediaType.tv
                            else -> null
                        }
                        val data = getTmdbJson(ep, mapOf("page" to "1"), normLang)
                        data["results"]?.jsonArray.orEmpty().mapNotNull { el ->
                            val o = el.jsonObject
                            val mt = o["media_type"]?.jsonPrimitive?.content
                            if (mt != "movie" && mt != "tv" && fallbackType == null) null
                            else mapRawItem(o, fallbackType, normLang)
                        }
                    }
                }
                if (isKids) candidates = KidsFilter.filterCatalogForKids(candidates)
                if (candidates.isNotEmpty()) {
                    candidates = enrichWithLogos(candidates, minOf(12, candidates.size), normLang)
                    recsCache[cacheKey] = CacheEntry(System.currentTimeMillis() + CACHE_TTL_MS, candidates)
                    return candidates.filterNot { excludeKeys.contains(MediaUtils.getMediaKey(it)) }.take(limit)
                }
            } catch (e: Exception) {
                Log.w(TAG, "fetchRecommendations fallback: ${e.message}")
            }
        }

        val pool = if (isKids) KidsFilter.filterCatalogForKids(CatalogSeedData.CURATED_CATALOG) else CatalogSeedData.CURATED_CATALOG
        return pool.filter { item ->
            val typeOk = when (cleanScope) {
                "movie" -> item.type == MediaType.movie
                "tv" -> item.type == MediaType.tv
                else -> true
            }
            typeOk && !excludeKeys.contains(MediaUtils.getMediaKey(item))
        }.take(limit)
    }

    suspend fun fetchPlatformShowcase(
        config: StreamingPlatformConfig,
        isKids: Boolean,
        lang: String
    ): PlatformShowcaseData {
        val normLang = TranslationsData.normalizeLanguageCode(lang)
        val cacheKey = "${config.id.rawId}:$normLang:$isKids"
        platformCache[cacheKey]?.takeIf { it.expiresAt > System.currentTimeMillis() }?.let {
            return it.value
        }

        val rawSeed = StreamingPlatformsData.PLATFORM_SEED_CATALOG[config.id].orEmpty()
        val kidsPool = if (isKids) KidsFilter.filterCatalogForKids(rawSeed) else rawSeed
        val seedOriginals = kidsPool.filter { it.type == MediaType.tv }.ifEmpty {
            if (isKids) KidsFilter.filterCatalogForKids(CatalogSeedData.CURATED_CATALOG).filter { it.type == MediaType.tv }
            else rawSeed.take(6)
        }
        val seedHighlights = kidsPool.filter { it.type == MediaType.movie }.ifEmpty {
            if (isKids) KidsFilter.filterCatalogForKids(CatalogSeedData.CURATED_CATALOG).filter { it.type == MediaType.movie }
            else rawSeed.takeLast(6)
        }
        val seedExplore = kidsPool.ifEmpty {
            KidsFilter.filterCatalogForKids(CatalogSeedData.CURATED_CATALOG)
        }

        if (hasTmdbConfig()) {
            try {
                val showcase = coroutineScope {
                    val netTvDef = async {
                        runCatching {
                            getTmdbJson("/discover/tv", buildMap {
                                put("with_networks", config.tmdbNetworkIds)
                                put("without_genres", if (isKids) "27,80,53,10752,10763,10764,10767,10768" else "10763,10764,10767")
                                if (isKids) {
                                    put("include_adult", "false")
                                    put("with_genres", "16|10751|10762")
                                }
                                put("vote_count.gte", if (isKids) "20" else "80")
                                put("sort_by", "popularity.desc")
                                put("page", "1")
                            }, normLang)
                        }.getOrNull()
                    }
                    val provMovieDef = async {
                        runCatching {
                            getTmdbJson("/discover/movie", buildMap {
                                put("with_watch_providers", config.tmdbProviderId)
                                put("watch_region", config.watchRegion)
                                if (isKids) {
                                    put("include_adult", "false")
                                    put("certification_country", "US")
                                    put("certification.lte", "PG")
                                    put("with_genres", "16|10751")
                                    put("without_genres", "27,80,53,10752")
                                }
                                put("vote_count.gte", if (isKids) "30" else "80")
                                put("sort_by", "popularity.desc")
                                put("page", "1")
                            }, normLang)
                        }.getOrNull()
                    }
                    val provTvDef = async {
                        runCatching {
                            getTmdbJson("/discover/tv", buildMap {
                                put("with_watch_providers", config.tmdbProviderId)
                                put("watch_region", config.watchRegion)
                                put("without_genres", if (isKids) "27,80,53,10752,10763,10764,10767,10768" else "10763,10764,10767")
                                if (isKids) {
                                    put("include_adult", "false")
                                    put("with_genres", "16|10751|10762")
                                }
                                put("vote_count.gte", if (isKids) "20" else "60")
                                put("sort_by", "vote_average.desc")
                                put("page", "1")
                            }, normLang)
                        }.getOrNull()
                    }

                    val tmdbOrigRaw = parseResultsList(netTvDef.await()?.get("results")?.jsonArray, MediaType.tv, normLang)
                    val tmdbMovRaw = parseResultsList(provMovieDef.await()?.get("results")?.jsonArray, MediaType.movie, normLang)
                    val tmdbMoreTvRaw = parseResultsList(provTvDef.await()?.get("results")?.jsonArray, MediaType.tv, normLang)

                    val orig = (if (isKids) KidsFilter.filterCatalogForKids(tmdbOrigRaw) else tmdbOrigRaw)
                        .ifEmpty { seedOriginals }.take(22)
                    val high = (if (isKids) KidsFilter.filterCatalogForKids(tmdbMovRaw) else tmdbMovRaw)
                        .ifEmpty {
                            (if (isKids) KidsFilter.filterCatalogForKids(tmdbMoreTvRaw) else tmdbMoreTvRaw)
                        }
                        .ifEmpty { seedHighlights }.take(22)
                    val exp = MediaUtils.mergeCatalogUnique(orig + high + tmdbMoreTvRaw, seedExplore).take(45)

                    PlatformShowcaseData(
                        platform = config,
                        originals = orig,
                        highlights = high,
                        explore = exp,
                        fromTmdb = tmdbOrigRaw.isNotEmpty() || tmdbMovRaw.isNotEmpty()
                    )
                }
                platformCache[cacheKey] = CacheEntry(System.currentTimeMillis() + CACHE_TTL_MS, showcase)
                return showcase
            } catch (e: Exception) {
                Log.w(TAG, "fetchPlatformShowcase fallback: ${e.message}")
            }
        }

        return PlatformShowcaseData(
            platform = config,
            originals = seedOriginals,
            highlights = seedHighlights,
            explore = seedExplore,
            fromTmdb = false
        )
    }

    suspend fun fetchMediaDetails(
        type: MediaType,
        id: Int,
        isKids: Boolean,
        lang: String
    ): MediaDetailsResult? {
        val normLang = TranslationsData.normalizeLanguageCode(lang)
        val shortLang = normLang.substringBefore('-')

        if (hasTmdbConfig()) {
            try {
                return coroutineScope {
                    val detailDef = async {
                        getTmdbJson(
                            "/${type.asApiString()}/$id",
                            mapOf(
                                "append_to_response" to "credits,images,external_ids,videos,recommendations,similar",
                                "include_image_language" to "$shortLang,pt,en,null"
                            ),
                            normLang
                        )
                    }
                    val trendDef = async {
                        runCatching {
                            if (isKids) getTmdbJson("/discover/movie", kidsMovieParams(), normLang)
                            else getTmdbJson("/trending/all/week", mapOf("page" to "1"), normLang)
                        }.getOrNull()
                    }
                    val raw = detailDef.await()
                    val mapped = mapRawItem(raw, type, normLang)
                    val ytKey = pickBestTrailer(raw["videos"]?.jsonObject?.get("results")?.jsonArray, shortLang)
                        ?: CURATED_TRAILER_KEYS["${type.asApiString()}:$id"]

                    val recsRaw = buildList {
                        addAll(parseResultsList(raw["recommendations"]?.jsonObject?.get("results")?.jsonArray, type, normLang))
                        addAll(parseResultsList(raw["similar"]?.jsonObject?.get("results")?.jsonArray, type, normLang))
                    }
                    val filteredRecs = (if (isKids) KidsFilter.filterCatalogForKids(recsRaw) else recsRaw)
                        .filterNot { it.id == id && it.type == type }
                        .distinctBy { MediaUtils.getMediaKey(it) }
                        .take(12)

                    val trendObj = trendDef.await()
                    val trendRaw = parseResultsList(
                        trendObj?.get("results")?.jsonArray,
                        if (isKids) MediaType.movie else null,
                        normLang
                    )
                    val trending = (if (isKids) KidsFilter.filterCatalogForKids(trendRaw) else trendRaw).take(12)

                    val enriched = mapped.copy(
                        trailerKey = ytKey,
                        recommendations = filteredRecs,
                        awardInfo = AwardsData.resolveMediaAwards(mapped)
                    )
                    MediaDetailsResult(
                        item = enriched,
                        youMightAlsoLike = filteredRecs,
                        trendingNow = trending,
                        fromTmdb = true
                    )
                }
            } catch (e: Exception) {
                Log.w(TAG, "fetchMediaDetails TMDB fallback: ${e.message}")
            }
        }

        val found = (CatalogSeedData.CURATED_CATALOG + StreamingPlatformsData.PLATFORM_SEED_CATALOG.values.flatten())
            .firstOrNull { it.id == id && it.type == type }
            ?: return null

        val pool = if (isKids) KidsFilter.filterCatalogForKids(CatalogSeedData.CURATED_CATALOG) else CatalogSeedData.CURATED_CATALOG
        val others = pool.filterNot { it.id == id && it.type == type }
        val sameGenre = others.filter { entry -> entry.type == found.type || entry.genreIds.any { found.genreIds.contains(it) } }
        val recs = (sameGenre + others.filterNot { sameGenre.contains(it) }).take(12)
        val trend = others.reversed().take(12)

        return MediaDetailsResult(
            item = found.copy(
                trailerKey = found.trailerKey ?: CURATED_TRAILER_KEYS["${type.asApiString()}:$id"],
                recommendations = recs,
                awardInfo = AwardsData.resolveMediaAwards(found)
            ),
            youMightAlsoLike = recs,
            trendingNow = trend,
            fromTmdb = false
        )
    }

    suspend fun fetchSeasonEpisodes(
        tvId: Int,
        seasonNumber: Int,
        fallbackShow: MediaItem?,
        lang: String
    ): List<EpisodeInfo> {
        val normLang = TranslationsData.normalizeLanguageCode(lang)
        val cleanSeason = seasonNumber.coerceAtLeast(1)

        if (hasTmdbConfig()) {
            try {
                val data = getTmdbJson("/tv/$tvId/season/$cleanSeason", emptyMap(), normLang)
                val eps = data["episodes"]?.jsonArray.orEmpty().mapNotNull { el ->
                    val o = el.jsonObject
                    val epNum = o["episode_number"]?.jsonPrimitive?.intOrNull ?: return@mapNotNull null
                    val stillPath = o["still_path"]?.jsonPrimitive?.content?.takeIf { it.isNotBlank() && it != "null" }
                    EpisodeInfo(
                        id = o["id"]?.jsonPrimitive?.intOrNull ?: (cleanSeason * 1000 + epNum),
                        episodeNumber = epNum,
                        seasonNumber = cleanSeason,
                        name = o["name"]?.jsonPrimitive?.content?.takeIf { it.isNotBlank() } ?: "Episódio $epNum",
                        overview = o["overview"]?.jsonPrimitive?.content.orEmpty(),
                        stillUrl = stillPath?.let { "$TMDB_POSTER_BASE$it" } ?: fallbackShow?.backdropUrl.orEmpty(),
                        airDate = o["air_date"]?.jsonPrimitive?.content.orEmpty(),
                        runtime = o["runtime"]?.jsonPrimitive?.intOrNull,
                        voteAverage = o["vote_average"]?.jsonPrimitive?.doubleOrNull
                    )
                }
                if (eps.isNotEmpty()) return eps
            } catch (e: Exception) {
                Log.w(TAG, "fetchSeasonEpisodes fallback: ${e.message}")
            }
        }

        val epCount = fallbackShow?.seasons?.firstOrNull { it.seasonNumber == cleanSeason }?.episodeCount ?: 10
        val count = epCount.coerceIn(1, 50)
        val fallbackStill = fallbackShow?.backdropUrl?.ifBlank { fallbackShow.posterUrl }.orEmpty()
        return (1..count).map { ep ->
            EpisodeInfo(
                id = cleanSeason * 1000 + ep,
                episodeNumber = ep,
                seasonNumber = cleanSeason,
                name = "Episódio $ep",
                overview = "Temporada $cleanSeason, Episódio $ep.",
                stillUrl = fallbackStill,
                runtime = 45,
                voteAverage = fallbackShow?.rating
            )
        }
    }

    suspend fun findOriginalTitleHint(query: String, lang: String): String? {
        if (!hasTmdbConfig() || query.isBlank()) return null
        return runCatching {
            val res = getTmdbJson("/search/multi", mapOf("query" to query.trim(), "page" to "1"), lang)
            val first = res["results"]?.jsonArray.orEmpty().firstOrNull { el ->
                val mt = el.jsonObject["media_type"]?.jsonPrimitive?.content
                mt == "movie" || mt == "tv"
            }?.jsonObject
            first?.get("original_title")?.jsonPrimitive?.content?.takeIf { it.isNotBlank() }
                ?: first?.get("original_name")?.jsonPrimitive?.content?.takeIf { it.isNotBlank() }
        }.getOrNull()
    }

    private suspend fun discoverCandidates(
        mediaType: MediaType,
        params: Map<String, String>,
        isKids: Boolean,
        lang: String
    ): List<MediaItem> = coroutineScope {
        val merged = params.toMutableMap()
        if (isKids) {
            merged["include_adult"] = "false"
            if (mediaType == MediaType.movie) {
                merged["certification_country"] = "US"
                merged["certification.lte"] = "PG"
                merged["without_genres"] = "27,80,53,10752"
                val baseG = merged["with_genres"]
                merged["with_genres"] = if (!baseG.isNullOrBlank()) "$baseG,16|10751" else "16|10751"
            } else {
                merged["without_genres"] = "27,80,53,10752,10763,10764,10767,10768"
                val baseG = merged["with_genres"]
                merged["with_genres"] = if (!baseG.isNullOrBlank()) "$baseG,16|10751|10762" else "16|10751|10762"
            }
        }
        val p1 = async { runCatching { getTmdbJson("/discover/${mediaType.asApiString()}", merged + ("page" to "1"), lang) }.getOrNull() }
        val p2 = async { runCatching { getTmdbJson("/discover/${mediaType.asApiString()}", merged + ("page" to "2"), lang) }.getOrNull() }
        val list = parseResultsList(p1.await()?.get("results")?.jsonArray, mediaType, lang) +
            parseResultsList(p2.await()?.get("results")?.jsonArray, mediaType, lang)
        val filtered = if (isKids) KidsFilter.filterCatalogForKids(list) else list
        filtered.distinctBy { MediaUtils.getMediaKey(it) }
    }

    private suspend fun enrichWithLogos(
        items: List<MediaItem>,
        count: Int,
        lang: String
    ): List<MediaItem> = coroutineScope {
        val limit = minOf(count, items.size)
        val shortLang = TranslationsData.normalizeLanguageCode(lang).substringBefore('-')
        val logos = (0 until limit).map { idx ->
            async {
                val item = items[idx]
                item.logoUrl ?: fetchLogoUrl(item.type, item.id, shortLang, lang)
            }
        }.awaitAll()
        items.mapIndexed { idx, item ->
            if (idx < limit) item.copy(logoUrl = logos[idx] ?: item.logoUrl) else item
        }
    }

    private suspend fun fetchLogoUrl(
        type: MediaType,
        id: Int,
        shortLang: String,
        fullLang: String
    ): String? {
        val key = "${type.asApiString()}:$id:$shortLang"
        if (logoCache.containsKey(key)) return logoCache[key]
        val best = runCatching {
            val res = getTmdbJson(
                "/${type.asApiString()}/$id/images",
                mapOf("include_image_language" to "$shortLang,pt,en,null"),
                fullLang
            )
            pickBestLogo(res["logos"]?.jsonArray, shortLang)
        }.getOrNull()
        logoCache[key] = best
        return best
    }

    private fun parseResultsList(
        arr: JsonArray?,
        forcedType: MediaType?,
        lang: String
    ): List<MediaItem> {
        if (arr == null) return emptyList()
        return arr.mapNotNull { el ->
            val o = el as? JsonObject ?: return@mapNotNull null
            val hasMedia = !(o["poster_path"]?.jsonPrimitive?.content.isNullOrBlank() &&
                o["backdrop_path"]?.jsonPrimitive?.content.isNullOrBlank())
            if (!hasMedia && forcedType != null) return@mapNotNull null
            mapRawItem(o, forcedType, lang)
        }
    }

    private fun mapRawItem(raw: JsonObject, forcedType: MediaType?, lang: String): MediaItem {
        val id = raw["id"]?.jsonPrimitive?.intOrNull ?: 0
        val mtStr = raw["media_type"]?.jsonPrimitive?.content
        val mediaType = when {
            mtStr == "tv" || forcedType == MediaType.tv -> MediaType.tv
            else -> MediaType.movie
        }
        val title = raw.str("title") ?: raw.str("name") ?: "Sem título"
        val origTitle = raw.str("original_title") ?: raw.str("original_name")
        val dateStr = raw.str("release_date") ?: raw.str("first_air_date") ?: ""
        val year = dateStr.take(4).toIntOrNull() ?: 2024

        val t = TranslationsData.getTranslations(lang)
        val genreObjs = raw["genres"] as? JsonArray
        val genreIds = raw["genre_ids"]?.jsonArray?.mapNotNull { it.jsonPrimitive.intOrNull }
            ?: genreObjs?.mapNotNull { it.jsonObject["id"]?.jsonPrimitive?.intOrNull }
            ?: emptyList()
        val genres = genreObjs?.mapNotNull { it.jsonObject.str("name") }
            ?: genreIds.mapNotNull { t.genres[it] }

        val seasons = (raw["seasons"] as? JsonArray)?.mapNotNull { el ->
            val s = el.jsonObject
            val sNum = s["season_number"]?.jsonPrimitive?.intOrNull ?: return@mapNotNull null
            if (sNum < 1) return@mapNotNull null
            SeasonSummary(
                id = s["id"]?.jsonPrimitive?.intOrNull ?: sNum,
                seasonNumber = sNum,
                name = s.str("name") ?: "Temporada $sNum",
                episodeCount = (s["episode_count"]?.jsonPrimitive?.intOrNull ?: 1).coerceAtLeast(1),
                posterUrl = s.str("poster_path")?.let { "$TMDB_POSTER_BASE$it" }.orEmpty(),
                airDate = s.str("air_date").orEmpty()
            )
        }.orEmpty()

        val creditsObj = raw["credits"] as? JsonObject
        val cast = (creditsObj?.get("cast") as? JsonArray)?.take(12)?.mapNotNull { el ->
            val c = el.jsonObject
            val name = c.str("name") ?: return@mapNotNull null
            CastMember(
                id = c["id"]?.jsonPrimitive?.intOrNull ?: name.hashCode(),
                name = name,
                character = c.str("character").orEmpty(),
                profileUrl = c.str("profile_path")?.let { "$TMDB_PROFILE_BASE$it" }.orEmpty()
            )
        }.orEmpty()

        val director = (creditsObj?.get("crew") as? JsonArray)
            ?.firstOrNull { it.jsonObject.str("job") == "Director" }
            ?.jsonObject?.str("name")
            ?: (raw["created_by"] as? JsonArray)?.mapNotNull { it.jsonObject.str("name") }
                ?.joinToString(", ")?.takeIf { it.isNotBlank() }

        val studios = buildList {
            (raw["production_companies"] as? JsonArray)?.forEach { el ->
                el.jsonObject.str("name")?.let { add(it) }
            }
            (raw["networks"] as? JsonArray)?.forEach { el ->
                el.jsonObject.str("name")?.let { add(it) }
            }
        }.distinct().take(4)

        val shortLang = TranslationsData.normalizeLanguageCode(lang).substringBefore('-')
        val logoUrl = pickBestLogo(
            (raw["images"] as? JsonObject)?.get("logos") as? JsonArray,
            shortLang
        )

        val posterPath = raw.str("poster_path")
        val backdropPath = raw.str("backdrop_path")
        val runtimeMin = raw["runtime"]?.jsonPrimitive?.intOrNull
            ?: (raw["episode_run_time"] as? JsonArray)?.firstOrNull()?.jsonPrimitive?.intOrNull

        val imdbId = (raw["external_ids"] as? JsonObject)?.str("imdb_id")

        return MediaItem(
            id = id,
            title = title,
            originalTitle = origTitle,
            overview = raw.str("overview").orEmpty(),
            posterUrl = posterPath?.let { "$TMDB_POSTER_BASE$it" }.orEmpty(),
            backdropUrl = backdropPath?.let { "$TMDB_BACKDROP_BASE$it" }.orEmpty(),
            logoUrl = logoUrl,
            type = mediaType,
            releaseYear = year,
            releaseDate = dateStr.ifBlank { null },
            status = raw.str("status"),
            originalLanguage = raw.str("original_language")?.uppercase(),
            rating = raw["vote_average"]?.jsonPrimitive?.doubleOrNull ?: 0.0,
            runtime = runtimeMin?.takeIf { it > 0 }?.let { "${it}m" },
            tagline = raw.str("tagline")?.takeIf { it.isNotBlank() },
            genres = genres,
            genreIds = genreIds,
            popularity = raw["popularity"]?.jsonPrimitive?.doubleOrNull,
            imdbId = imdbId,
            directorOrCreator = director,
            studios = studios,
            cast = cast,
            seasons = seasons,
            numberOfSeasons = if (mediaType == MediaType.tv && seasons.isNotEmpty()) seasons.size else null,
            voteCount = raw["vote_count"]?.jsonPrimitive?.intOrNull ?: 0,
            palette = MediaPalette()
        )
    }

    private fun pickBestLogo(logos: JsonArray?, preferredShortLang: String): String? {
        if (logos == null || logos.isEmpty()) return null
        val candidates = logos.mapNotNull { el ->
            val o = el.jsonObject
            val path = o.str("file_path") ?: return@mapNotNull null
            Triple(
                path,
                o.str("iso_639_1")?.lowercase().orEmpty(),
                o["vote_average"]?.jsonPrimitive?.doubleOrNull ?: 0.0
            )
        }
        val nonSvg = candidates.filterNot { it.first.endsWith(".svg", ignoreCase = true) }
        val pool = nonSvg.ifEmpty { candidates }
        if (pool.isEmpty()) return null
        val best = pool.maxWithOrNull(
            compareBy<Triple<String, String, Double>> { (_, iso, _) ->
                when (iso) {
                    preferredShortLang -> 4
                    "en" -> 3
                    "pt" -> 2
                    "" -> 1
                    else -> 0
                }
            }.thenBy { it.third }
        )
        return best?.first?.let { "$TMDB_POSTER_BASE$it" }
    }

    private fun pickBestTrailer(videos: JsonArray?, preferredShortLang: String): String? {
        if (videos == null || videos.isEmpty()) return null
        val ytVideos = videos.mapNotNull { el ->
            val o = el.jsonObject
            val site = o.str("site")?.lowercase().orEmpty()
            val key = o.str("key")?.trim().orEmpty()
            if (site == "youtube" && key.isNotEmpty()) o to key else null
        }
        if (ytVideos.isEmpty()) return null
        return ytVideos.maxByOrNull { (o, _) ->
            var score = when (o.str("type")?.lowercase()) {
                "trailer" -> 40
                "teaser" -> 24
                "clip" -> 10
                else -> 2
            }
            if (o["official"]?.jsonPrimitive?.booleanOrNull == true) score += 12
            score += when (o.str("iso_639_1")?.lowercase()) {
                preferredShortLang -> 8
                "pt" -> 6
                "en" -> 4
                else -> 0
            }
            score
        }?.second
    }

    private fun upgradeBackdropToOriginal(url: String): String {
        if (!url.contains("image.tmdb.org/t/p/")) return url
        return url.replace(Regex("/t/p/w\\d+/"), "/t/p/original/")
    }

    private fun interleaveLists(a: List<MediaItem>, b: List<MediaItem>, limit: Int): List<MediaItem> {
        val seen = HashSet<String>()
        val out = ArrayList<MediaItem>(limit)
        val maxLen = maxOf(a.size, b.size)
        for (i in 0 until maxLen) {
            if (i < a.size && seen.add(MediaUtils.getMediaKey(a[i]))) out.add(a[i])
            if (out.size >= limit) break
            if (i < b.size && seen.add(MediaUtils.getMediaKey(b[i]))) out.add(b[i])
            if (out.size >= limit) break
        }
        return out
    }

    private fun kidsMovieParams(
        withGenres: String = "16|10751",
        minVotes: Int = 60,
        page: Int = 1
    ): Map<String, String> = mapOf(
        "include_adult" to "false",
        "certification_country" to "US",
        "certification.lte" to "PG",
        "with_genres" to withGenres,
        "without_genres" to "27,80,53,10752",
        "vote_count.gte" to minVotes.toString(),
        "sort_by" to "popularity.desc",
        "page" to page.toString()
    )

    private fun kidsTvParams(
        withGenres: String = "16|10751|10762",
        minVotes: Int = 30,
        page: Int = 1
    ): Map<String, String> = mapOf(
        "include_adult" to "false",
        "with_genres" to withGenres,
        "without_genres" to "27,80,53,10752,10763,10764,10767,10768",
        "vote_count.gte" to minVotes.toString(),
        "sort_by" to "popularity.desc",
        "page" to page.toString()
    )

    private fun JsonObject.str(key: String): String? {
        val el: JsonElement = this[key] ?: return null
        val content = el.jsonPrimitive.content
        return if (content == "null" || content.isBlank()) null else content
    }
}
