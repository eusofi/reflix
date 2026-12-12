package com.example.data.remote

import com.example.data.firebase.AccessControl
import com.example.data.model.CharacterAvatarResult
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

data class CharacterAvatarGroupResult(
    val id: String,
    val title: String,
    val avatars: List<CharacterAvatarResult>
)

class CharacterAvatarService(
    private val httpClient: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(7, TimeUnit.SECONDS)
        .readTimeout(8, TimeUnit.SECONDS)
        .build()
) {
    private val json = Json { ignoreUnknownKeys = true }

    private data class FandomCharacterSpec(
        val pageTitle: String,
        val displayName: String
    )

    private data class FandomPack(
        val keywords: List<String>,
        val title: String,
        val domain: String,
        val characters: List<FandomCharacterSpec>
    )

    private val franchisePacks = listOf(
        FandomPack(
            keywords = listOf("batman", "dc", "coringa", "joker", "superman", "gotham", "cavaleiro das trevas"),
            title = "DC / Batman",
            domain = "dc.fandom.com",
            characters = listOf(
                FandomCharacterSpec("Bruce Wayne (New Earth)", "Batman (Bruce Wayne)"),
                FandomCharacterSpec("Joker (New Earth)", "Coringa (Joker)"),
                FandomCharacterSpec("Kal-El (New Earth)", "Superman"),
                FandomCharacterSpec("Selina Kyle (New Earth)", "Mulher-Gato"),
                FandomCharacterSpec("Harleen Quinzel (Prime Earth)", "Arlequina"),
                FandomCharacterSpec("Diana Prince (New Earth)", "Mulher-Maravilha"),
                FandomCharacterSpec("Dick Grayson (New Earth)", "Asa Noturna"),
                FandomCharacterSpec("Oswald Cobblepot (New Earth)", "Pinguim")
            )
        ),
        FandomPack(
            keywords = listOf("spider", "homem-aranha", "homem aranha", "marvel", "vingadores", "avengers", "iron man", "homem de ferro", "wanda"),
            title = "Marvel",
            domain = "marvel.fandom.com",
            characters = listOf(
                FandomCharacterSpec("Peter Parker (Earth-199999)", "Homem-Aranha"),
                FandomCharacterSpec("Anthony Stark (Earth-199999)", "Homem de Ferro"),
                FandomCharacterSpec("Wanda Maximoff (Earth-199999)", "Feiticeira Escarlate"),
                FandomCharacterSpec("Steven Rogers (Earth-199999)", "Capitão América"),
                FandomCharacterSpec("Thor Odinson (Earth-199999)", "Thor"),
                FandomCharacterSpec("Stephen Strange (Earth-199999)", "Doutor Estranho"),
                FandomCharacterSpec("Natasha Romanoff (Earth-199999)", "Viúva Negra"),
                FandomCharacterSpec("Loki Laufeyson (Earth-199999)", "Loki")
            )
        ),
        FandomPack(
            keywords = listOf("star wars", "mandalorian", "vader", "jedi", "ahsoka", "grogu"),
            title = "Star Wars",
            domain = "starwars.fandom.com",
            characters = listOf(
                FandomCharacterSpec("Anakin Skywalker", "Darth Vader / Anakin"),
                FandomCharacterSpec("Luke Skywalker", "Luke Skywalker"),
                FandomCharacterSpec("Ahsoka Tano", "Ahsoka Tano"),
                FandomCharacterSpec("Din Grogu", "Grogu"),
                FandomCharacterSpec("Din Djarin", "O Mandaloriano"),
                FandomCharacterSpec("Obi-Wan Kenobi", "Obi-Wan Kenobi"),
                FandomCharacterSpec("Leia Organa", "Princesa Leia"),
                FandomCharacterSpec("Yoda", "Mestre Yoda")
            )
        ),
        FandomPack(
            keywords = listOf("breaking bad", "better call saul", "heisenberg", "walter white", "saul"),
            title = "Breaking Bad",
            domain = "breakingbad.fandom.com",
            characters = listOf(
                FandomCharacterSpec("Walter White", "Walter White / Heisenberg"),
                FandomCharacterSpec("Jesse Pinkman", "Jesse Pinkman"),
                FandomCharacterSpec("Jimmy McGill", "Saul Goodman"),
                FandomCharacterSpec("Gustavo Fring", "Gustavo Fring"),
                FandomCharacterSpec("Mike Ehrmantraut", "Mike Ehrmantraut"),
                FandomCharacterSpec("Hank Schrader", "Hank Schrader"),
                FandomCharacterSpec("Skyler White", "Skyler White"),
                FandomCharacterSpec("Kim Wexler", "Kim Wexler")
            )
        ),
        FandomPack(
            keywords = listOf("harry potter", "hogwarts", "voldemort", "animais fantasticos"),
            title = "Harry Potter",
            domain = "harrypotter.fandom.com",
            characters = listOf(
                FandomCharacterSpec("Harry_Potter", "Harry Potter"),
                FandomCharacterSpec("Hermione_Granger", "Hermione Granger"),
                FandomCharacterSpec("Ronald_Weasley", "Ron Weasley"),
                FandomCharacterSpec("Tom_Riddle", "Lord Voldemort"),
                FandomCharacterSpec("Severus_Snape", "Severus Snape"),
                FandomCharacterSpec("Albus_Dumbledore", "Albus Dumbledore")
            )
        ),
        FandomPack(
            keywords = listOf("dune", "duna", "atreides", "paul"),
            title = "Duna",
            domain = "dune.fandom.com",
            characters = listOf(
                FandomCharacterSpec("Paul Atreides/2021 film", "Paul Atreides"),
                FandomCharacterSpec("Chani Kynes/2021 film", "Chani"),
                FandomCharacterSpec("Jessica Atreides/2021 film", "Lady Jessica"),
                FandomCharacterSpec("Feyd-Rautha Harkonnen/2021 film", "Feyd-Rautha"),
                FandomCharacterSpec("Vladimir Harkonnen/2021 film", "Barão Harkonnen"),
                FandomCharacterSpec("Stilgar/2021 film", "Stilgar")
            )
        )
    )

    suspend fun searchOfficialCharacterAvatars(
        rawQuery: String,
        localizedHint: String? = null
    ): List<CharacterAvatarGroupResult> = coroutineScope {
        val query = rawQuery.trim()
        if (query.isEmpty()) return@coroutineScope emptyList()

        val needle = "$query ${localizedHint.orEmpty()}".lowercase()
        val matchedPacks = franchisePacks.filter { pack ->
            pack.keywords.any { needle.contains(it) }
        }.take(2)

        val searchTerm = localizedHint?.trim()?.takeIf { it.isNotEmpty() } ?: query

        val fandomDef = async(Dispatchers.IO) {
            matchedPacks.map { pack ->
                async {
                    val items = fetchFandomAvatars(pack)
                    if (items.isNotEmpty()) {
                        CharacterAvatarGroupResult("fandom-${pack.domain}", pack.title, items)
                    } else null
                }
            }.awaitAll().filterNotNull()
        }

        val tvMazeDef = async(Dispatchers.IO) { fetchTvMazeSearchGroups(searchTerm) }
        val aniListDef = async(Dispatchers.IO) { searchAniListGroup(searchTerm) }

        val combined = buildList {
            addAll(fandomDef.await())
            addAll(tvMazeDef.await())
            aniListDef.await()?.let { add(it) }
        }
        val seenTitles = HashSet<String>()
        combined.filter { seenTitles.add(it.title.lowercase()) }
    }

    private fun fetchFandomAvatars(pack: FandomPack): List<CharacterAvatarResult> {
        val titlesParam = pack.characters.joinToString("|") { it.pageTitle }
        val url = "https://${pack.domain}/api.php?action=query&titles=${URLEncoder.encode(titlesParam, "UTF-8")}&redirects=1&prop=pageimages&pithumbsize=300&format=json"
        val body = getJsonText(url) ?: return emptyList()
        val pages = runCatching {
            json.parseToJsonElement(body).jsonObject["query"]?.jsonObject?.get("pages")?.jsonObject?.values
        }.getOrNull() ?: return emptyList()

        val displayByKey = pack.characters.mapIndexed { idx, spec ->
            spec.pageTitle.replace('_', ' ').lowercase() to (idx to spec.displayName)
        }.toMap()

        val results = mutableListOf<Pair<Int, CharacterAvatarResult>>()
        val seenUrls = HashSet<String>()
        for (el in pages) {
            val page = el.jsonObject
            val rawTitle = page["title"]?.jsonPrimitive?.content?.trim() ?: continue
            val imgUrl = page["thumbnail"]?.jsonObject?.get("source")?.jsonPrimitive?.content?.trim() ?: continue
            if (!AccessControl.isValidCharacterAvatarUrl(imgUrl) || !seenUrls.add(imgUrl)) continue

            val meta = displayByKey[rawTitle.lowercase()]
            val label = meta?.second ?: rawTitle
            results.add(
                (meta?.first ?: 999) to CharacterAvatarResult(
                    id = "fandom-${pack.domain}-${page["pageid"]?.jsonPrimitive?.intOrNull ?: results.size}",
                    name = label,
                    franchise = pack.title,
                    imageUrl = imgUrl
                )
            )
        }
        return results.sortedBy { it.first }.map { it.second }
    }

    private suspend fun fetchTvMazeSearchGroups(query: String): List<CharacterAvatarGroupResult> {
        val searchBody = getJsonText("https://api.tvmaze.com/search/shows?q=${URLEncoder.encode(query, "UTF-8")}")
            ?: return emptyList()
        val showEntries = runCatching { json.parseToJsonElement(searchBody).jsonArray }.getOrNull() ?: return emptyList()
        val topShows = showEntries.mapNotNull { el ->
            val show = el.jsonObject["show"]?.jsonObject ?: return@mapNotNull null
            val id = show["id"]?.jsonPrimitive?.intOrNull ?: return@mapNotNull null
            val name = show["name"]?.jsonPrimitive?.content?.trim() ?: return@mapNotNull null
            id to name
        }.take(3)

        return coroutineScope {
            topShows.map { (showId, showName) ->
                async(Dispatchers.IO) { fetchTvMazeShowCast(showId, showName) }
            }.awaitAll().filterNotNull()
        }
    }

    private fun fetchTvMazeShowCast(showId: Int, showTitle: String): CharacterAvatarGroupResult? {
        val body = getJsonText("https://api.tvmaze.com/shows/$showId/cast") ?: return null
        val rows = runCatching { json.parseToJsonElement(body).jsonArray }.getOrNull() ?: return null
        val seenUrls = HashSet<String>()
        val seenNames = HashSet<String>()
        val avatars = mutableListOf<CharacterAvatarResult>()

        for (el in rows) {
            val row = el.jsonObject
            val ch = row["character"]?.jsonObject ?: continue
            val charName = ch["name"]?.jsonPrimitive?.content?.trim().orEmpty()
            val imgObj = ch["image"] as? JsonObject ?: continue
            val imgUrl = (imgObj["medium"]?.jsonPrimitive?.content ?: imgObj["original"]?.jsonPrimitive?.content).orEmpty().trim()
            if (charName.isEmpty() || !AccessControl.isValidCharacterAvatarUrl(imgUrl)) continue
            if (!seenUrls.add(imgUrl) || !seenNames.add(charName.lowercase())) continue

            val actor = row["person"]?.jsonObject?.get("name")?.jsonPrimitive?.content?.trim()
            val label = if (!actor.isNullOrBlank()) "$charName ($actor)" else charName
            avatars.add(
                CharacterAvatarResult(
                    id = "tvmaze-$showId-${ch["id"]?.jsonPrimitive?.intOrNull ?: avatars.size}",
                    name = label,
                    franchise = showTitle,
                    imageUrl = imgUrl
                )
            )
            if (avatars.size >= 15) break
        }
        return if (avatars.isNotEmpty()) CharacterAvatarGroupResult("tvmaze-$showId", showTitle, avatars) else null
    }

    private fun searchAniListGroup(query: String): CharacterAvatarGroupResult? {
        val gql = """
            query (${'$'}search: String) {
              Media(search: ${'$'}search, type: ANIME, sort: POPULARITY_DESC) {
                title { romaji english }
                characters(sort: ROLE, perPage: 12) {
                  nodes {
                    id
                    name { full }
                    image { large medium }
                  }
                }
              }
            }
        """.trimIndent()

        val payloadJson = JsonObject(
            mapOf(
                "query" to kotlinx.serialization.json.JsonPrimitive(gql),
                "variables" to JsonObject(mapOf("search" to kotlinx.serialization.json.JsonPrimitive(query)))
            )
        ).toString()

        val body = runCatching {
            val req = Request.Builder()
                .url("https://graphql.anilist.co")
                .post(payloadJson.toRequestBody("application/json; charset=utf-8".toMediaType()))
                .header("Accept", "application/json")
                .header("User-Agent", "REFLIX-Character-Avatars/1.0")
                .build()
            httpClient.newCall(req).execute().use { res ->
                if (res.isSuccessful) res.body?.string() else null
            }
        }.getOrNull() ?: return null

        val media = runCatching {
            json.parseToJsonElement(body).jsonObject["data"]?.jsonObject?.get("Media")?.jsonObject
        }.getOrNull() ?: return null

        val titleObj = media["title"]?.jsonObject
        val enTitle = titleObj?.get("english")?.jsonPrimitive?.content?.takeIf { it != "null" }
        val romaji = titleObj?.get("romaji")?.jsonPrimitive?.content?.takeIf { it != "null" }
        val mediaTitle = enTitle ?: romaji ?: query

        val qTokens = query.lowercase().split(Regex("\\s+")).filter { it.length >= 3 }
        val combinedTitle = "${enTitle.orEmpty()} ${romaji.orEmpty()}".lowercase()
        if (qTokens.none { combinedTitle.contains(it) }) return null

        val nodes = media["characters"]?.jsonObject?.get("nodes") as? JsonArray ?: return null
        val avatars = nodes.mapIndexedNotNull { idx, el ->
            val node = el.jsonObject
            val charName = node["name"]?.jsonObject?.get("full")?.jsonPrimitive?.content?.trim().orEmpty()
            val imgObj = node["image"] as? JsonObject ?: return@mapIndexedNotNull null
            val imgUrl = (imgObj["large"]?.jsonPrimitive?.content ?: imgObj["medium"]?.jsonPrimitive?.content).orEmpty().trim()
            if (charName.isEmpty() || !AccessControl.isValidCharacterAvatarUrl(imgUrl)) null
            else CharacterAvatarResult(
                id = "anilist-${node["id"]?.jsonPrimitive?.intOrNull ?: idx}",
                name = charName,
                franchise = mediaTitle,
                imageUrl = imgUrl
            )
        }
        return if (avatars.isNotEmpty()) CharacterAvatarGroupResult("anilist-$mediaTitle", mediaTitle, avatars) else null
    }

    private fun getJsonText(url: String): String? = runCatching {
        val req = Request.Builder()
            .url(url)
            .header("Accept", "application/json")
            .header("User-Agent", "REFLIX-Character-Avatars/1.0")
            .build()
        httpClient.newCall(req).execute().use { res ->
            if (res.isSuccessful) res.body?.string() else null
        }
    }.getOrNull()
}
