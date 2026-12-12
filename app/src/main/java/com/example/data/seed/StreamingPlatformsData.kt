package com.example.data.seed

import com.example.data.model.MediaItem
import com.example.data.model.MediaPalette
import com.example.data.model.MediaType
import com.example.data.model.SeasonSummary
import com.example.data.model.StreamingPlatformConfig
import com.example.data.model.StreamingPlatformId

object StreamingPlatformsData {
    val STREAMING_PLATFORMS: List<StreamingPlatformConfig> = listOf(
        StreamingPlatformConfig(
            id = StreamingPlatformId.netflix,
            name = "Netflix",
            tagline = "Séries Originais, filmes premiados e produções globais exclusivas",
            originalsHeading = "Séries Originais Netflix",
            highlightsHeading = "Filmes e Dramas Internacionais",
            exploreHeading = "Mais títulos na Netflix",
            accentColorHex = 0xFFE50914,
            glowColorHex = 0x24E50914,
            pageBgColorHex = 0xFF000000,
            emblemBgColorHex = 0xFF000000,
            bannerUrl = "/assets/aistudio/BrandAssets_Logos_02-NSymbol_4be60083.jpg",
            officialLogoUrl = "/assets/platforms/netflix-wordmark.svg",
            invertLogoOnDark = false,
            tmdbProviderId = "8",
            tmdbNetworkIds = "213",
            watchRegion = "BR"
        ),
        StreamingPlatformConfig(
            id = StreamingPlatformId.hulu,
            name = "Hulu",
            tagline = "Originais aclamados, comédias premiadas e produções exclusivas",
            originalsHeading = "Séries Originais Hulu",
            highlightsHeading = "Filmes e Especiais Hulu",
            exploreHeading = "Mais sucessos no Hulu",
            accentColorHex = 0xFF1CE783,
            glowColorHex = 0x381CE783,
            pageBgColorHex = 0xFF03140D,
            emblemBgColorHex = 0xFF051F14,
            bannerUrl = "/assets/aistudio/images_50b3ed62.jpeg",
            officialLogoUrl = "/assets/platforms/hulu-wordmark.svg",
            invertLogoOnDark = false,
            tmdbProviderId = "15",
            tmdbNetworkIds = "453",
            watchRegion = "US"
        ),
        StreamingPlatformConfig(
            id = StreamingPlatformId.prime,
            name = "Prime Video",
            tagline = "Amazon Originals, ação épica e grandes lançamentos do cinema",
            originalsHeading = "Séries Amazon Originals",
            highlightsHeading = "Filmes em Alta no Prime Video",
            exploreHeading = "Mais no Prime Video",
            accentColorHex = 0xFF1A98FF,
            glowColorHex = 0x3D1A98FF,
            pageBgColorHex = 0xFF041226,
            emblemBgColorHex = 0xFF071B38,
            bannerUrl = "/assets/aistudio/logo_prime_video_foto_reproducao_b98ff870.jpg",
            officialLogoUrl = "/assets/platforms/prime-wordmark.svg",
            invertLogoOnDark = true,
            tmdbProviderId = "119",
            tmdbNetworkIds = "1024",
            watchRegion = "BR"
        ),
        StreamingPlatformConfig(
            id = StreamingPlatformId.apple,
            name = "Apple TV+",
            tagline = "Produções Apple Originals com fotografia cinematográfica",
            originalsHeading = "Séries Apple Originals",
            highlightsHeading = "Filmes Exclusivos Apple TV+",
            exploreHeading = "Explorar Apple TV+",
            accentColorHex = 0xFFF5F5F7,
            glowColorHex = 0x24F5F5F7,
            pageBgColorHex = 0xFF09090C,
            emblemBgColorHex = 0xFF111217,
            bannerUrl = "/assets/aistudio/i1064809_376db098.png",
            officialLogoUrl = "/assets/platforms/appletv-wordmark.svg",
            invertLogoOnDark = true,
            tmdbProviderId = "350",
            tmdbNetworkIds = "2552",
            watchRegion = "BR"
        ),
        StreamingPlatformConfig(
            id = StreamingPlatformId.disney,
            name = "Disney+",
            tagline = "Disney, Pixar, Marvel, Star Wars e National Geographic",
            originalsHeading = "Séries Originais Disney+",
            highlightsHeading = "Filmes Disney, Marvel & Pixar",
            exploreHeading = "Mais universos no Disney+",
            accentColorHex = 0xFF00A8FF,
            glowColorHex = 0x3D00A8FF,
            pageBgColorHex = 0xFF040D28,
            emblemBgColorHex = 0xFF071642,
            bannerUrl = "/assets/aistudio/350330a901f0c71760e57172a29ee46a_4d87c9b4.jpg",
            officialLogoUrl = "/assets/platforms/disneyplus-wordmark.svg",
            invertLogoOnDark = true,
            tmdbProviderId = "337",
            tmdbNetworkIds = "2739",
            watchRegion = "BR"
        ),
        StreamingPlatformConfig(
            id = StreamingPlatformId.max,
            name = "HBO Max",
            tagline = "Séries icônicas da HBO, sucessos da Warner e produções Max",
            originalsHeading = "Séries Originais HBO & Max",
            highlightsHeading = "Filmes e Épicos na HBO Max",
            exploreHeading = "Mais na HBO Max",
            accentColorHex = 0xFFA855F7,
            glowColorHex = 0x3DA855F7,
            pageBgColorHex = 0xFF0D041C,
            emblemBgColorHex = 0xFF170730,
            bannerUrl = "/assets/aistudio/images__1__1469fe9a.jpeg",
            officialLogoUrl = "/assets/platforms/hbomax-wordmark.svg",
            invertLogoOnDark = true,
            tmdbProviderId = "1899|384",
            tmdbNetworkIds = "49|3186",
            watchRegion = "BR"
        )
    )

