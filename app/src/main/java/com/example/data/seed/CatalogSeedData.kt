package com.example.data.seed

import com.example.data.model.CastMember
import com.example.data.model.Genre
import com.example.data.model.MediaItem
import com.example.data.model.MediaPalette
import com.example.data.model.MediaType
import com.example.data.model.SeasonSummary

object CatalogSeedData {
    val PORTUGUESE_GENRES: List<Genre> = listOf(
        Genre(28, "Ação"),
        Genre(12, "Aventura"),
        Genre(16, "Animação"),
        Genre(35, "Comédia"),
        Genre(80, "Crime"),
        Genre(18, "Drama"),
        Genre(10751, "Família"),
        Genre(14, "Fantasia"),
        Genre(27, "Terror"),
        Genre(9648, "Mistério"),
        Genre(10749, "Romance"),
        Genre(878, "Ficção Científica"),
        Genre(53, "Suspense")
    )

    private fun seed(
        id: Int,
        type: MediaType,
        title: String,
        originalTitle: String,
        overview: String,
        year: Int,
        rating: Double,
        genreIds: List<Int>,
        genres: List<String>,
        directorOrCreator: String,
        posterUrl: String = "",
        backdropUrl: String = "",
        logoUrl: String? = null,
        runtime: Int? = null,
        maturity: String? = null,
        studios: List<String> = emptyList(),
        seasons: List<Pair<String, Int>> = emptyList(),
        cast: List<Pair<String, String>> = emptyList(),
        palette: Triple<Long, Long, Long> = Triple(0xFF141824, 0xFF283044, 0xFFE50914)
    ): MediaItem {
        return MediaItem(
            id = id,
            type = type,
            title = title,
            originalTitle = originalTitle,
            overview = overview,
            posterUrl = posterUrl,
            backdropUrl = backdropUrl.ifBlank { posterUrl },
            logoUrl = logoUrl,
            releaseYear = year,
            rating = rating,
            runtime = runtime?.let { "${it}m" },
            maturityRating = maturity,
            genres = genres,
            genreIds = genreIds,
            directorOrCreator = directorOrCreator,
            studios = studios,
            seasons = seasons.mapIndexed { idx, (sName, epCount) ->
                SeasonSummary(id = idx + 1, seasonNumber = idx + 1, name = sName, episodeCount = epCount)
            },
            numberOfSeasons = if (type == MediaType.tv && seasons.isNotEmpty()) seasons.size else null,
            cast = cast.mapIndexed { idx, (actor, role) ->
                CastMember(id = id * 100 + idx, name = actor, character = role)
            },
            palette = MediaPalette(palette.first, palette.second, palette.third),
            popularity = rating * 100.0
        )
    }

