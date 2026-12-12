package com.example.data.remote

import android.util.Log
import com.example.data.model.MediaType
import com.example.data.model.StremioAddon
import com.example.data.model.StremioBehaviorHints
import com.example.data.model.StremioStreamItem
import com.example.domain.util.StremioRanker
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.OkHttpClient
import okhttp3.Request
import java.net.URI
import java.net.URLEncoder
import java.text.Normalizer
import java.util.concurrent.TimeUnit

data class StremioAddonStatus(
    val addonId: String,
    val addonName: String,
    val status: String, // "ok" | "empty" | "error"
    val count: Int = 0,
    val rateLimited: Boolean = false,
    val error: String? = null
)

data class StremioQueryResult(
    val streams: List<StremioStreamItem>,
    val statuses: List<StremioAddonStatus>,
    val imdbId: String? = null
)

class StremioRepository(
    private val httpClient: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(10, TimeUnit.SECONDS)
        .readTimeout(15, TimeUnit.SECONDS)
        .build()
) {
    private val json = Json { ignoreUnknownKeys = true }

    companion object {
        private const val TAG = "StremioRepository"
        private const val FENIX_ROOT_BASE = "https://fenixflix.fenixhub.online"
        const val DEFAULT_FENIXFLIX_MANIFEST_URL =
            "https://fenixflix.fenixhub.online/qualities=4k,1080p,720p,sd%7Caudio=dublado,legendado%7Ccatalogs=populares_movie,populares_series,recentes_movie,sazonal_movie,recentes_series,episodios_novos%7Cfallback=1/manifest.json"

        val DEFAULT_FENIXFLIX_ADDON = StremioAddon(
            id = "com.fenixflix",
            name = "FenixFlix",
            version = "1.3.2",
            description = "Addon padrão do REFLIX com filmes, séries e animes em 4K, 1080p, 720p e SD (Dublado e Legendado).",
            manifestUrl = DEFAULT_FENIXFLIX_MANIFEST_URL,
            transportUrl = getAddonBaseUrl(DEFAULT_FENIXFLIX_MANIFEST_URL),
            icon = "https://files.catbox.moe/mtoh35.png",
            isBuiltIn = true
        )

        private val BLOCKED_HOSTS = listOf(
            Regex("^localhost$", RegexOption.IGNORE_CASE),
            Regex("^127\\."),
            Regex("^0\\.0\\.0\\.0$"),
            Regex("^::1$"),
            Regex("^10\\."),
            Regex("^192\\.168\\."),
            Regex("^169\\.254\\."),
            Regex("^172\\.(1[6-9]|2\\d|3[0-1])\\."),
            Regex("\\.local$", RegexOption.IGNORE_CASE),
            Regex("\\.internal$", RegexOption.IGNORE_CASE)
        )

        fun isBlockedHost(host: String): Boolean {
            val clean = host.trim().lowercase().removeSurrounding("[", "]")
            if (clean.isEmpty()) return true
            return BLOCKED_HOSTS.any { it.containsMatchIn(clean) }
        }

        fun getAddonBaseUrl(manifestUrl: String): String {
            return runCatching {
                val uri = URI(manifestUrl)
                val cleanPath = when {
                    uri.rawPath?.endsWith("/manifest.json") == true ->
                        uri.rawPath.removeSuffix("/manifest.json")
                    else -> (uri.rawPath ?: "").replace(Regex("/[^/]*\\.json$"), "")
                }.trimEnd('/')
                val portPart = if (uri.port != -1) ":${uri.port}" else ""
                "${uri.scheme}://${uri.host}$portPart$cleanPath"
            }.getOrDefault(FENIX_ROOT_BASE)
        }

        fun normalizeManifestUrl(rawInput: String): String {
            val trimmed = rawInput.trim()
            require(trimmed.isNotEmpty()) { "Informe a URL do manifest.json do addon Stremio." }
            val withScheme = when {
                trimmed.startsWith("stremio://") -> "https://" + trimmed.removePrefix("stremio://")
                !trimmed.contains("://") && trimmed.contains('.') -> "https://$trimmed"
                else -> trimmed
            }
            val uri = URI(withScheme)
            val scheme = uri.scheme?.lowercase().orEmpty()
            require(scheme == "https" || scheme == "http") {
                "Use apenas URLs http://, https:// ou stremio://."
            }
            require(uri.userInfo.isNullOrBlank()) {
                "URLs com credenciais embutidas não são permitidas."
            }
            val host = uri.host.orEmpty()
            require(!isBlockedHost(host)) {
                "Endereços locais ou privados não são permitidos."
            }
            val path = uri.rawPath.orEmpty()
            val normalizedPath = if (path.endsWith(".json")) {
                path
            } else {
                val base = path.trimEnd('/').removeSuffix("/configure")
                "$base/manifest.json"
            }
            val portPart = if (uri.port != -1) ":${uri.port}" else ""
            val queryPart = uri.rawQuery?.let { "?$it" }.orEmpty()
            return "$scheme://$host$portPart$normalizedPath$queryPart"
        }
    }

    fun ensureWithDefaultAddons(customAddons: List<StremioAddon>, dismissedIds: Set<String>): List<StremioAddon> {
        val cleaned = customAddons.filterNot {
            it.id == "app.omegatech.moviebox4k" ||
                it.id == "app.omegatech.yts4k" ||
                it.transportUrl.contains("omegatech.app", ignoreCase = true)
        }
        val hasFenix = cleaned.any {
            it.id == DEFAULT_FENIXFLIX_ADDON.id || it.transportUrl.contains("fenixflix.fenixhub.online", ignoreCase = true)
        }
        return if (!hasFenix && !dismissedIds.contains(DEFAULT_FENIXFLIX_ADDON.id)) {
            listOf(DEFAULT_FENIXFLIX_ADDON) + cleaned
        } else {
            cleaned
        }
    }

    suspend fun installAddonFromUrl(rawUrl: String): Result<StremioAddon> = withContext(Dispatchers.IO) {
        runCatching {
            val manifestUrl = normalizeManifestUrl(rawUrl)
            val req = Request.Builder()
                .url(manifestUrl)
                .header("Accept", "application/json")
                .header("User-Agent", "REFLIX-Android/1.0")
                .build()

            val body = httpClient.newCall(req).execute().use { res ->
                if (!res.isSuccessful) throw IllegalStateException("HTTP ${res.code}")
                res.body?.string() ?: throw IllegalStateException("Manifesto vazio")
            }
            val obj = json.parseToJsonElement(body).jsonObject
            val id = obj["id"]?.jsonPrimitive?.content?.trim().orEmpty()
            val name = obj["name"]?.jsonPrimitive?.content?.trim().orEmpty()
            if (id.isEmpty() || name.isEmpty()) {
                throw IllegalArgumentException("Manifesto inválido: campos id e name são obrigatórios.")
            }
            val version = obj["version"]?.jsonPrimitive?.content?.trim().orEmpty().ifEmpty { "1.0.0" }
            val desc = obj["description"]?.jsonPrimitive?.content?.trim().orEmpty()
            val logo = obj["logo"]?.jsonPrimitive?.content?.trim()?.takeIf { it.startsWith("http") }

            StremioAddon(
                id = id,
                name = name,
                version = version,
                description = desc,
                manifestUrl = manifestUrl,
                transportUrl = getAddonBaseUrl(manifestUrl),
                icon = logo,
                isBuiltIn = false
            )
        }
    }

    suspend fun resolveImdbIdViaCinemeta(
        mediaType: MediaType,
        title: String?,
        originalTitle: String?,
        releaseYear: Int?
    ): String? = withContext(Dispatchers.IO) {
        val queries = listOfNotNull(originalTitle?.trim(), title?.trim())
            .filter { it.isNotEmpty() }.distinct()
        if (queries.isEmpty()) return@withContext null

        val stremioType = if (mediaType == MediaType.tv) "series" else "movie"
        for (q in queries) {
            val url = "https://v3-cinemeta.strem.io/catalog/$stremioType/top/search=${URLEncoder.encode(q, "UTF-8")}.json"
            val matched = runCatching {
                val req = Request.Builder().url(url).header("Accept", "application/json").build()
                httpClient.newCall(req).execute().use { res ->
                    if (!res.isSuccessful) return@use null
                    val body = res.body?.string() ?: return@use null
                    val obj = json.parseToJsonElement(body).jsonObject
                    val metas = obj["metas"] as? JsonArray ?: return@use null
                    pickBestCinemetaMatch(metas, title, originalTitle, releaseYear)
                }
            }.getOrNull()
            if (!matched.isNullOrBlank()) return@withContext matched
        }
        null
    }

    suspend fun fetchStreams(
        mediaType: MediaType,
        tmdbId: Int,
        imdbId: String?,
        title: String?,
        originalTitle: String?,
        releaseYear: Int?,
        season: Int = 1,
        episode: Int = 1,
        addons: List<StremioAddon>
    ): StremioQueryResult = coroutineScope {
        if (addons.isEmpty()) {
            return@coroutineScope StremioQueryResult(emptyList(), emptyList(), imdbId)
        }

        val resolvedImdb = if (!imdbId.isNullOrBlank() && Regex("^tt\\d+$", RegexOption.IGNORE_CASE).matches(imdbId.trim())) {
            imdbId.trim()
        } else {
            resolveImdbIdViaCinemeta(mediaType, title, originalTitle, releaseYear)
        }

        val results = addons.map { addon ->
            async(Dispatchers.IO) {
                fetchAddonStreams(addon, mediaType, tmdbId, resolvedImdb, season, episode)
            }
        }.awaitAll()

        val mergedStreams = results.flatMap { it.first }
        val statuses = results.map { it.second }
        val ranked = StremioRanker.enrichAndRank(mergedStreams)

        StremioQueryResult(
            streams = ranked,
            statuses = statuses,
            imdbId = resolvedImdb
        )
    }

    private fun fetchAddonStreams(
        addon: StremioAddon,
        mediaType: MediaType,
        tmdbId: Int,
        imdbId: String?,
        season: Int,
        episode: Int
    ): Pair<List<StremioStreamItem>, StremioAddonStatus> {
        val isFenix = addon.id == DEFAULT_FENIXFLIX_ADDON.id ||
            addon.transportUrl.contains("fenixflix.fenixhub.online", ignoreCase = true)
        val primaryBase = addon.transportUrl.trimEnd('/')
        val baseUrls = if (isFenix && primaryBase != FENIX_ROOT_BASE) {
            listOf(primaryBase, FENIX_ROOT_BASE)
        } else listOf(primaryBase)

        val suffix = if (mediaType == MediaType.tv) ":${season.coerceAtLeast(1)}:${episode.coerceAtLeast(1)}" else ""
        val candidateIds = buildList {
            if (!imdbId.isNullOrBlank()) add("${imdbId.trim()}$suffix")
            if (tmdbId > 0) add("tmdb:$tmdbId$suffix")
        }.distinct()

        if (candidateIds.isEmpty()) {
            return emptyList<StremioStreamItem>() to StremioAddonStatus(
                addonId = addon.id,
                addonName = addon.name,
                status = "empty",
                error = "IMDb ID indisponível"
            )
        }

        val stremioType = if (mediaType == MediaType.tv) "series" else "movie"
        var lastError: String? = null
        var rateLimited = false

        for (base in baseUrls) {
            for (videoId in candidateIds) {
                val streamUrl = "$base/stream/$stremioType/${URLEncoder.encode(videoId, "UTF-8")}.json"
                try {
                    val req = Request.Builder()
                        .url(streamUrl)
                        .header("Accept", "application/json")
                        .header("User-Agent", "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36")
                        .build()

                    httpClient.newCall(req).execute().use { res ->
                        if (res.code == 429) {
                            rateLimited = true
                            lastError = "HTTP 429"
                            return@use
                        }
                        if (!res.isSuccessful) {
                            lastError = "HTTP ${res.code}"
                            return@use
                        }
                        val body = res.body?.string() ?: "{}"
                        val payload = json.parseToJsonElement(body).jsonObject
                        val rawList = payload["streams"] as? JsonArray ?: JsonArray(emptyList())
                        val parsed = rawList.mapNotNull { el ->
                            parseRawStream(el as? JsonObject ?: return@mapNotNull null, addon)
                        }
                        val rateLimitNotice = parsed.any {
                            val combined = "${it.name} ${it.title.orEmpty()} ${it.description.orEmpty()}".lowercase()
                            combined.contains("muitas requisições") || combined.contains("remover o bloqueio")
                        }
                        if (rateLimitNotice) rateLimited = true

                        val clean = parsed.filterNot { StremioRanker.isNoticeStream(it) }
                        if (clean.isNotEmpty()) {
                            return clean to StremioAddonStatus(
                                addonId = addon.id,
                                addonName = addon.name,
                                status = "ok",
                                count = clean.size
                            )
                        }
                    }
                } catch (e: Exception) {
                    Log.w(TAG, "Stream query failed ($streamUrl): ${e.message}")
                    lastError = e.message ?: "Erro na requisição"
                }
                if (rateLimited) break
            }
            if (rateLimited) break
        }

        return emptyList<StremioStreamItem>() to StremioAddonStatus(
            addonId = addon.id,
            addonName = addon.name,
            status = if (lastError != null || rateLimited) "error" else "empty",
            count = 0,
            rateLimited = rateLimited,
            error = lastError
        )
    }

    private fun parseRawStream(obj: JsonObject, addon: StremioAddon): StremioStreamItem? {
        val url = obj["url"]?.jsonPrimitive?.content?.takeIf { it.startsWith("http") || it.startsWith("magnet:") }
        val extUrl = obj["externalUrl"]?.jsonPrimitive?.content?.takeIf { it.startsWith("http") }
        val hash = obj["infoHash"]?.jsonPrimitive?.content?.trim()?.takeIf {
            Regex("^[a-fA-F0-9]{40}$|^[a-zA-Z2-7]{32}$").matches(it)
        }?.lowercase()

        if (url == null && extUrl == null && hash == null) return null

        val hintsObj = obj["behaviorHints"] as? JsonObject
        val hints = hintsObj?.let {
            StremioBehaviorHints(
                bingeGroup = it["bingeGroup"]?.jsonPrimitive?.content,
                notWebReady = it["notWebReady"]?.jsonPrimitive?.booleanOrNull ?: false,
                filename = it["filename"]?.jsonPrimitive?.content
            )
        }
        val sources = (obj["sources"] as? JsonArray)?.mapNotNull {
            it.jsonPrimitive.content.takeIf { s -> s.isNotBlank() }
        } ?: emptyList()

        return StremioStreamItem(
            name = obj["name"]?.jsonPrimitive?.content?.trim().orEmpty().ifEmpty { addon.name },
            title = obj["title"]?.jsonPrimitive?.content?.trim(),
            description = obj["description"]?.jsonPrimitive?.content?.trim(),
            url = url,
            externalUrl = extUrl,
            infoHash = hash,
            fileIdx = obj["fileIdx"]?.jsonPrimitive?.intOrNull,
            sources = sources,
            behaviorHints = hints,
            addonName = addon.name,
            addonId = addon.id
        )
    }

    private fun pickBestCinemetaMatch(
        metas: JsonArray,
        title: String?,
        originalTitle: String?,
        releaseYear: Int?
    ): String? {
        val targets = listOfNotNull(originalTitle, title)
            .map { normalizeComparable(it) }.filter { it.isNotEmpty() }
        var bestId: String? = null
        var bestScore = Int.MIN_VALUE

        metas.forEachIndexed { idx, el ->
            val o = el as? JsonObject ?: return@forEachIndexed
            val candId = (o["imdb_id"]?.jsonPrimitive?.content ?: o["id"]?.jsonPrimitive?.content).orEmpty().trim()
            if (!Regex("^tt\\d+$", RegexOption.IGNORE_CASE).matches(candId)) return@forEachIndexed
            var score = -idx * 2
            val candName = normalizeComparable(o["name"]?.jsonPrimitive?.content.orEmpty())
            if (candName.isNotEmpty() && targets.isNotEmpty()) {
                var titleScore = 0
                for (t in targets) {
                    titleScore = maxOf(
                        titleScore,
                        when {
                            candName == t -> 120
                            candName.startsWith("$t ") || candName.endsWith(" $t") -> 55
                            candName.contains(t) -> 30
                            else -> 0
                        }
                    )
                }
                score += if (titleScore > 0) titleScore else -25
            }
            val rawYear = (o["year"]?.jsonPrimitive?.content ?: o["releaseInfo"]?.jsonPrimitive?.content).orEmpty()
            val y = Regex("\\d{4}").find(rawYear)?.value?.toIntOrNull()
            if (releaseYear != null && y != null) {
                score += if (y == releaseYear) 45 else -minOf(80, kotlin.math.abs(y - releaseYear) * 12)
            }
            if (score > bestScore) {
                bestScore = score
                bestId = candId
            }
        }
        return bestId
    }

    private fun normalizeComparable(input: String): String {
        val nfd = Normalizer.normalize(input, Normalizer.Form.NFD)
        return nfd.replace(Regex("[\\u0300-\\u036f]"), "")
            .lowercase()
            .replace(Regex("[^a-z0-9\\s]"), " ")
            .replace(Regex("\\s+"), " ")
            .trim()
    }
}
