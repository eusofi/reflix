package com.example.data.remote

import android.util.Base64
import com.example.data.model.MediaType
import com.example.domain.util.MediaUtils
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.OkHttpClient
import okhttp3.Request
import java.net.URLEncoder
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit

data class DirectTrailerStream(
    val streamUrl: String,
    val streamType: String, // "hls" or "mp4"
    val qualityLabel: String,
    val source: String, // "apple", "adorocinema", "allocine"
    val matchedTitle: String? = null
)

class DirectTrailerResolver(
    private val httpClient: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(4, TimeUnit.SECONDS)
        .readTimeout(5, TimeUnit.SECONDS)
        .build()
) {
    private val json = Json { ignoreUnknownKeys = true }

    private data class CachedEntry(val expiresAt: Long, val stream: DirectTrailerStream?)
    private val cache = ConcurrentHashMap<String, CachedEntry>()

    companion object {
        private const val USER_AGENT =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    }

    suspend fun resolveDirectHdTrailer(
        mediaType: MediaType,
        id: Int,
        title: String?,
        originalTitle: String?,
        lang: String = "pt-BR"
    ): DirectTrailerStream? {
        val key = "${mediaType.asApiString()}:$id:$lang"
        cache[key]?.takeIf { it.expiresAt > System.currentTimeMillis() }?.let { return it.stream }

        val resolved = coroutineScope {
            val appleDef = async(Dispatchers.IO) { runCatching { resolveFromAppleTv(title, originalTitle, mediaType) }.getOrNull() }
            val adoroDef = async(Dispatchers.IO) { runCatching { resolveFromWebedia("www.adorocinema.com", "adorocinema", title, originalTitle, mediaType) }.getOrNull() }

            val apple = appleDef.await()
            if (apple != null) return@coroutineScope apple

            val adoro = adoroDef.await()
            if (adoro != null && adoro.qualityLabel != "SD") return@coroutineScope adoro

            val allocine = withContext(Dispatchers.IO) {
                runCatching { resolveFromWebedia("www.allocine.fr", "allocine", title, originalTitle, mediaType) }.getOrNull()
            }
            allocine?.takeIf { it.qualityLabel != "SD" } ?: adoro ?: allocine
        }

        val ttl = if (resolved != null) 30 * 60 * 1000L else 5 * 60 * 1000L
        if (cache.size >= 160) cache.clear()
        cache[key] = CachedEntry(System.currentTimeMillis() + ttl, resolved)
        return resolved
    }

    private fun fetchTextSafe(url: String): String? = runCatching {
        val req = Request.Builder().url(url).header("User-Agent", USER_AGENT).build()
        httpClient.newCall(req).execute().use { res ->
            if (!res.isSuccessful) null else res.body?.string()
        }
    }.getOrNull()

    private fun resolveFromAppleTv(title: String?, originalTitle: String?, mediaType: MediaType): DirectTrailerStream? {
        val query = (originalTitle?.takeIf { it.isNotBlank() } ?: title?.takeIf { it.isNotBlank() })?.trim() ?: return null
        val targetNorms = listOfNotNull(originalTitle, title)
            .map { normalizeTitle(it) }.filter { it.isNotEmpty() }
        if (targetNorms.isEmpty()) return null

        val searchHtml = fetchTextSafe("https://tv.apple.com/us/search?term=${URLEncoder.encode(query, "UTF-8")}") ?: return null
        val kind = if (mediaType == MediaType.tv) "show" else "movie"
        val linkRegex = Regex("https://tv\\.apple\\.com/us/$kind/([a-z0-9-]+)/umc\\.cmc\\.[a-z0-9]+")
        val matchedUrl = linkRegex.findAll(searchHtml)
            .firstOrNull { m ->
                val slugNorm = normalizeTitle(m.groupValues[1].replace('-', ' '))
                targetNorms.any { slugNorm == it || slugNorm.startsWith(it) }
            }?.value ?: return null

        val pageHtml = fetchTextSafe(matchedUrl) ?: return null
        val hlsUrl = Regex("https://play-edge\\.itunes\\.apple\\.com/[^\"'\\s<>\\\\]+\\.m3u8[^\"'\\s<>\\\\]*")
            .find(pageHtml)?.value?.replace("&amp;", "&") ?: return null

        val manifest = fetchTextSafe(hlsUrl) ?: return null
        if (!manifest.contains("#EXT-X-STREAM-INF")) return null

        val sessionTitle = Regex("DATA-ID=\"com\\.apple\\.hls\\.title\",VALUE=\"([^\"]+)\"").find(manifest)?.groupValues?.get(1)
        if (!sessionTitle.isNullOrBlank()) {
            val mNorm = normalizeTitle(sessionTitle)
            if (targetNorms.none { mNorm == it || mNorm.contains(it) }) return null
        }

        val is1080 = manifest.contains("RESOLUTION=19") || manifest.contains("aec=UHD")
        return DirectTrailerStream(
            streamUrl = hlsUrl,
            streamType = "hls",
            qualityLabel = if (is1080) "1080p HD" else "720p HD",
            source = "apple",
            matchedTitle = sessionTitle ?: query
        )
    }

    private fun resolveFromWebedia(
        domain: String,
        source: String,
        title: String?,
        originalTitle: String?,
        mediaType: MediaType
    ): DirectTrailerStream? {
        val queries = listOfNotNull(originalTitle?.trim(), title?.trim()).filter { it.isNotEmpty() }.distinct()
        if (queries.isEmpty()) return null

        var bestItem: JsonObject? = null
        var bestScore = -1
        for (q in queries) {
            val raw = fetchTextSafe("https://$domain/_/autocomplete/${URLEncoder.encode(q, "UTF-8")}") ?: continue
            val results = runCatching { json.parseToJsonElement(raw).jsonObject["results"]?.jsonArray }.getOrNull() ?: continue
            for (el in results) {
                val cand = el.jsonObject
                val score = scoreAutocomplete(cand, title, originalTitle, mediaType)
                if (score >= 45 && score > bestScore) {
                    bestScore = score
                    bestItem = cand
                }
            }
            if (bestScore >= 90) break
        }

        val item = bestItem ?: return null
        val entityId = item["entity_id"]?.jsonPrimitive?.content?.takeIf { it.isNotBlank() } ?: return null
        val isSeries = item["entity_type"]?.jsonPrimitive?.content == "series"

        val pageUrl = when (domain) {
            "www.adorocinema.com" -> if (isSeries) "https://$domain/series/serie-$entityId/" else "https://$domain/filmes/filme-$entityId/"
            else -> if (isSeries) "https://$domain/series/ficheserie_gen_cserie=$entityId.html" else "https://$domain/film/fichefilm_gen_cfilm=$entityId.html"
        }

        val html = fetchTextSafe(pageUrl) ?: return null
        val modelEncoded = Regex("data-model=\"([^\"]*videos[^\"]*)\"").find(html)?.groupValues?.get(1) ?: return null
        val videosArr = runCatching {
            val decoded = modelEncoded.replace("&quot;", "\"")
            json.parseToJsonElement(decoded).jsonObject["videos"]?.jsonArray
        }.getOrNull() ?: return null

        val candidates = videosArr.mapNotNull { it as? JsonObject }
            .filter { it["id"]?.jsonPrimitive?.intOrNull != null }
            .sortedByDescending { scoreVideoEntry(it) }
            .take(3)

        var bestMp4: Triple<String, String, Int>? = null
        for (vid in candidates) {
            val vidId = vid["id"]?.jsonPrimitive?.intOrNull ?: continue
            val trailerUrl = decodeAcObfuscatedUrl(vid["mediaUrl"]?.jsonPrimitive?.content)
                ?: when (domain) {
                    "www.adorocinema.com" -> if (isSeries) "https://$domain/series/serie-$entityId/video-$vidId/" else "https://$domain/filmes/filme-$entityId/trailer-$vidId/"
                    else -> "https://$domain/video/player_gen_cmedia=$vidId&${if (isSeries) "cserie" else "cfilm"}=$entityId.html"
                }

            val trailerHtml = fetchTextSafe(trailerUrl) ?: continue
            val mp4Urls = extractMp4Urls(trailerHtml)
            val picked = pickHighestMp4(mp4Urls)
            if (picked != null && (bestMp4 == null || picked.third > bestMp4.third)) {
                bestMp4 = picked
                if (picked.third >= 80) break
            }
        }

        val finalMp4 = bestMp4 ?: return null
        return DirectTrailerStream(
            streamUrl = finalMp4.first,
            streamType = "mp4",
            qualityLabel = finalMp4.second,
            source = source,
            matchedTitle = item["original_label"]?.jsonPrimitive?.content ?: item["label"]?.jsonPrimitive?.content
        )
    }

    private fun decodeAcObfuscatedUrl(encoded: String?): String? {
        val trimmed = encoded?.trim() ?: return null
        if (!trimmed.startsWith("AC")) return null
        val cleaned = trimmed.replace("ACr", "").removePrefix("AC")
        return runCatching {
            val decoded = String(Base64.decode(cleaned, Base64.DEFAULT), Charsets.UTF_8)
            if (decoded.startsWith("https://") || decoded.startsWith("http://")) decoded else null
        }.getOrNull()
    }

    private fun scoreAutocomplete(cand: JsonObject, title: String?, originalTitle: String?, mediaType: MediaType): Int {
        val expected = if (mediaType == MediaType.tv) "series" else "movie"
        val entityType = cand["entity_type"]?.jsonPrimitive?.content
        if (!entityType.isNullOrBlank() && entityType != expected) return -1
        if (cand["entity_id"]?.jsonPrimitive?.content.isNullOrBlank()) return -1

        val candNames = buildList {
            cand["original_label"]?.jsonPrimitive?.content?.let { add(it) }
            cand["label"]?.jsonPrimitive?.content?.let { add(it) }
            (cand["text_search_data"] as? JsonArray)?.forEach { add(it.jsonPrimitive.content) }
        }.map { normalizeTitle(it) }.filter { it.isNotEmpty() }

        val targetNames = listOfNotNull(originalTitle, title).map { normalizeTitle(it) }.filter { it.isNotEmpty() }
        if (candNames.isEmpty() || targetNames.isEmpty()) return 0

        var best = 0
        for (t in targetNames) {
            for (c in candNames) {
                when {
                    c == t -> best = maxOf(best, 100)
                    c.startsWith(t) || t.startsWith(c) -> best = maxOf(best, 75)
                    else -> {
                        val tw = t.split(" ").filter { it.length > 1 }
                        val cw = c.split(" ").filter { it.length > 1 }.toSet()
                        if (tw.isNotEmpty()) {
                            val ratio = tw.count { cw.contains(it) }.toDouble() / tw.size
                            if (ratio >= 0.75) best = maxOf(best, (50 * ratio).toInt())
                        }
                    }
                }
            }
        }
        return best
    }

    private fun scoreVideoEntry(v: JsonObject): Int {
        var score = when (v["file_type"]?.jsonPrimitive?.content?.uppercase()) {
            "TRAILER" -> 100
            "TEASER" -> 70
            "CLIP", "EXTRACT" -> 20
            else -> 5
        }
        val title = MediaUtils.normalizeText(v["title"]?.jsonPrimitive?.content.orEmpty())
        if (title.contains("trailer oficial") || title.contains("official trailer")) score += 20
        else if (title.contains("trailer")) score += 10
        if (title.contains("dublado")) score -= 4
        if (title.contains("entrevista") || title.contains("bastidores")) score -= 40
        return score
    }

    private fun extractMp4Urls(html: String): List<String> {
        val norm = html.replace("&quot;", "\"").replace("&amp;", "&").replace("\\/", "/")
        return Regex("https?://[^\"'\\s<>\\\\]+\\.mp4(?:\\?[^\"'\\s<>\\\\]*)?", RegexOption.IGNORE_CASE)
            .findAll(norm).map { it.value }.distinct().toList()
    }

    private fun pickHighestMp4(urls: List<String>): Triple<String, String, Int>? {
        return urls.filter { it.startsWith("http://") || it.startsWith("https://") }
            .map { u ->
                val lower = u.lowercase()
                val (rank, label) = when {
                    lower.contains("_fhd_") || lower.contains("_1080") || lower.contains("1080p") -> 100 to "1080p"
                    lower.contains("_hd_") || lower.contains("720p") -> 80 to "720p HD"
                    lower.contains("_h_") -> 60 to "HD"
                    lower.contains("_m_") || lower.contains("_sd_") -> 30 to "SD"
                    lower.contains("_l_") -> 10 to "LD"
                    else -> 40 to "HD"
                }
                Triple(u, label, rank)
            }
            .maxByOrNull { it.third }
    }

    private fun normalizeTitle(value: String): String =
        MediaUtils.normalizeText(value)
            .replace(Regex("[:\\-–—.,!?'\"()\\[\\]]+"), " ")
            .replace(Regex("\\s+"), " ")
            .trim()
}