    private fun pItem(
        id: Int,
        type: MediaType,
        title: String,
        originalTitle: String,
        overview: String,
        year: Int,
        rating: Double,
        genreIds: List<Int>,
        genres: List<String>,
        creator: String,
        posterUrl: String = "",
        runtime: Int? = null,
        seasons: Int = 1,
        epCount: Int = 8,
        maturity: String? = null,
        palette: Triple<Long, Long, Long> = Triple(0xFF141824, 0xFF283044, 0xFFE50914)
    ): MediaItem {
        val seasonList = if (type == MediaType.tv) {
            (1..seasons).map { idx -> SeasonSummary(idx, idx, "Temporada $idx", epCount) }
        } else emptyList()
        return MediaItem(
            id = id,
            type = type,
            title = title,
            originalTitle = originalTitle,
            overview = overview,
            posterUrl = posterUrl,
            backdropUrl = posterUrl,
            releaseYear = year,
            rating = rating,
            runtime = runtime?.let { "${it}m" },
            maturityRating = maturity,
            genres = genres,
            genreIds = genreIds,
            directorOrCreator = creator,
            seasons = seasonList,
            numberOfSeasons = if (type == MediaType.tv) seasons else null,
            palette = MediaPalette(palette.first, palette.second, palette.third),
            popularity = rating * 100.0
        )
    }

