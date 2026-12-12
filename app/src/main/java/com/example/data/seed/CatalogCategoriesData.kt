package com.example.data.seed

import com.example.data.model.CategoryShelfConfig

object CatalogCategoriesData {
    val CHRISTMAS_MOVIE_TMDB_IDS: Set<Int> = setOf(
        771, 772, 10719, 508965, 360920, 8871, 1581, 527774
    )

    val CHRISTMAS_TV_TMDB_IDS: Set<Int> = setOf(
        88329, 95479, 194766, 94954, 114410
    )

    val PORTUGUESE_CATEGORY_SHELVES: List<CategoryShelfConfig> = listOf(
        CategoryShelfConfig(
            id = "filmes-de-natal",
            titleFallback = "Filmes de Natal",
            movieGenreExpr = "35|10751|16|14",
            tvGenreExpr = "35|10751",
            seedGenreIds = listOf(10751, 35, 16, 14),
            supportedScopes = setOf("all", "movie"),
            tmdbExtraParams = mapOf("with_keywords" to "207317", "vote_count.gte" to "120")
        ),
        CategoryShelfConfig(
            id = "espetaculos-de-natal",
            titleFallback = "Espetáculos de Natal",
            movieGenreExpr = "35|10751",
            tvGenreExpr = "35|10751|18|10759",
            seedGenreIds = listOf(10751, 35, 10759, 18),
            supportedScopes = setOf("all", "tv"),
            tmdbExtraParams = mapOf("with_keywords" to "207317", "vote_count.gte" to "20")
        ),
        CategoryShelfConfig(
            id = "acao-aventura",
            titleFallback = "Ação e Aventura",
            movieGenreExpr = "28|12",
            tvGenreExpr = "10759",
            seedGenreIds = listOf(28, 12, 10759)
        ),
        CategoryShelfConfig(
            id = "ficcao-fantasia",
            titleFallback = "Ficção Científica e Fantasia",
            movieGenreExpr = "878|14",
            tvGenreExpr = "10765",
            seedGenreIds = listOf(878, 14, 10765)
        ),
        CategoryShelfConfig(
            id = "lancamentos-recentes",
            titleFallback = "Lançamentos e Novidades",
            movieGenreExpr = "28|12|878|35|18|27",
            tvGenreExpr = "10759|10765|18|35|9648",
            seedGenreIds = listOf(28, 878, 35, 27, 16),
            tmdbSort = "primary_release_date.desc",
            tmdbExtraParams = mapOf("vote_count.gte" to "180")
        ),
        CategoryShelfConfig(
            id = "romance",
            titleFallback = "Romance",
            movieGenreExpr = "10749",
            tvGenreExpr = "10749|18",
            seedGenreIds = listOf(10749)
        ),
        CategoryShelfConfig(
            id = "drama",
            titleFallback = "Drama",
            movieGenreExpr = "18",
            tvGenreExpr = "18",
            seedGenreIds = listOf(18)
        ),
        CategoryShelfConfig(
            id = "comedia",
            titleFallback = "Comédia",
            movieGenreExpr = "35",
            tvGenreExpr = "35",
            seedGenreIds = listOf(35)
        ),
        CategoryShelfConfig(
            id = "animacao",
            titleFallback = "Animação",
            movieGenreExpr = "16",
            tvGenreExpr = "16",
            seedGenreIds = listOf(16)
        ),
        CategoryShelfConfig(
            id = "crime-suspense",
            titleFallback = "Crime e Suspense",
            movieGenreExpr = "80|53",
            tvGenreExpr = "80|9648",
            seedGenreIds = listOf(80, 53, 9648)
        ),
        CategoryShelfConfig(
            id = "aclamados-critica",
            titleFallback = "Aclamados pela Crítica",
            movieGenreExpr = "18|80|878|53",
            tvGenreExpr = "18|80|10765",
            seedGenreIds = listOf(18, 80, 878),
            tmdbSort = "vote_average.desc",
            tmdbExtraParams = mapOf("vote_count.gte" to "1500")
        ),
        CategoryShelfConfig(
            id = "terror-misterio",
            titleFallback = "Terror e Mistério",
            movieGenreExpr = "27|9648",
            tvGenreExpr = "9648",
            seedGenreIds = listOf(27, 9648)
        ),
        CategoryShelfConfig(
            id = "maratonas-viciantes",
            titleFallback = "Maratonas Viciantes",
            movieGenreExpr = "53|80|12",
            tvGenreExpr = "18|80|10765|9648",
            seedGenreIds = listOf(18, 80, 10765, 9648)
        ),
        CategoryShelfConfig(
            id = "misterio-investigacao",
            titleFallback = "Mistério e Investigação",
            movieGenreExpr = "9648|53",
            tvGenreExpr = "9648|80",
            seedGenreIds = listOf(9648, 53, 80)
        ),
        CategoryShelfConfig(
            id = "familia",
            titleFallback = "Família",
            movieGenreExpr = "10751",
            tvGenreExpr = "10751",
            seedGenreIds = listOf(10751, 16)
        ),
        CategoryShelfConfig(
            id = "classicos-imperdiveis",
            titleFallback = "Clássicos Imperdíveis",
            movieGenreExpr = "18|80|12|878",
            tvGenreExpr = "18|80|10759",
            seedGenreIds = listOf(18, 80, 12),
            tmdbSort = "vote_count.desc",
            tmdbExtraParams = mapOf("vote_count.gte" to "3000")
        )
    )
}