    val CURATED_CATALOG: List<MediaItem> = listOf(
        seed(
            id = 693134, type = MediaType.movie, title = "Duna: Parte Dois", originalTitle = "Dune: Part Two",
            overview = "Paul Atreides se une a Chani e aos Fremen em uma jornada de vingança contra os conspiradores que destruíram sua família, enfrentando uma escolha entre o amor de sua vida e o destino do universo conhecido.",
            year = 2024, rating = 8.2, genreIds = listOf(878, 12), genres = listOf("Ficção Científica", "Aventura"),
            directorOrCreator = "Denis Villeneuve", runtime = 166,
            posterUrl = "/src/assets/images/hero_sci_fi_desert_1796248204353.jpg",
            logoUrl = "https://image.tmdb.org/t/p/w500/zH4h1hP7djDgh3oQDWRDOyhRXFx.png",
            studios = listOf("Legendary Pictures", "Warner Bros. Pictures"),
            cast = listOf("Timothée Chalamet" to "Paul Atreides", "Zendaya" to "Chani", "Rebecca Ferguson" to "Jessica", "Javier Bardem" to "Stilgar"),
            palette = Triple(0xFF2B1D12, 0xFF7C4A1D, 0xFFF59E0B)
        ),
        seed(
            id = 157336, type = MediaType.movie, title = "Interestelar", originalTitle = "Interstellar",
            overview = "As reservas naturais da Terra estão chegando ao fim e um grupo de astronautas recebe a missão de verificar possíveis planetas para receberem a população mundial, possibilitando a continuação da espécie.",
            year = 2014, rating = 8.4, genreIds = listOf(12, 18, 878), genres = listOf("Aventura", "Drama", "Ficção Científica"),
            directorOrCreator = "Christopher Nolan", runtime = 169,
            posterUrl = "/src/assets/images/poster_orbital_odyssey_1796248203524.jpg",
            logoUrl = "https://image.tmdb.org/t/p/w500/7GN6eZ1xw4apwobsmohLtgZB6K6.png",
            studios = listOf("Syncopy", "Paramount Pictures", "Warner Bros. Pictures"),
            cast = listOf("Matthew McConaughey" to "Cooper", "Anne Hathaway" to "Brand", "Jessica Chastain" to "Murph"),
            palette = Triple(0xFF0B1220, 0xFF1E3A5F, 0xFF60A5FA)
        ),
        seed(
            id = 1396, type = MediaType.tv, title = "Breaking Bad", originalTitle = "Breaking Bad",
            overview = "Ao saber que tem câncer terminal, um professor de química do ensino médio passa a fabricar e vender metanfetamina ao lado de um ex-aluno para garantir o futuro financeiro da família.",
            year = 2008, rating = 8.9, genreIds = listOf(18, 80), genres = listOf("Drama", "Crime"),
            directorOrCreator = "Vince Gilligan",
            posterUrl = "/src/assets/images/poster_desert_chemist_1796248205478.jpg",
            logoUrl = "https://image.tmdb.org/t/p/w500/6BjramNwtBRofUaARi3GON4VXGo.png",
            seasons = listOf("Temporada 1" to 7, "Temporada 2" to 13, "Temporada 3" to 13, "Temporada 4" to 13, "Temporada 5" to 16),
            cast = listOf("Bryan Cranston" to "Walter White", "Aaron Paul" to "Jesse Pinkman", "Anna Gunn" to "Skyler White"),
            palette = Triple(0xFF1A2417, 0xFF4A5D23, 0xFFEAB308)
        ),
        seed(
            id = 1399, type = MediaType.tv, title = "Game of Thrones", originalTitle = "Game of Thrones",
            overview = "Em uma terra onde os verões podem durar vários anos e o inverno toda uma vida, nove famílias nobres lutam pelo controle da terra mítica de Westeros enquanto um antigo inimigo retorna.",
            year = 2011, rating = 8.4, genreIds = listOf(10765, 18, 14, 28), genres = listOf("Fantasia", "Drama", "Ação"),
            directorOrCreator = "David Benioff & D. B. Weiss",
            posterUrl = "/src/assets/images/poster_northern_realm_1796248205735.jpg",
            logoUrl = "https://image.tmdb.org/t/p/w500/mRZyf33e4JgqqV8Rz96kQf0qeGv.png",
            seasons = listOf("Temporada 1" to 10, "Temporada 2" to 10, "Temporada 3" to 10, "Temporada 4" to 10, "Temporada 5" to 10, "Temporada 6" to 10, "Temporada 7" to 7, "Temporada 8" to 6),
            cast = listOf("Emilia Clarke" to "Daenerys Targaryen", "Kit Harington" to "Jon Snow", "Peter Dinklage" to "Tyrion Lannister"),
            palette = Triple(0xFF182026, 0xFF37474F, 0xFF90A4AE)
        ),
        seed(
            id = 155, type = MediaType.movie, title = "Batman: O Cavaleiro das Trevas", originalTitle = "The Dark Knight",
            overview = "Com a ajuda de Jim Gordon e Harvey Dent, Batman tenta desmantelar as organizações criminosas de Gotham, mas logo enfrenta o caos instaurado por um gênio do crime conhecido como Coringa.",
            year = 2008, rating = 8.5, genreIds = listOf(18, 28, 80, 53), genres = listOf("Drama", "Ação", "Crime", "Suspense"),
            directorOrCreator = "Christopher Nolan", runtime = 152,
            posterUrl = "/src/assets/images/poster_noir_metropolis_1796248205363.jpg",
            logoUrl = "https://image.tmdb.org/t/p/w500/a81Z8kOicXWu2Iq1sMBn6jKztJz.png",
            cast = listOf("Christian Bale" to "Bruce Wayne", "Heath Ledger" to "Coringa", "Aaron Eckhart" to "Harvey Dent"),
            palette = Triple(0xFF0F172A, 0xFF1E293B, 0xFF38BDF8)
        ),
        seed(
            id = 872585, type = MediaType.movie, title = "Oppenheimer", originalTitle = "Oppenheimer",
            overview = "A história do físico teórico J. Robert Oppenheimer e o seu papel decisivo no desenvolvimento da bomba atômica durante a Segunda Guerra Mundial no Projeto Manhattan.",
            year = 2023, rating = 8.1, genreIds = listOf(18, 36), genres = listOf("Drama"),
            directorOrCreator = "Christopher Nolan", runtime = 181,
            logoUrl = "https://image.tmdb.org/t/p/w500/e0NcrovoxPi2ZI7rTFzymjN96U8.png",
            cast = listOf("Cillian Murphy" to "J. Robert Oppenheimer", "Emily Blunt" to "Kitty Oppenheimer", "Robert Downey Jr." to "Lewis Strauss"),
            palette = Triple(0xFF27130A, 0xFF7C2D12, 0xFFFB923C)
        ),
        seed(
            id = 27205, type = MediaType.movie, title = "A Origem", originalTitle = "Inception",
            overview = "Dom Cobb é um ladrão habilidoso que extrai segredos valiosos do subconsciente durante o estado de sonho. Agora ele recebe uma chance de redenção ao realizar a tarefa inversa: plantar uma ideia.",
            year = 2010, rating = 8.4, genreIds = listOf(28, 878, 12), genres = listOf("Ação", "Ficção Científica", "Aventura"),
            directorOrCreator = "Christopher Nolan", runtime = 148,
            logoUrl = "https://image.tmdb.org/t/p/w500/xxgYI7UcYiFalWa8EimBSoc7dlT.png",
            cast = listOf("Leonardo DiCaprio" to "Dom Cobb", "Joseph Gordon-Levitt" to "Arthur", "Elliot Page" to "Ariadne"),
            palette = Triple(0xFF131D2E, 0xFF2B4263, 0xFF93C5FD)
        ),
        seed(
            id = 66732, type = MediaType.tv, title = "Stranger Things", originalTitle = "Stranger Things",
            overview = "Quando um garoto desaparece na pequena cidade de Hawkins, seus amigos, sua família e a polícia local descobrem um mistério envolvendo experimentos secretos e forças sobrenaturais.",
            year = 2016, rating = 8.6, genreIds = listOf(18, 14, 878, 53), genres = listOf("Drama", "Fantasia", "Ficção Científica"),
            directorOrCreator = "Matt & Ross Duffer",
            logoUrl = "https://image.tmdb.org/t/p/w500/tFKeQ91EeyMfMEwA59nzjhKbNkT.png",
            seasons = listOf("Temporada 1" to 8, "Temporada 2" to 9, "Temporada 3" to 8, "Temporada 4" to 9),
            cast = listOf("Millie Bobby Brown" to "Eleven", "Finn Wolfhard" to "Mike Wheeler", "David Harbour" to "Jim Hopper"),
            palette = Triple(0xFF240B14, 0xFF6B1229, 0xFFF43F5E)
        ),
        seed(
            id = 100088, type = MediaType.tv, title = "The Last of Us", originalTitle = "The Last of Us",
            overview = "Vinte anos após a destruição da civilização moderna por uma infecção fúngica, Joel é contratado para tirar Ellie de uma zona de quarentena opressiva em uma jornada brutal pelos Estados Unidos.",
            year = 2023, rating = 8.6, genreIds = listOf(18), genres = listOf("Drama", "Aventura"),
            directorOrCreator = "Craig Mazin & Neil Druckmann",
            logoUrl = "https://image.tmdb.org/t/p/w500/1RbjFHK2kCDoRk1gQKjYI809YTw.png",
            seasons = listOf("Temporada 1" to 9, "Temporada 2" to 7),
            cast = listOf("Pedro Pascal" to "Joel", "Bella Ramsey" to "Ellie"),
            palette = Triple(0xFF162119, 0xFF2F4534, 0xFF4ADE80)
        ),
        seed(
            id = 496243, type = MediaType.movie, title = "Parasita", originalTitle = "Gisaengchung",
            overview = "Toda a família de Ki-taek está desempregada, vivendo em um porão sujo e apertado. Uma obra do acaso faz com que o filho consiga aulas de inglês com uma família riquíssima.",
            year = 2019, rating = 8.5, genreIds = listOf(18, 53), genres = listOf("Drama", "Suspense"),
            directorOrCreator = "Bong Joon-ho", runtime = 133,
            logoUrl = "https://image.tmdb.org/t/p/w500/ns6iycaZP1AY6EY3OJux2NP5s4.png",
            cast = listOf("Song Kang-ho" to "Ki-taek", "Lee Sun-kyun" to "Dong-ik", "Cho Yeo-jeong" to "Yeon-gyo"),
            palette = Triple(0xFF18181B, 0xFF3F3F46, 0xFFA1A1AA)
        ),
        seed(
            id = 95396, type = MediaType.tv, title = "Ruptura", originalTitle = "Severance",
            overview = "Mark lidera uma equipe de funcionários cujas memórias foram divididas cirurgicamente entre a vida no trabalho e a vida pessoal. Quando um colega misterioso surge fora do escritório, a verdade começa a aparecer.",
            year = 2022, rating = 8.4, genreIds = listOf(18, 878, 53), genres = listOf("Drama", "Ficção Científica", "Suspense"),
            directorOrCreator = "Dan Erickson",
            logoUrl = "https://image.tmdb.org/t/p/w500/jGScBKQNU5LUtF0agAse7o7wL8r.png",
            seasons = listOf("Temporada 1" to 9, "Temporada 2" to 10),
            cast = listOf("Adam Scott" to "Mark Scout", "Britt Lower" to "Helly R.", "Zach Cherry" to "Dylan George"),
            palette = Triple(0xFF0D1F22, 0xFF1D4D57, 0xFF2DD4BF)
        ),
        seed(
            id = 335984, type = MediaType.movie, title = "Blade Runner 2049", originalTitle = "Blade Runner 2049",
            overview = "Após descobrir um segredo enterrado há muito tempo que tem o potencial de mergulhar o que resta da sociedade no caos, um novo Blade Runner parte em busca de Rick Deckard.",
            year = 2017, rating = 7.6, genreIds = listOf(878, 18), genres = listOf("Ficção Científica", "Drama"),
            directorOrCreator = "Denis Villeneuve", runtime = 164,
            logoUrl = "https://image.tmdb.org/t/p/w500/geRnn2ar6zEK7gXJzDVaapkngtW.png",
            cast = listOf("Ryan Gosling" to "K", "Harrison Ford" to "Rick Deckard", "Ana de Armas" to "Joi"),
            palette = Triple(0xFF2B160C, 0xFF7A3317, 0xFFF97316)
        ),
        seed(
            id = 94997, type = MediaType.tv, title = "A Casa do Dragão", originalTitle = "House of the Dragon",
            overview = "Duzentos anos antes dos eventos de Game of Thrones, a Casa Targaryen governa os Sete Reinos no auge de seu poder, até que uma disputa sucessória desencadeia uma guerra civil.",
            year = 2022, rating = 8.4, genreIds = listOf(14, 18, 28), genres = listOf("Fantasia", "Drama", "Ação"),
            directorOrCreator = "Ryan Condal & George R. R. Martin",
            logoUrl = "https://image.tmdb.org/t/p/w500/vIprMXDcEruwpW4aL5PMTQrkljb.png",
            seasons = listOf("Temporada 1" to 10, "Temporada 2" to 8),
            cast = listOf("Emma D’Arcy" to "Rhaenyra Targaryen", "Matt Smith" to "Daemon Targaryen", "Olivia Cooke" to "Alicent Hightower"),
            palette = Triple(0xFF1F1215, 0xFF541F27, 0xFFF87171)
        ),
        seed(
            id = 1429, type = MediaType.tv, title = "Attack on Titan", originalTitle = "Shingeki no Kyojin",
            overview = "Centenas de anos atrás, a humanidade foi quase exterminada por titãs gigantes. Os sobreviventes vivem cercados por muralhas colossais até que um ataque muda tudo.",
            year = 2013, rating = 8.7, genreIds = listOf(16, 28, 18, 14), genres = listOf("Animação", "Ação", "Drama", "Fantasia"),
            directorOrCreator = "Hajime Isayama",
            logoUrl = "https://image.tmdb.org/t/p/w500/qSntvVN1vTFZJQRcUzzAPcb0KPO.png",
            seasons = listOf("Temporada 1" to 25, "Temporada 2" to 12, "Temporada 3" to 22, "Temporada 4" to 30),
            cast = listOf("Yuki Kaji" to "Eren Yeager", "Yui Ishikawa" to "Mikasa Ackerman"),
            palette = Triple(0xFF1C1917, 0xFF44403C, 0xFFD6D3D1)
        ),
        seed(
            id = 550, type = MediaType.movie, title = "Clube da Luta", originalTitle = "Fight Club",
            overview = "Um homem deprimido que sofre de insônia conhece um estranho vendedor de sabonetes chamado Tyler Durden e juntos formam um clube de luta clandestino que evolui para algo muito maior.",
            year = 1999, rating = 8.4, genreIds = listOf(18, 53), genres = listOf("Drama", "Suspense"),
            directorOrCreator = "David Fincher", runtime = 139,
            logoUrl = "https://image.tmdb.org/t/p/w500/lyFSC5i078jk12aNH4wUCNbCV8e.png",
            cast = listOf("Edward Norton" to "Narrador", "Brad Pitt" to "Tyler Durden", "Helena Bonham Carter" to "Marla Singer"),
            palette = Triple(0xFF1D1424, 0xFF4C1D4B, 0xFFE879F9)
        ),
        seed(
            id = 313369, type = MediaType.movie, title = "La La Land: Cantando Estações", originalTitle = "La La Land",
            overview = "Ao chegar a Los Angeles, o pianista de jazz Sebastian conhece a aspirante a atriz Mia, e os dois se apaixonam perdidamente enquanto perseguem seus sonhos.",
            year = 2016, rating = 7.9, genreIds = listOf(10749, 18, 35), genres = listOf("Romance", "Drama", "Comédia"),
            directorOrCreator = "Damien Chazelle", runtime = 128,
            logoUrl = "https://image.tmdb.org/t/p/w500/zydII4ujEHGExm5q1kELYzHdxpZ.png",
            cast = listOf("Ryan Gosling" to "Sebastian Wilder", "Emma Stone" to "Mia Dolan"),
            palette = Triple(0xFF1F1646, 0xFF6D28D9, 0xFFFACC15)
        ),
        seed(
            id = 11036, type = MediaType.movie, title = "Diário de uma Paixão", originalTitle = "The Notebook",
            overview = "Na década de 1940, um jovem operário se apaixona perdidamente pela filha de uma família rica, enfrentando diferenças sociais e a separação da guerra.",
            year = 2004, rating = 7.9, genreIds = listOf(10749, 18), genres = listOf("Romance", "Drama"),
            directorOrCreator = "Nick Cassavetes", runtime = 123,
            logoUrl = "https://image.tmdb.org/t/p/w500/wFGND0gdewVENSu9JbECaGaHeTU.png",
            cast = listOf("Ryan Gosling" to "Noah Calhoun", "Rachel McAdams" to "Allie Hamilton"),
            palette = Triple(0xFF2B1814, 0xFF7C2D12, 0xFFFDA4AF)
        ),
        seed(
            id = 91239, type = MediaType.tv, title = "Bridgerton", originalTitle = "Bridgerton",
            overview = "Oito irmãos unidos da alta sociedade londrina buscam o amor e a felicidade em meio a bailes deslumbrantes e segredos revelados por Lady Whistledown.",
            year = 2020, rating = 8.1, genreIds = listOf(10749, 18), genres = listOf("Romance", "Drama"),
            directorOrCreator = "Chris Van Dusen",
            logoUrl = "https://image.tmdb.org/t/p/w500/bNWjCKZJTDKce8fuyRHSQ3B78ph.png",
            seasons = listOf("Temporada 1" to 8, "Temporada 2" to 8, "Temporada 3" to 8),
            cast = listOf("Nicola Coughlan" to "Penelope Featherington", "Luke Newton" to "Colin Bridgerton"),
            palette = Triple(0xFF16213E, 0xFF4338CA, 0xFF93C5FD)
        ),
        seed(
            id = 569094, type = MediaType.movie, title = "Homem-Aranha: Através do Aranhaverso", originalTitle = "Spider-Man: Across the Spider-Verse",
            overview = "Miles Morales é catapultado através do Multiverso, onde encontra uma equipe de Pessoas-Aranha encarregada de proteger a existência de todos os mundos.",
            year = 2023, rating = 8.4, genreIds = listOf(16, 28, 12, 878), genres = listOf("Animação", "Ação", "Aventura", "Ficção Científica"),
            directorOrCreator = "Joaquim Dos Santos, Kemp Powers & Justin K. Thompson", runtime = 140,
            studios = listOf("Sony Pictures Animation", "Columbia Pictures", "Marvel Entertainment"),
            cast = listOf("Shameik Moore" to "Miles Morales", "Hailee Steinfeld" to "Gwen Stacy", "Oscar Isaac" to "Miguel O’Hara"),
            palette = Triple(0xFF2B0B1D, 0xFF7E1D4F, 0xFFFB7185)
        ),
        seed(
            id = 299534, type = MediaType.movie, title = "Vingadores: Ultimato", originalTitle = "Avengers: Endgame",
            overview = "Após os eventos devastadores de Guerra Infinita, os Vingadores remanescentes se reúnem para reverter as ações de Thanos e restaurar o equilíbrio do universo.",
            year = 2019, rating = 8.3, genreIds = listOf(12, 878, 28), genres = listOf("Aventura", "Ficção Científica", "Ação"),
            directorOrCreator = "Anthony Russo & Joe Russo", runtime = 181,
            studios = listOf("Marvel Studios"),
            cast = listOf("Robert Downey Jr." to "Tony Stark", "Chris Evans" to "Steve Rogers", "Scarlett Johansson" to "Natasha Romanoff"),
            palette = Triple(0xFF191432, 0xFF4C1D95, 0xFFA78BFA)
        ),
        seed(
            id = 361743, type = MediaType.movie, title = "Top Gun: Maverick", originalTitle = "Top Gun: Maverick",
            overview = "Depois de mais de trinta anos servindo como um dos melhores aviadores da Marinha, Pete Mitchell precisa treinar um grupo de graduados da Top Gun para uma missão arriscada.",
            year = 2022, rating = 8.2, genreIds = listOf(28, 18), genres = listOf("Ação", "Drama"),
            directorOrCreator = "Joseph Kosinski", runtime = 131,
            studios = listOf("Paramount Pictures", "Skydance Media"),
            cast = listOf("Tom Cruise" to "Pete Maverick Mitchell", "Miles Teller" to "Bradley Bradshaw", "Jennifer Connelly" to "Penny Benjamin"),
            palette = Triple(0xFF1E293B, 0xFF7C2D12, 0xFFF59E0B)
        ),
        seed(
            id = 1100782, type = MediaType.movie, title = "Sorria 2", originalTitle = "Smile 2",
            overview = "Prestes a embarcar em uma nova turnê mundial, a estrela pop Skye Riley começa a vivenciar eventos cada vez mais aterrorizantes e inexplicáveis.",
            year = 2024, rating = 6.9, genreIds = listOf(27, 9648), genres = listOf("Terror", "Mistério"),
            directorOrCreator = "Parker Finn", runtime = 127,
            studios = listOf("Paramount Pictures", "Temple Hill Entertainment"),
            cast = listOf("Naomi Scott" to "Skye Riley", "Rosemarie DeWitt" to "Elizabeth Riley", "Lukas Gage" to "Lewis"),
            palette = Triple(0xFF280D0D, 0xFF7F1D1D, 0xFFEF4444)
        ),
        seed(
            id = 419430, type = MediaType.movie, title = "Corra!", originalTitle = "Get Out",
            overview = "Chris está ansioso para conhecer os pais de sua namorada Rose durante um fim de semana no interior, mas comportamentos estranhos revelam uma verdade perturbadora.",
            year = 2017, rating = 7.6, genreIds = listOf(9648, 53, 27), genres = listOf("Mistério", "Suspense", "Terror"),
            directorOrCreator = "Jordan Peele", runtime = 104,
            studios = listOf("Blumhouse Productions", "Monkeypaw Productions"),
            cast = listOf("Daniel Kaluuya" to "Chris Washington", "Allison Williams" to "Rose Armitage"),
            palette = Triple(0xFF14191F, 0xFF334155, 0xFF94A3B8)
        ),
        seed(
            id = 1022789, type = MediaType.movie, title = "Divertida Mente 2", originalTitle = "Inside Out 2",
            overview = "Com a chegada da adolescência de Riley, novas emoções lideradas pela Ansiedade assumem a sala de controle e abalam o equilíbrio da mente.",
            year = 2024, rating = 7.6, genreIds = listOf(16, 10751, 12, 35), genres = listOf("Animação", "Família", "Aventura", "Comédia"),
            directorOrCreator = "Kelsey Mann", runtime = 97, maturity = "PG",
            studios = listOf("Pixar", "Walt Disney Pictures"),
            cast = listOf("Amy Poehler" to "Alegria", "Maya Hawke" to "Ansiedade"),
            palette = Triple(0xFF1D2452, 0xFFC2410C, 0xFFFB923C)
        ),
        seed(
            id = 346698, type = MediaType.movie, title = "Barbie", originalTitle = "Barbie",
            overview = "Depois de sofrer uma crise existencial na Barbielândia, Barbie e Ken partem para o mundo real em busca de autoconhecimento e respostas.",
            year = 2023, rating = 7.0, genreIds = listOf(35, 12, 14), genres = listOf("Comédia", "Aventura", "Fantasia"),
            directorOrCreator = "Greta Gerwig", runtime = 114,
            studios = listOf("Warner Bros. Pictures", "LuckyChap Entertainment"),
            cast = listOf("Margot Robbie" to "Barbie", "Ryan Gosling" to "Ken"),
            palette = Triple(0xFF500724, 0xFFDB2777, 0xFFF472B6)
        ),
        seed(
            id = 603692, type = MediaType.movie, title = "John Wick 4: Baba Yaga", originalTitle = "John Wick: Chapter 4",
            overview = "Com o preço por sua cabeça aumentando sem parar, John Wick enfrenta a Alta Cúpula global em uma guerra implacável de Nova York a Paris e Tóquio.",
            year = 2023, rating = 7.7, genreIds = listOf(28, 53, 80), genres = listOf("Ação", "Suspense", "Crime"),
            directorOrCreator = "Chad Stahelski", runtime = 170,
            studios = listOf("Lionsgate", "Thunder Road"),
            cast = listOf("Keanu Reeves" to "John Wick", "Donnie Yen" to "Caine"),
            palette = Triple(0xFF140F24, 0xFF4C1D95, 0xFFF43F5E)
        ),
        seed(
            id = 238, type = MediaType.movie, title = "O Poderoso Chefão", originalTitle = "The Godfather",
            overview = "O patriarca idoso de uma dinastia do crime organizado em Nova York transfere o controle de seu império clandestino para seu filho mais novo relutante.",
            year = 1972, rating = 8.7, genreIds = listOf(18, 80), genres = listOf("Drama", "Crime"),
            directorOrCreator = "Francis Ford Coppola", runtime = 175,
            studios = listOf("Paramount Pictures", "Alfran Productions"),
            cast = listOf("Marlon Brando" to "Don Vito Corleone", "Al Pacino" to "Michael Corleone"),
            palette = Triple(0xFF1C120B, 0xFF4A2B13, 0xFFD97706)
        ),
        seed(
            id = 680, type = MediaType.movie, title = "Pulp Fiction: Tempo de Violência", originalTitle = "Pulp Fiction",
            overview = "As vidas de dois assassinos da máfia, um boxeador, um gângster e sua esposa se entrelaçam em quatro histórias de violência e redenção em Los Angeles.",
            year = 1994, rating = 8.5, genreIds = listOf(53, 80, 18), genres = listOf("Suspense", "Crime", "Drama"),
            directorOrCreator = "Quentin Tarantino", runtime = 154,
            studios = listOf("Miramax", "A Band Apart"),
            cast = listOf("John Travolta" to "Vincent Vega", "Samuel L. Jackson" to "Jules Winnfield", "Uma Thurman" to "Mia Wallace"),
            palette = Triple(0xFF26140D, 0xFF991B1B, 0xFFFACC15)
        ),
        seed(
            id = 545611, type = MediaType.movie, title = "Tudo em Todo o Lugar ao Mesmo Tempo", originalTitle = "Everything Everywhere All at Once",
            overview = "Uma imigrante chinesa de meia-idade é envolvida em uma aventura insana através do multiverso, onde só ela pode salvar a existência conectando outras vidas possíveis.",
            year = 2022, rating = 7.8, genreIds = listOf(28, 12, 878, 35), genres = listOf("Ação", "Aventura", "Ficção Científica", "Comédia"),
            directorOrCreator = "Daniel Kwan & Daniel Scheinert", runtime = 139,
            studios = listOf("A24", "AGBO"),
            cast = listOf("Michelle Yeoh" to "Evelyn Quan Wang", "Ke Huy Quan" to "Waymond Wang"),
            palette = Triple(0xFF1A1230, 0xFF6D28D9, 0xFF22D3EE)
        ),
        seed(
            id = 9806, type = MediaType.movie, title = "Os Incríveis", originalTitle = "The Incredibles",
            overview = "Uma família de super-heróis aposentados é forçada a voltar à ativa quando um novo vilão coloca o mundo em perigo.",
            year = 2004, rating = 7.7, genreIds = listOf(28, 12, 16, 10751), genres = listOf("Ação", "Aventura", "Animação", "Família"),
            directorOrCreator = "Brad Bird", runtime = 115, maturity = "PG",
            studios = listOf("Pixar", "Walt Disney Pictures"),
            palette = Triple(0xFF2B0D0D, 0xFFB91C1C, 0xFFFACC15)
        ),
        seed(
            id = 60574, type = MediaType.tv, title = "Peaky Blinders: Sangue, Apostas e Navalhas", originalTitle = "Peaky Blinders",
            overview = "Uma gangue notória atua na Birmingham de 1919 sob a liderança ambiciosa e calculista de Tommy Shelby, decidido a subir no poder a qualquer custo.",
            year = 2013, rating = 8.5, genreIds = listOf(18, 80), genres = listOf("Drama", "Crime"),
            directorOrCreator = "Steven Knight",
            seasons = listOf("Temporada 1" to 6, "Temporada 2" to 6, "Temporada 3" to 6, "Temporada 4" to 6, "Temporada 5" to 6, "Temporada 6" to 6),
            palette = Triple(0xFF18181B, 0xFF3F3F46, 0xFFF59E0B)
        ),
        seed(
            id = 1398, type = MediaType.tv, title = "Família Soprano", originalTitle = "The Sopranos",
            overview = "O chefe da máfia de Nova Jersey, Tony Soprano, tenta equilibrar os problemas de sua família doméstica com a organização criminosa que lidera enquanto faz terapia em segredo.",
            year = 1999, rating = 8.6, genreIds = listOf(18, 80), genres = listOf("Drama", "Crime"),
            directorOrCreator = "David Chase",
            seasons = listOf("Temporada 1" to 13, "Temporada 2" to 13, "Temporada 3" to 13, "Temporada 4" to 13, "Temporada 5" to 13, "Temporada 6" to 21),
            palette = Triple(0xFF1A1512, 0xFF4A3525, 0xFFEF4444)
        ),
        seed(
            id = 70523, type = MediaType.tv, title = "Dark", originalTitle = "Dark",
            overview = "O desaparecimento de uma criança leva quatro famílias desesperadas da cidade alemã de Winden a desvendar um mistério envolvendo viagens no tempo através de três gerações.",
            year = 2017, rating = 8.4, genreIds = listOf(80, 18, 10765, 9648), genres = listOf("Crime", "Drama", "Ficção Científica e Fantasia", "Mistério"),
            directorOrCreator = "Baran bo Odar & Jantje Friese",
            seasons = listOf("Ciclo 1" to 10, "Ciclo 2" to 8, "Ciclo 3" to 8),
            palette = Triple(0xFF0F172A, 0xFF334155, 0xFFFACC15)
        ),
        seed(
            id = 136315, type = MediaType.tv, title = "O Urso", originalTitle = "The Bear",
            overview = "Um jovem chef de alta gastronomia retorna a Chicago para administrar a modesta lanchonete de sua família após uma tragédia pessoal.",
            year = 2022, rating = 8.2, genreIds = listOf(18, 35), genres = listOf("Drama", "Comédia"),
            directorOrCreator = "Christopher Storer",
            seasons = listOf("Temporada 1" to 8, "Temporada 2" to 10, "Temporada 3" to 10),
            palette = Triple(0xFF0F1D2E, 0xFF1E3A8A, 0xFF60A5FA)
        ),
        seed(
            id = 94605, type = MediaType.tv, title = "Arcane", originalTitle = "Arcane",
            overview = "Em meio à tensão crescente entre a utópica Piltover e o submundo oprimido de Zaun, duas irmãs lutam em lados opostos de uma guerra entre tecnologias mágicas.",
            year = 2021, rating = 8.8, genreIds = listOf(16, 10765, 18, 10759), genres = listOf("Animação", "Ficção Científica e Fantasia", "Drama", "Ação e Aventura"),
            directorOrCreator = "Christian Linke & Alex Yee",
            seasons = listOf("Ato I-III (T1)" to 9, "Temporada 2" to 9),
            palette = Triple(0xFF1E1035, 0xFFBE185D, 0xFF38BDF8)
        ),
        seed(
            id = 119051, type = MediaType.tv, title = "Wandinha", originalTitle = "Wednesday",
            overview = "Inteligente, sarcástica e um pouco morta por dentro, Wandinha Addams investiga uma onda de assassinatos enquanto faz novos amigos e inimigos na Escola Nunca Mais.",
            year = 2022, rating = 8.5, genreIds = listOf(10765, 9648, 35), genres = listOf("Ficção Científica e Fantasia", "Mistério", "Comédia"),
            directorOrCreator = "Alfred Gough & Miles Millar",
            seasons = listOf("Temporada 1" to 8),
            palette = Triple(0xFF141418, 0xFF312E81, 0xFFC084FC)
        ),
        seed(
            id = 87108, type = MediaType.tv, title = "Chernobyl", originalTitle = "Chernobyl",
            overview = "Em abril de 1986, a explosão na usina nuclear de Chernobyl desencadeia uma das piores catástrofes provocadas pelo homem, exigindo sacrifícios extremos para conter o desastre.",
            year = 2019, rating = 8.7, genreIds = listOf(18), genres = listOf("Drama"),
            directorOrCreator = "Craig Mazin",
            seasons = listOf("Minissérie" to 5),
            palette = Triple(0xFF151C17, 0xFF364538, 0xFFA3E635)
        ),
        seed(
            id = 76331, type = MediaType.tv, title = "Succession", originalTitle = "Succession",
            overview = "Acompanhe a poderosa e disfuncional família Roy enquanto seus filhos disputam o controle do maior conglomerado de mídia e entretenimento do planeta.",
            year = 2018, rating = 8.3, genreIds = listOf(18), genres = listOf("Drama"),
            directorOrCreator = "Jesse Armstrong",
            seasons = listOf("Temporada 1" to 10, "Temporada 2" to 10, "Temporada 3" to 9, "Temporada 4" to 10),
            palette = Triple(0xFF171717, 0xFF3F3F46, 0xFFFBBF24)
        ),
        // Christmas & Family / Kids gems
        seed(
            id = 771, type = MediaType.movie, title = "Esqueceram de Mim", originalTitle = "Home Alone",
            overview = "Um garoto de oito anos é acidentalmente esquecido em casa pela família no Natal e precisa defender a residência de dois ladrões atrapalhados.",
            year = 1990, rating = 7.4, genreIds = listOf(35, 10751), genres = listOf("Comédia", "Família"),
            directorOrCreator = "Chris Columbus", runtime = 103, maturity = "PG",
            posterUrl = "https://image.tmdb.org/t/p/w500/9wSbe4CwObACCQvaUVhWQyLR5Vz.jpg",
            backdropUrl = "https://image.tmdb.org/t/p/w1280/gxw2h8gM5Q57h76vQxY2sQx1q2S.jpg",
            palette = Triple(0xFF1C2B3A, 0xFF7F1D1D, 0xFFFACC15)
        ),
        seed(
            id = 772, type = MediaType.movie, title = "Esqueceram de Mim 2: Perdido em Nova York", originalTitle = "Home Alone 2: Lost in New York",
            overview = "Kevin embarca no avião errado e acaba sozinho em Nova York às vésperas do Natal, reencontrando os mesmos bandidos fugitivos.",
            year = 1992, rating = 6.7, genreIds = listOf(35, 10751, 12), genres = listOf("Comédia", "Família", "Aventura"),
            directorOrCreator = "Chris Columbus", runtime = 120, maturity = "PG",
            posterUrl = "https://image.tmdb.org/t/p/w500/uuitWHpJwxD1wruFl2nZHIb4UGN.jpg",
            backdropUrl = "https://image.tmdb.org/t/p/w1280/3o2KQv9oD1a9V5d08uKjvH2k9xP.jpg",
            palette = Triple(0xFF172554, 0xFF991B1B, 0xFFFDE047)
        ),
        seed(
            id = 10719, type = MediaType.movie, title = "Um Duende em Nova York", originalTitle = "Elf",
            overview = "Criado entre os elfos do Polo Norte, Buddy viaja até Nova York para reencontrar seu verdadeiro pai e espalhar o espírito natalino.",
            year = 2003, rating = 6.7, genreIds = listOf(35, 10751, 14), genres = listOf("Comédia", "Família", "Fantasia"),
            directorOrCreator = "Jon Favreau", runtime = 97, maturity = "PG",
            posterUrl = "https://image.tmdb.org/t/p/w500/oOle8fX2lP96zJ3gB6N9nA1fU0n.jpg",
            palette = Triple(0xFF14532D, 0xFF991B1B, 0xFFFACC15)
        ),
        seed(
            id = 508965, type = MediaType.movie, title = "Klaus", originalTitle = "Klaus",
            overview = "Um carteiro egoísta enviado a uma ilha congelada forma uma amizade improvável com um recluso fabricante de brinquedos.",
            year = 2019, rating = 8.2, genreIds = listOf(16, 10751, 12, 35), genres = listOf("Animação", "Família", "Aventura", "Comédia"),
            directorOrCreator = "Sergio Pablos", runtime = 96, maturity = "PG",
            posterUrl = "https://image.tmdb.org/t/p/w500/q125RHUDgR4gjwh1QkfYuJLYkL.jpg",
            palette = Triple(0xFF0F172A, 0xFF1E3A8A, 0xFFFB923C)
        ),
        seed(
            id = 360920, type = MediaType.movie, title = "O Grinch", originalTitle = "The Grinch",
            overview = "O rabugento Grinch planeja roubar o Natal dos moradores de Quem-lândia com a ajuda de seu fiel cachorro Max.",
            year = 2018, rating = 6.9, genreIds = listOf(16, 10751, 35, 14), genres = listOf("Animação", "Família", "Comédia", "Fantasia"),
            directorOrCreator = "Scott Mosier & Yarrow Cheney", runtime = 86, maturity = "PG",
            posterUrl = "https://image.tmdb.org/t/p/w500/1ozb2tnbf7BV3uX4Q9030fE24kM.jpg",
            palette = Triple(0xFF14532D, 0xFF166534, 0xFFEF4444)
        ),
        seed(
            id = 88329, type = MediaType.tv, title = "Gavião Arqueiro", originalTitle = "Hawkeye",
            overview = "Clint Barton precisa se unir à jovem arqueira Kate Bishop em Nova York na semana do Natal para enfrentar inimigos do passado.",
            year = 2021, rating = 7.9, genreIds = listOf(18, 10759), genres = listOf("Drama", "Ação e Aventura"),
            directorOrCreator = "Jonathan Igla",
            posterUrl = "https://image.tmdb.org/t/p/w500/pqzjCxPVc9TkVgGRWeAoMmyqkZV.jpg",
            seasons = listOf("Temporada 1" to 6),
            palette = Triple(0xFF2E1065, 0xFF6B21A8, 0xFFC084FC)
        ),
        seed(
            id = 862, type = MediaType.movie, title = "Toy Story: Um Mundo de Aventuras", originalTitle = "Toy Story",
            overview = "Quando o jovem Andy ganha um novo patrulheiro espacial de aniversário, o boneco caubói Woody vê seu reinado como brinquedo favorito ameaçado.",
            year = 1995, rating = 8.0, genreIds = listOf(16, 12, 10751, 35), genres = listOf("Animação", "Aventura", "Família", "Comédia"),
            directorOrCreator = "John Lasseter", runtime = 81, maturity = "G",
            posterUrl = "https://image.tmdb.org/t/p/w500/uXDfjJbdP4ijW5hWSBrPrlKpxab.jpg",
            palette = Triple(0xFF163554, 0xFF9A5B13, 0xFFFACC15)
        ),
        seed(
            id = 12, type = MediaType.movie, title = "Procurando Nemo", originalTitle = "Finding Nemo",
            overview = "Depois que o pequeno peixe-palhaço Nemo é levado do recife até um aquário em Sydney, seu pai Marlin atravessa o oceano ao lado da esquecida Dory.",
            year = 2003, rating = 7.8, genreIds = listOf(16, 10751, 12), genres = listOf("Animação", "Família", "Aventura"),
            directorOrCreator = "Andrew Stanton", runtime = 100, maturity = "G",
            posterUrl = "https://image.tmdb.org/t/p/w500/eHuGQ10FUzK1mdOY69wF5pGgEf5.jpg",
            palette = Triple(0xFF0C2D48, 0xFF0E7490, 0xFFFB923C)
        ),
        seed(
            id = 20352, type = MediaType.movie, title = "Meu Malvado Favorito", originalTitle = "Despicable Me",
            overview = "O supervilão Gru planeja o maior roubo da história: capturar a Lua. Tudo muda quando três órfãs entram na sua vida.",
            year = 2010, rating = 7.2, genreIds = listOf(16, 10751, 35), genres = listOf("Animação", "Família", "Comédia"),
            directorOrCreator = "Chris Renaud & Pierre Coffin", runtime = 95, maturity = "PG",
            posterUrl = "https://image.tmdb.org/t/p/w500/9lOloREsAhBu0pEtU0BgeR1rHyo.jpg",
            palette = Triple(0xFF2D230B, 0xFF854D0E, 0xFFFACC15)
        ),
        seed(
            id = 246, type = MediaType.tv, title = "Avatar: A Lenda de Aang", originalTitle = "Avatar: The Last Airbender",
            overview = "Em um mundo dividido por quatro nações elementais, o jovem Aang desperta após cem anos congelado para dominar os quatro elementos e restaurar a paz.",
            year = 2005, rating = 8.7, genreIds = listOf(16, 10759, 10765, 10751), genres = listOf("Animação", "Ação e Aventura", "Família"),
            directorOrCreator = "Michael Dante DiMartino & Bryan Konietzko", maturity = "TV-Y7",
            posterUrl = "https://image.tmdb.org/t/p/w500/cHFZA8Tlv03nKTGXhLOYOLtqoSm.jpg",
            seasons = listOf("Livro Um: Água" to 20, "Livro Dois: Terra" to 20, "Livro Três: Fogo" to 21),
            palette = Triple(0xFF0F2C3F, 0xFF7C3AED, 0xFF38BDF8)
        ),
        seed(
            id = 82728, type = MediaType.tv, title = "Bluey", originalTitle = "Bluey",
            overview = "Bluey é uma cachorrinha Blue Heeler cheia de energia que transforma o cotidiano em família em grandes aventuras cheias de imaginação.",
            year = 2018, rating = 8.6, genreIds = listOf(16, 10751, 10762, 35), genres = listOf("Animação", "Família", "Kids", "Comédia"),
            directorOrCreator = "Joe Brumm", maturity = "TV-Y",
            posterUrl = "https://image.tmdb.org/t/p/w500/b94qVzK82rO86i0L2Y5L3F1L1m8.jpg",
            seasons = listOf("Temporada 1" to 52, "Temporada 2" to 52, "Temporada 3" to 50),
            palette = Triple(0xFF12314A, 0xFF0369A1, 0xFF60A5FA)
        ),
        seed(
            id = 120, type = MediaType.movie, title = "O Senhor dos Anéis: A Sociedade do Anel", originalTitle = "The Lord of the Rings: The Fellowship of the Ring",
            overview = "Um jovem hobbit herda um anel mágico de poder absoluto e precisa atravessar a Terra-média ao lado de uma comitiva para destruí-lo na Montanha da Perdição.",
            year = 2001, rating = 8.4, genreIds = listOf(12, 14, 28), genres = listOf("Aventura", "Fantasia", "Ação"),
            directorOrCreator = "Peter Jackson", runtime = 178,
            palette = Triple(0xFF122217, 0xFF334D2B, 0xFFFBBF24)
        ),
        seed(
            id = 603, type = MediaType.movie, title = "Matrix", originalTitle = "The Matrix",
            overview = "Um programador descobre que a realidade ao seu redor é uma simulação criada por máquinas e se junta à resistência para libertar a humanidade.",
            year = 1999, rating = 8.2, genreIds = listOf(28, 878), genres = listOf("Ação", "Ficção Científica"),
            directorOrCreator = "Lana & Lilly Wachowski", runtime = 136,
            palette = Triple(0xFF071A12, 0xFF113A26, 0xFF22C55E)
        ),
        seed(
            id = 129, type = MediaType.movie, title = "A Viagem de Chihiro", originalTitle = "Spirited Away",
            overview = "Durante a mudança para uma nova cidade, a pequena Chihiro entra em um mundo mágico governado por espíritos e precisa salvar seus pais.",
            year = 2001, rating = 8.5, genreIds = listOf(16, 10751, 14), genres = listOf("Animação", "Família", "Fantasia"),
            directorOrCreator = "Hayao Miyazaki", runtime = 125, maturity = "PG",
            palette = Triple(0xFF122536, 0xFF692238, 0xFFFB7185)
        ),
        seed(
            id = 278, type = MediaType.movie, title = "Um Sonho de Liberdade", originalTitle = "The Shawshank Redemption",
            overview = "Condenado injustamente, o banqueiro Andy Dufresne constrói uma amizade duradoura e um plano paciente dentro da penitenciária de Shawshank.",
            year = 1994, rating = 8.7, genreIds = listOf(18, 80), genres = listOf("Drama", "Crime"),
            directorOrCreator = "Frank Darabont", runtime = 142,
            palette = Triple(0xFF181C24, 0xFF343E4F, 0xFF94A3B8)
        ),
        seed(
            id = 508442, type = MediaType.movie, title = "Soul", originalTitle = "Soul",
            overview = "Um professor de música apaixonado por jazz vive uma jornada cósmica para reencontrar sua alma e descobrir o verdadeiro brilho da vida.",
            year = 2020, rating = 8.1, genreIds = listOf(16, 10751, 35, 18), genres = listOf("Animação", "Família", "Comédia", "Drama"),
            directorOrCreator = "Pete Docter", runtime = 101, maturity = "PG",
            palette = Triple(0xFF0F2036, 0xFF1E4E6E, 0xFF38BDF8)
        ),
        seed(
            id = 354912, type = MediaType.movie, title = "Viva: A Vida é uma Festa", originalTitle = "Coco",
            overview = "Sonhando em ser músico apesar da proibição familiar, o jovem Miguel viaja pela deslumbrante Terra dos Mortos para desvendar segredos do passado.",
            year = 2017, rating = 8.2, genreIds = listOf(10751, 16, 12), genres = listOf("Família", "Animação", "Aventura"),
            directorOrCreator = "Lee Unkrich", runtime = 105, maturity = "PG",
            palette = Triple(0xFF241038, 0xFF6D2875, 0xFFF59E0B)
        ),
        seed(
            id = 60059, type = MediaType.tv, title = "Better Call Saul", originalTitle = "Better Call Saul",
            overview = "Antes de conhecer Walter White, o advogado Jimmy McGill luta para conquistar espaço e acaba se transformando no astuto Saul Goodman.",
            year = 2015, rating = 8.7, genreIds = listOf(80, 18), genres = listOf("Crime", "Drama"),
            directorOrCreator = "Vince Gilligan & Peter Gould",
            seasons = listOf("Temporada 1" to 10, "Temporada 2" to 10, "Temporada 3" to 10, "Temporada 4" to 10, "Temporada 5" to 10, "Temporada 6" to 13),
            palette = Triple(0xFF261810, 0xFF633718, 0xFFF59E0B)
        ),
        seed(
            id = 2316, type = MediaType.tv, title = "The Office", originalTitle = "The Office",
            overview = "O cotidiano absurdo dos funcionários da filial de Scranton da empresa de papel Dunder Mifflin sob a liderança peculiar de Michael Scott.",
            year = 2005, rating = 8.6, genreIds = listOf(35), genres = listOf("Comédia"),
            directorOrCreator = "Greg Daniels",
            seasons = listOf("Temporada 1" to 6, "Temporada 2" to 22, "Temporada 3" to 25),
            palette = Triple(0xFF141D29, 0xFF2C3D54, 0xFF93C5FD)
        ),
        seed(
            id = 1668, type = MediaType.tv, title = "Friends", originalTitle = "Friends",
            overview = "Seis amigos inseparáveis enfrentam romances, carreiras e momentos inesquecíveis no coração de Nova York.",
            year = 1994, rating = 8.4, genreIds = listOf(35), genres = listOf("Comédia"),
            directorOrCreator = "David Crane & Marta Kauffman",
            seasons = listOf("Temporada 1" to 24, "Temporada 2" to 24),
            palette = Triple(0xFF1F162E, 0xFF4B3170, 0xFFF472B6)
        ),
        seed(
            id = 71446, type = MediaType.tv, title = "La Casa de Papel", originalTitle = "La casa de papel",
            overview = "Um gênio conhecido como O Professor recruta oito especialistas para executar o maior assalto da história à Casa da Moeda da Espanha.",
            year = 2017, rating = 8.2, genreIds = listOf(80, 18), genres = listOf("Crime", "Drama"),
            directorOrCreator = "Álex Pina",
            seasons = listOf("Parte 1" to 13, "Parte 2" to 9, "Parte 3" to 8),
            palette = Triple(0xFF2B0A0D, 0xFF70151E, 0xFFEF4444)
        ),
        seed(
            id = 37854, type = MediaType.tv, title = "One Piece", originalTitle = "ワンピース",
            overview = "Monkey D. Luffy e sua tripulação de Piratas do Chapéu de Palha navegam pelos mares em busca do lendário tesouro One Piece.",
            year = 1999, rating = 8.7, genreIds = listOf(10759, 35, 16), genres = listOf("Animação", "Ação e Aventura", "Comédia"),
            directorOrCreator = "Eiichiro Oda",
            seasons = listOf("East Blue" to 61),
            palette = Triple(0xFF0F2338, 0xFF1E4B73, 0xFFFACC15)
        ),
        seed(
            id = 13916, type = MediaType.tv, title = "Death Note", originalTitle = "デスノート",
            overview = "O estudante Light Yagami encontra um caderno sobrenatural capaz de matar quem tiver o nome escrito nele e entra em duelo intelectual com L.",
            year = 2006, rating = 8.6, genreIds = listOf(16, 9648, 10765), genres = listOf("Animação", "Mistério", "Ficção Científica e Fantasia"),
            directorOrCreator = "Tetsuro Araki",
            seasons = listOf("Temporada 1" to 37),
            palette = Triple(0xFF121218, 0xFF2E2B38, 0xFFEF4444)
        )
    )
}