    val PLATFORM_SEED_CATALOG: Map<StreamingPlatformId, List<MediaItem>> = mapOf(
        StreamingPlatformId.netflix to listOf(
            pItem(66732, MediaType.tv, "Stranger Things", "Stranger Things", "Quando um garoto desaparece na pequena cidade de Hawkins, segredos governamentais e um mundo invertido vêm à tona.", 2016, 8.6, listOf(18, 14, 878), listOf("Drama", "Fantasia", "Ficção Científica"), "Matt & Ross Duffer", seasons = 4, epCount = 9),
            pItem(42009, MediaType.tv, "Black Mirror", "Black Mirror", "Uma antologia sombria e satírica que explora os efeitos inesperados da tecnologia moderna na natureza humana.", 2011, 8.3, listOf(18, 878, 53), listOf("Ficção Científica", "Drama", "Suspense"), "Charlie Brooker", seasons = 4, epCount = 6),
            pItem(69740, MediaType.tv, "Ozark", "Ozark", "Um consultor financeiro muda a família às pressas para a região dos lagos do Missouri após se envolver com um cartel.", 2017, 8.2, listOf(80, 18), listOf("Crime", "Drama"), "Bill Dubuque", seasons = 4, epCount = 10),
            pItem(70523, MediaType.tv, "Dark", "Dark", "O desaparecimento de duas crianças expõe relações ocultas entre quatro famílias e uma conspiração através do tempo.", 2017, 8.4, listOf(18, 878, 9648), listOf("Ficção Científica", "Drama", "Suspense"), "Baran bo Odar & Jantje Friese", seasons = 3, epCount = 10),
            pItem(96677, MediaType.tv, "Lupin", "Lupin", "Inspirado pelas aventuras de Arsène Lupin, o ladrão de casaca Assane Diop busca vingar seu pai de uma família poderosa.", 2021, 7.8, listOf(80, 18, 28), listOf("Crime", "Drama", "Ação"), "George Kay", seasons = 3, epCount = 5),
            pItem(93405, MediaType.tv, "Round 6", "Squid Game", "Centenas de jogadores endividados aceitam um convite para competir em jogos infantis mortais por um prêmio bilionário.", 2021, 7.8, listOf(28, 53, 18), listOf("Suspense", "Drama", "Ação"), "Hwang Dong-hyuk", seasons = 2, epCount = 9),
            pItem(545609, MediaType.movie, "Resgate", "Extraction", "Um mercenário destemido encara uma missão suicida em Daca para resgatar o filho sequestrado de um chefe do crime.", 2020, 7.3, listOf(28, 53), listOf("Ação", "Suspense"), "Sam Hargrave", runtime = 117),
            pItem(398978, MediaType.movie, "O Irlandês", "The Irishman", "O veterano Frank Sheeran relembra sua trajetória ao lado da família Bufalino e de Jimmy Hoffa no pós-guerra americano.", 2019, 7.6, listOf(80, 18), listOf("Crime", "Drama"), "Martin Scorsese", runtime = 209),
            pItem(119051, MediaType.tv, "Wandinha", "Wednesday", "Inteligente e sarcástica, Wandinha Addams investiga uma onda de assassinatos enquanto domina suas habilidades psíquicas na Academia Nunca Mais.", 2022, 8.5, listOf(10765, 9648, 35), listOf("Ficção Científica e Fantasia", "Mistério", "Comédia"), "Alfred Gough & Miles Millar", seasons = 1, epCount = 8),
            pItem(71446, MediaType.tv, "La Casa de Papel", "La casa de papel", "O Professor lidera uma equipe de especialistas em um plano audacioso para imprimir bilhões de euros dentro da Casa da Moeda.", 2017, 8.2, listOf(80, 18), listOf("Crime", "Drama"), "Álex Pina", seasons = 2, epCount = 13),
            pItem(94605, MediaType.tv, "Arcane", "Arcane", "Em meio ao conflito entre a utópica Piltover e o submundo de Zaun, duas irmãs lutam em lados opostos de uma guerra tecnológica.", 2021, 8.8, listOf(16, 10765, 10759, 18), listOf("Animação", "Ficção Científica e Fantasia", "Ação"), "Christian Linke & Alex Yee", seasons = 2, epCount = 9),
            pItem(71912, MediaType.tv, "The Witcher", "The Witcher", "O mutante caçador de monstros Geralt de Rívia busca seu lugar em um continente turbulento onde humanos são mais cruéis que feras.", 2019, 8.0, listOf(10765, 18, 10759), listOf("Fantasia", "Drama", "Ação"), "Lauren Schmidt Hissrich", seasons = 3, epCount = 8),
            pItem(65494, MediaType.tv, "The Crown", "The Crown", "Os bastidores políticos, dilemas morais e alianças que moldaram o longo reinado da Rainha Elizabeth II.", 2016, 8.2, listOf(18), listOf("Drama"), "Peter Morgan", seasons = 2, epCount = 10),
            pItem(60574, MediaType.tv, "Peaky Blinders", "Peaky Blinders", "Na Birmingham pós-Primeira Guerra, a gangue Shelby liderada por Thomas expande seu império entre apostas e conspirações políticas.", 2013, 8.5, listOf(18, 80), listOf("Drama", "Crime"), "Steven Knight", seasons = 2, epCount = 6),
            pItem(110316, MediaType.tv, "Alice in Borderland", "今際の国のアリス", "Em uma Tóquio misteriosamente vazia, um grupo de amigos precisa vencer jogos mortais de cartas para estender seus vistos de vida.", 2020, 8.2, listOf(18, 9648, 10759), listOf("Drama", "Mistério", "Ação"), "Shinsuke Sato", seasons = 2, epCount = 8),
            pItem(508965, MediaType.movie, "Klaus", "Klaus", "Um carteiro egoísta enviado a uma ilha gélida firma uma amizade improvável com um misterioso fabricante de brinquedos.", 2019, 8.2, listOf(16, 10751, 12), listOf("Animação", "Família", "Aventura"), "Sergio Pablos", runtime = 96, maturity = "PG"),
            pItem(661374, MediaType.movie, "Glass Onion: Um Mistério Knives Out", "Glass Onion: A Knives Out Mystery", "O detetive Benoit Blanc viaja até uma ilha grega particular para desvendar um crime entre excêntricos convidados de um bilionário.", 2022, 7.1, listOf(35, 80, 9648), listOf("Comédia", "Crime", "Mistério"), "Rian Johnson", runtime = 139)
        ),
        StreamingPlatformId.hulu to listOf(
            pItem(136315, MediaType.tv, "O Urso", "The Bear", "Um jovem chef de alta gastronomia retorna a Chicago para administrar a modesta lanchonete de sua família.", 2022, 8.3, listOf(18), listOf("Drama"), "Christopher Storer", seasons = 3, epCount = 8),
            pItem(126308, MediaType.tv, "Xógum: A Gloriosa Saga do Japão", "Shōgun", "No Japão feudal de 1600, um navegador inglês naufraga e se vê no centro de uma guerra estratégica pelo xogunato.", 2024, 8.5, listOf(18, 28, 12), listOf("Drama", "Aventura", "Ação"), "Rachel Kondo & Justin Marks", seasons = 1, epCount = 10),
            pItem(107113, MediaType.tv, "Only Murders in the Building", "Only Murders in the Building", "Três vizinhos obcecados por crimes reais se unem para investigar uma morte misteriosa em seu prédio em Nova York.", 2021, 8.3, listOf(80, 18), listOf("Crime", "Drama"), "Steve Martin & John Hoffman", seasons = 3, epCount = 10),
            pItem(69478, MediaType.tv, "O Conto da Aia", "The Handmaid's Tale", "Em uma distopia teocrática chamada Gilead, mulheres férteis são forçadas à servidão enquanto lutam por liberdade.", 2017, 8.2, listOf(18, 878), listOf("Drama", "Ficção Científica"), "Bruce Miller", seasons = 2, epCount = 10),
            pItem(766507, MediaType.movie, "O Predador: A Caçada", "Prey", "Há 300 anos, na nação Comanche, a jovem guerreira Naru protege sua tribo de um predador alienígena tecnologicamente avançado.", 2022, 7.7, listOf(28, 878, 53), listOf("Ação", "Ficção Científica", "Suspense"), "Dan Trachtenberg", runtime = 99),
            pItem(587792, MediaType.movie, "Palm Springs", "Palm Springs", "Presos em um loop temporal infinito durante um casamento no deserto, Nyles e Sarah tentam dar sentido ao amanhã.", 2020, 7.4, listOf(878, 12), listOf("Ficção Científica", "Aventura"), "Max Barbakow", runtime = 90),
            pItem(71712, MediaType.tv, "The Good Doctor", "The Good Doctor", "Um jovem cirurgião com autismo e síndrome de savant usa seus dons extraordinários para salvar vidas em um renomado hospital.", 2017, 8.5, listOf(18), listOf("Drama"), "David Shore", seasons = 2, epCount = 18),
            pItem(66788, MediaType.tv, "Atlanta", "Atlanta", "Dois primos navegam pela vibrante cena musical de Atlanta tentando construir uma carreira e sobreviver ao cotidiano surreal.", 2016, 8.1, listOf(35, 18), listOf("Comédia", "Drama"), "Donald Glover", seasons = 2, epCount = 10),
            pItem(60622, MediaType.tv, "Fargo", "Fargo", "Crimes excêntricos, personagens peculiares e humor ácido colidem nas paisagens geladas do meio-oeste americano.", 2014, 8.3, listOf(80, 18), listOf("Crime", "Drama"), "Noah Hawley", seasons = 2, epCount = 10),
            pItem(792307, MediaType.movie, "Pobres Criaturas", "Poor Things", "Trazida de volta à vida por um cientista brilhante, Bella Baxter parte em uma odisseia fantástica em busca de liberdade.", 2023, 7.8, listOf(878, 10749, 35), listOf("Ficção Científica", "Romance", "Comédia"), "Yorgos Lanthimos", runtime = 141),
            pItem(593643, MediaType.movie, "O Menu", "The Menu", "Um jovem casal viaja até uma ilha exclusiva para experimentar o menu degustação de um chef renomado cheio de surpresas sombrias.", 2022, 7.2, listOf(35, 53, 27), listOf("Suspense", "Terror", "Comédia"), "Mark Mylod", runtime = 107)
        ),
        StreamingPlatformId.prime to listOf(
            pItem(76479, MediaType.tv, "The Boys", "The Boys", "Um grupo de vigilantes enfrenta super-heróis corruptos que abusam de seus poderes sob proteção corporativa.", 2019, 8.5, listOf(28, 878, 80), listOf("Ação", "Ficção Científica", "Crime"), "Eric Kripke", seasons = 4, epCount = 8),
            pItem(106379, MediaType.tv, "Fallout", "Fallout", "Duzentos anos após o apocalipse nuclear, os habitantes dos luxuosos abrigos subterrâneos precisam retornar à superfície devastada.", 2024, 8.3, listOf(878, 28, 12), listOf("Ficção Científica", "Ação", "Aventura"), "Geneva Robertson-Dworet & Graham Wagner", seasons = 1, epCount = 8),
            pItem(108978, MediaType.tv, "Reacher", "Reacher", "Quando o ex-policial militar Jack Reacher é preso por um crime que não cometeu, ele descobre uma conspiração mortal.", 2022, 8.1, listOf(28, 80, 18), listOf("Ação", "Crime", "Drama"), "Nick Santora", seasons = 2, epCount = 8),
            pItem(95557, MediaType.tv, "Invencível", "Invincible", "Mark Grayson herda superpoderes aos 17 anos e começa seu treinamento ao lado do herói mais poderoso da Terra: seu pai.", 2021, 8.6, listOf(16, 28, 878), listOf("Animação", "Ação", "Ficção Científica"), "Robert Kirkman", seasons = 2, epCount = 8),
            pItem(588228, MediaType.movie, "A Guerra do Amanhã", "The Tomorrow War", "Viajantes do tempo chegam de 2051 para recrutar civis e soldados atuais em uma guerra pela sobrevivência da humanidade.", 2021, 7.5, listOf(28, 878, 12), listOf("Ação", "Ficção Científica", "Aventura"), "Chris McKay", runtime = 138),
            pItem(84773, MediaType.tv, "Os Anéis de Poder", "The Lord of the Rings: The Rings of Power", "Ambientada na Segunda Era da Terra-média, heróis enfrentam o ressurgimento do mal enquanto os grandes anéis são forjados.", 2022, 7.3, listOf(14, 12, 28), listOf("Fantasia", "Aventura", "Ação"), "J. D. Payne & Patrick McKay", seasons = 2, epCount = 8),
            pItem(75006, MediaType.tv, "Fleabag", "Fleabag", "Uma jovem ácida, engraçada e cheia de contradições navega pela vida moderna em Londres entre família, amor e perdas.", 2016, 8.3, listOf(35, 18), listOf("Comédia", "Drama"), "Phoebe Waller-Bridge", seasons = 2, epCount = 6),
            pItem(937287, MediaType.movie, "Rivais", "Challengers", "Tashi, uma ex-prodígio do tênis que virou treinadora, coloca seu marido contra o melhor amigo dele dentro e fora das quadras.", 2024, 7.2, listOf(10749, 18), listOf("Romance", "Drama"), "Luca Guadagnino", runtime = 131),
            pItem(157336, MediaType.movie, "Interestelar", "Interstellar", "Uma equipe de exploradores viaja através de um buraco de minhoca no espaço em uma corrida para garantir o futuro da humanidade.", 2014, 8.4, listOf(12, 18, 878), listOf("Aventura", "Drama", "Ficção Científica"), "Christopher Nolan", posterUrl = "/src/assets/images/poster_orbital_odyssey_1796248203524.jpg", runtime = 169)
        ),
        StreamingPlatformId.apple to listOf(
            pItem(95396, MediaType.tv, "Ruptura", "Severance", "Funcionários da Lumon passam por um procedimento que separa suas memórias profissionais das pessoais.", 2022, 8.4, listOf(18, 878, 53), listOf("Drama", "Ficção Científica", "Suspense"), "Dan Erickson", seasons = 2, epCount = 10),
            pItem(97546, MediaType.tv, "Ted Lasso", "Ted Lasso", "Um otimista treinador de futebol americano é contratado para comandar um clube tradicional da primeira divisão inglesa.", 2020, 8.4, listOf(18), listOf("Drama"), "Jason Sudeikis & Bill Lawrence", seasons = 3, epCount = 10),
            pItem(125988, MediaType.tv, "Silo", "Silo", "Os últimos milhares de pessoas da Terra vivem em um silo gigante subterrâneo cheio de regras e segredos mortais.", 2023, 8.2, listOf(878, 18), listOf("Ficção Científica", "Drama"), "Graham Yost", seasons = 2, epCount = 10),
            pItem(93740, MediaType.tv, "Fundação", "Foundation", "Um grupo de exilados embarca em uma jornada épica para salvar a humanidade e reconstruir a civilização diante da queda do Império Galáctico.", 2021, 7.8, listOf(878, 18), listOf("Ficção Científica", "Drama"), "David S. Goyer", seasons = 2, epCount = 10),
            pItem(466420, MediaType.movie, "Assassinos da Lua das Flores", "Killers of the Flower Moon", "Na década de 1920, membros da Nação Osage são misteriosamente assassinados após descobrirem petróleo sob suas terras.", 2023, 7.5, listOf(80, 18), listOf("Crime", "Drama"), "Martin Scorsese", runtime = 206),
            pItem(95480, MediaType.tv, "Slow Horses", "Slow Horses", "Agentes britânicos desterrados para uma divisão esquecida do MI5 provam seu valor diante de ameaças reais à segurança nacional.", 2022, 8.0, listOf(80, 18, 9648), listOf("Crime", "Drama", "Mistério"), "Will Smith", seasons = 3, epCount = 6),
            pItem(196322, MediaType.tv, "Matéria Escura", "Dark Matter", "Um físico de Chicago é abduzido para uma versão alternativa de sua própria vida e precisa lutar para voltar à sua família.", 2024, 7.8, listOf(18, 9648, 10765), listOf("Ficção Científica", "Drama", "Mistério"), "Blake Crouch", seasons = 1, epCount = 9),
            pItem(776503, MediaType.movie, "CODA: No Ritmo do Coração", "CODA", "Única ouvinte em uma família surda, Ruby se divide entre o negócio pesqueiro dos pais e o sonho de estudar música.", 2021, 7.9, listOf(18, 10749), listOf("Drama", "Romance"), "Sian Heder", runtime = 111, maturity = "PG"),
            pItem(726759, MediaType.movie, "Tetris", "Tetris", "A corrida eletrizante de Henk Rogers através da Cortina de Ferro para levar o videogame mais viciante do mundo ao público global.", 2023, 7.7, listOf(53, 18), listOf("Suspense", "Drama"), "Jon S. Baird", runtime = 118)
        ),
        StreamingPlatformId.disney to listOf(
            pItem(82856, MediaType.tv, "The Mandalorian", "The Mandalorian", "Um caçador de recompensas solitário percorre os confins da galáxia enquanto protege uma criatura misteriosa sensível à Força.", 2019, 8.4, listOf(878, 28, 12), listOf("Ficção Científica", "Ação", "Aventura"), "Jon Favreau", seasons = 3, epCount = 8),
            pItem(83867, MediaType.tv, "Andor", "Andor", "Cinco anos antes de Rogue One, Cassian Andor descobre o papel decisivo que terá na formação da Aliança Rebelde.", 2022, 8.3, listOf(878, 28, 18), listOf("Ficção Científica", "Ação", "Drama"), "Tony Gilroy", seasons = 1, epCount = 12),
            pItem(84958, MediaType.tv, "Loki", "Loki", "Após roubar o Tesseract, o Deus da Trapaça é capturado pela Autoridade de Variância Temporal e precisa consertar a linha do tempo.", 2021, 8.2, listOf(18, 878, 14), listOf("Fantasia", "Ficção Científica", "Drama"), "Michael Waldron", seasons = 2, epCount = 6),
            pItem(1022789, MediaType.movie, "Divertida Mente 2", "Inside Out 2", "Com a chegada da adolescência, a sala de controle da mente de Riley recebe novas emoções lideradas por Ansiedade.", 2024, 7.6, listOf(16, 12, 18), listOf("Animação", "Aventura", "Drama"), "Kelsey Mann", runtime = 97, maturity = "PG"),
            pItem(299534, MediaType.movie, "Vingadores: Ultimato", "Avengers: Endgame", "Os Vingadores remanescentes se reúnem em uma missão desesperada para reverter as ações de Thanos e restaurar o universo.", 2019, 8.2, listOf(12, 878, 28), listOf("Aventura", "Ficção Científica", "Ação"), "Anthony & Joe Russo", runtime = 181),
            pItem(138502, MediaType.tv, "X-Men '97", "X-Men '97", "Os mutantes liderados por Ciclope e Tempestade enfrentam novos desafios após a partida do Professor Xavier.", 2024, 8.6, listOf(16, 28, 878), listOf("Animação", "Ação", "Ficção Científica"), "Beau DeMayo", seasons = 1, epCount = 10),
            pItem(88329, MediaType.tv, "Gavião Arqueiro", "Hawkeye", "Clint Barton une forças com a jovem arqueira Kate Bishop em Nova York durante uma missão urgente antes do Natal.", 2021, 7.9, listOf(18, 35, 10759), listOf("Ação e Aventura", "Comédia", "Drama"), "Jonathan Igla", posterUrl = "https://image.tmdb.org/t/p/w500/pqzjCxPVc9TkVgGRWeAoMmyqkZV.jpg", seasons = 1, epCount = 6),
            pItem(508442, MediaType.movie, "Soul", "Soul", "Joe Gardner embarca em uma jornada mágica pelo mundo espiritual da música e descobre o que torna a vida extraordinária.", 2020, 8.1, listOf(16, 10751, 35, 18), listOf("Animação", "Família", "Comédia", "Drama"), "Pete Docter", runtime = 101, maturity = "PG"),
            pItem(354912, MediaType.movie, "Viva: A Vida é uma Festa", "Coco", "Miguel atravessa a colorida Terra dos Mortos ao lado do trapaceiro Héctor em busca do verdadeiro legado musical de sua família.", 2017, 8.2, listOf(10751, 16, 12), listOf("Família", "Animação", "Aventura"), "Lee Unkrich", runtime = 105, maturity = "PG"),
            pItem(862, MediaType.movie, "Toy Story: Um Mundo de Aventuras", "Toy Story", "Woody e Buzz Lightyear enfrentam rivalidades e perigos para voltar ao quarto de Andy nesta aventura clássica da Pixar.", 1995, 8.0, listOf(16, 12, 10751, 35), listOf("Animação", "Aventura", "Família", "Comédia"), "John Lasseter", posterUrl = "https://image.tmdb.org/t/p/w500/uXDfjJbdP4ijW5hWSBrPrlKpxab.jpg", runtime = 81, maturity = "G")
        ),
        StreamingPlatformId.max to listOf(
            pItem(100088, MediaType.tv, "The Last of Us", "The Last of Us", "Vinte anos após o colapso da civilização, Joel e Ellie atravessam os Estados Unidos em busca de esperança e sobrevivência.", 2023, 8.6, listOf(18, 12), listOf("Drama", "Aventura"), "Craig Mazin & Neil Druckmann", seasons = 2, epCount = 9),
            pItem(94997, MediaType.tv, "A Casa do Dragão", "House of the Dragon", "Duzentos anos antes de Game of Thrones, a Casa Targaryen entra em guerra civil pelo Trono de Ferro.", 2022, 8.4, listOf(14, 18, 28), listOf("Fantasia", "Drama", "Ação"), "Ryan Condal & George R. R. Martin", seasons = 2, epCount = 10),
            pItem(1399, MediaType.tv, "Game of Thrones", "Game of Thrones", "Nove famílias nobres disputam o controle dos Sete Reinos de Westeros enquanto uma antiga ameaça desperta no Norte.", 2011, 8.4, listOf(14, 18, 28), listOf("Fantasia", "Drama", "Ação"), "David Benioff & D. B. Weiss", posterUrl = "/src/assets/images/poster_northern_realm_1796248205735.jpg", seasons = 2, epCount = 10),
            pItem(76331, MediaType.tv, "Succession", "Succession", "A disfuncional família Roy disputa o controle do maior império de mídia e entretenimento do planeta.", 2018, 8.3, listOf(18), listOf("Drama"), "Jesse Armstrong", seasons = 4, epCount = 10),
            pItem(194764, MediaType.tv, "Pinguim", "The Penguin", "Após os eventos de Batman, Oswald Cobb constrói seu império criminoso no submundo sombrio de Gotham City.", 2024, 8.5, listOf(80, 18), listOf("Crime", "Drama"), "Lauren LeFranc", seasons = 1, epCount = 8),
            pItem(693134, MediaType.movie, "Duna: Parte Dois", "Dune: Part Two", "Paul Atreides se une aos Fremen em Arrakis para enfrentar os conspiradores que destruíram sua família.", 2024, 8.2, listOf(878, 12), listOf("Ficção Científica", "Aventura"), "Denis Villeneuve", posterUrl = "/src/assets/images/hero_sci_fi_desert_1796248204353.jpg", runtime = 166),
            pItem(1398, MediaType.tv, "Família Soprano", "The Sopranos", "Tony Soprano equilibra o comando da máfia de Nova Jersey com os conflitos da própria família e sessões secretas de terapia.", 1999, 8.6, listOf(18, 80), listOf("Drama", "Crime"), "David Chase", seasons = 2, epCount = 13),
            pItem(87108, MediaType.tv, "Chernobyl", "Chernobyl", "A reconstrução dramática da catástrofe nuclear de 1986 e dos heróis que sacrificaram tudo para conter o desastre.", 2019, 8.7, listOf(18), listOf("Drama"), "Craig Mazin", seasons = 1, epCount = 5),
            pItem(60625, MediaType.tv, "Rick and Morty", "Rick and Morty", "Um cientista brilhante e excêntrico arrasta seu neto ansioso para aventuras interdimensionais caóticas.", 2013, 8.7, listOf(16, 35, 10765), listOf("Animação", "Comédia", "Ficção Científica e Fantasia"), "Dan Harmon & Justin Roiland", seasons = 2, epCount = 11),
            pItem(155, MediaType.movie, "Batman: O Cavaleiro das Trevas", "The Dark Knight", "Batman encara seu maior teste psicológico quando o implacável Coringa mergulha Gotham no caos.", 2008, 8.5, listOf(18, 28, 80, 53), listOf("Drama", "Ação", "Crime", "Suspense"), "Christopher Nolan", posterUrl = "/src/assets/images/poster_noir_metropolis_1796248205363.jpg", runtime = 152)
        )
    )

    fun getPlatformById(id: StreamingPlatformId): StreamingPlatformConfig =
        STREAMING_PLATFORMS.firstOrNull { it.id == id } ?: STREAMING_PLATFORMS.first()
}
