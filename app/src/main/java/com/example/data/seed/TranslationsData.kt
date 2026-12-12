package com.example.data.seed

data class LanguageOption(
    val code: String,
    val label: String,
    val country: String,
    val shortLabel: String
)

data class TranslationCatalog(
    val navHome: String,
    val navTrending: String,
    val navMovie: String,
    val navTv: String,
    val navWatchlist: String,
    val searchPlaceholder: String,
    val closeSearch: String,
    val platformsTitle: String,
    val top10Title: String,
    val top10All: String,
    val top10Movies: String,
    val top10Series: String,
    val continueWatchingTitle: String,
    val suggestionsPrimaryTitle: String,
    val suggestionsTasteTitle: String,
    val suggestionsTasteSubtitlePrefix: String,
    val suggestionsClosingTitle: String,
    val playButton: String,
    val moreInfoButton: String,
    val watchNowButton: String,
    val addToListButton: String,
    val inMyListButton: String,
    val backToCatalog: String,
    val sourceLabel: String,
    val manageAddons: String,
    val myListTitle: String,
    val searchResultsFor: String,
    val noResultsTitle: String,
    val emptyWatchlistTitle: String,
    val noResultsHint: String,
    val emptyWatchlistHint: String,
    val exploreCatalog: String,
    val createdBy: String,
    val settingsTitle: String,
    val settingsSubtitleAddons: String,
    val settingsSubtitleAccess: String,
    val settingsTabGeneral: String,
    val settingsTabAccess: String,
    val settingsLanguageTitle: String,
    val settingsLanguageDesc: String,
    val settingsPlayerDefaultsTitle: String,
    val settingsPlayerDefaultsDesc: String,
    val settingsScreenModeLabel: String,
    val settingsBrightnessLabel: String,
    val settingsAudioBoostLabel: String,
    val settingsResetPlayerDefaults: String,
    val settingsThemeLabel: String,
    val settingsThemeDark: String,
    val settingsThemeLight: String,
    val settingsInstallAddonTitle: String,
    val settingsInstalledAddonsTitle: String,
    val settingsNoAddonsTitle: String,
    val settingsNoAddonsHint: String,
    val screenModeContain: String,
    val screenModeCover: String,
    val screenModeFill: String,
    val screenModeZoom: String,
    val movieLabel: String,
    val seriesLabel: String,
    val seasonLabel: String,
    val seasonsLabel: String,
    val previousLabel: String,
    val nextLabel: String,
    val directionLabel: String,
    val creationLabel: String,
    val mainCastLabel: String,
    val tasteResetLabel: String,
    val tasteProfileDetected: String,
    val tasteProfileEmpty: String,
    val backButton: String,
    val categories: Map<String, String>,
    val genres: Map<Int, String>
)

object TranslationsData {
    val SUPPORTED_LANGUAGES: List<LanguageOption> = listOf(
        LanguageOption("pt-BR", "Português (Brasil)", "BR", "Português"),
        LanguageOption("en-US", "English (United States)", "US", "English"),
        LanguageOption("es-ES", "Español (España / Latam)", "ES", "Español"),
        LanguageOption("fr-FR", "Français (France)", "FR", "Français"),
        LanguageOption("de-DE", "Deutsch (Deutschland)", "DE", "Deutsch"),
        LanguageOption("it-IT", "Italiano (Italia)", "IT", "Italiano"),
        LanguageOption("ja-JP", "日本語 (日本)", "JP", "日本語"),
        LanguageOption("ko-KR", "한국어 (대한민국)", "KR", "한국어"),
        LanguageOption("ru-RU", "Русский (Россия)", "RU", "Русский"),
        LanguageOption("zh-CN", "简体中文 (中国)", "CN", "中文")
    )

    const val DEFAULT_LANGUAGE = "pt-BR"

    private val PT_BR = TranslationCatalog(
        navHome = "Início",
        navTrending = "Em Alta",
        navMovie = "Filmes",
        navTv = "Séries",
        navWatchlist = "Minha Lista",
        searchPlaceholder = "Buscar filmes, séries ou gêneros...",
        closeSearch = "Fechar",
        platformsTitle = "Plataformas",
        top10Title = "Top 10 hoje",
        top10All = "Geral",
        top10Movies = "Filmes",
        top10Series = "Séries",
        continueWatchingTitle = "Continuar assistindo",
        suggestionsPrimaryTitle = "Achamos que você vai adorar!",
        suggestionsTasteTitle = "Recomendados para o seu gosto",
        suggestionsTasteSubtitlePrefix = "Porque você demonstrou interesse em",
        suggestionsClosingTitle = "Mais sugestões para você",
        playButton = "Assistir",
        moreInfoButton = "Mais info",
        watchNowButton = "Assistir agora",
        addToListButton = "Adicionar à lista",
        inMyListButton = "Na minha lista",
        backToCatalog = "Voltar ao catálogo",
        sourceLabel = "Fonte",
        manageAddons = "Gerenciar addons",
        myListTitle = "Minha lista salva",
        searchResultsFor = "Resultados para",
        noResultsTitle = "Nenhum título encontrado para sua busca.",
        emptyWatchlistTitle = "Sua lista ainda está vazia.",
        noResultsHint = "Tente buscar por outro termo.",
        emptyWatchlistHint = "Salve filmes e séries para acessá-los rapidamente aqui.",
        exploreCatalog = "Explorar catálogo",
        createdBy = "Criado por",
        settingsTitle = "Configurações do REFLIX",
        settingsSubtitleAddons = "Personalize idioma, padrões do player e addons Stremio.",
        settingsSubtitleAccess = "Gerencie quais contas Google podem acessar o app.",
        settingsTabGeneral = "Preferências & Addons",
        settingsTabAccess = "Usuários autorizados",
        settingsLanguageTitle = "Idioma do app e catálogo",
        settingsLanguageDesc = "Traduz a interface e o catálogo de títulos para o idioma escolhido.",
        settingsPlayerDefaultsTitle = "Padrões permanentes do Player",
        settingsPlayerDefaultsDesc = "Defina uma vez e mantenha tela, brilho e áudio boost salvos em todas as reproduções.",
        settingsScreenModeLabel = "Modo de tela padrão",
        settingsBrightnessLabel = "Brilho padrão",
        settingsAudioBoostLabel = "Áudio Boost padrão (até 500%)",
        settingsResetPlayerDefaults = "Restaurar padrão",
        settingsThemeLabel = "Tema da interface",
        settingsThemeDark = "Escuro Fosco",
        settingsThemeLight = "Claro",
        settingsInstallAddonTitle = "Instalar addon Stremio",
        settingsInstalledAddonsTitle = "Addons instalados",
        settingsNoAddonsTitle = "Nenhum addon Stremio instalado ainda",
        settingsNoAddonsHint = "Cole acima a URL de qualquer manifest.json para expandir suas fontes de filmes e séries.",
        screenModeContain = "Ajustar",
        screenModeCover = "Preencher",
        screenModeFill = "Esticar",
        screenModeZoom = "Zoom Cinema",
        movieLabel = "Filme",
        seriesLabel = "Série",
        seasonLabel = "Temporada",
        seasonsLabel = "temporadas",
        previousLabel = "Anterior",
        nextLabel = "Próximo",
        directionLabel = "Direção",
        creationLabel = "Criação",
        mainCastLabel = "Elenco principal",
        tasteResetLabel = "Limpar histórico de gostos",
        tasteProfileDetected = "Gênero favorito detectado:",
        tasteProfileEmpty = "Assista a filmes ou séries para personalizar suas sugestões.",
        backButton = "Voltar",
        categories = mapOf(
            "filmes-de-natal" to "Filmes de Natal",
            "espetaculos-de-natal" to "Espetáculos de Natal",
            "acao-aventura" to "Ação e Aventura",
            "ficcao-fantasia" to "Ficção Científica e Fantasia",
            "romance" to "Romance",
            "drama" to "Drama",
            "comedia" to "Comédia",
            "animacao" to "Animação",
            "crime-suspense" to "Crime e Suspense",
            "terror-misterio" to "Terror e Mistério",
            "familia" to "Família",
            "lancamentos-recentes" to "Lançamentos e Novidades",
            "aclamados-critica" to "Aclamados pela Crítica",
            "maratonas-viciantes" to "Maratonas Viciantes",
            "misterio-investigacao" to "Mistério e Investigação",
            "classicos-imperdiveis" to "Clássicos Imperdíveis"
        ),
        genres = mapOf(
            28 to "Ação", 12 to "Aventura", 16 to "Animação", 35 to "Comédia",
            80 to "Crime", 18 to "Drama", 10751 to "Família", 14 to "Fantasia",
            27 to "Terror", 9648 to "Mistério", 10749 to "Romance",
            878 to "Ficção Científica", 53 to "Suspense", 10759 to "Ação e Aventura",
            10765 to "Ficção Científica e Fantasia"
        )
    )

    private val EN_US = TranslationCatalog(
        navHome = "Home",
        navTrending = "Trending",
        navMovie = "Movies",
        navTv = "TV Shows",
        navWatchlist = "My List",
        searchPlaceholder = "Search movies, TV shows or genres...",
        closeSearch = "Close",
        platformsTitle = "Platforms",
        top10Title = "Top 10 Today",
        top10All = "All",
        top10Movies = "Movies",
        top10Series = "Series",
        continueWatchingTitle = "Continue Watching",
        suggestionsPrimaryTitle = "We think you'll love this!",
        suggestionsTasteTitle = "Recommended for your taste",
        suggestionsTasteSubtitlePrefix = "Because you enjoyed",
        suggestionsClosingTitle = "More picks for you",
        playButton = "Play",
        moreInfoButton = "More info",
        watchNowButton = "Watch now",
        addToListButton = "Add to list",
        inMyListButton = "In my list",
        backToCatalog = "Back to catalog",
        sourceLabel = "Source",
        manageAddons = "Manage addons",
        myListTitle = "Saved Watchlist",
        searchResultsFor = "Results for",
        noResultsTitle = "No titles matched your search.",
        emptyWatchlistTitle = "Your watchlist is empty.",
        noResultsHint = "Try searching for a different title.",
        emptyWatchlistHint = "Save movies and series to access them quickly here.",
        exploreCatalog = "Explore catalog",
        createdBy = "Created by",
        settingsTitle = "REFLIX Settings",
        settingsSubtitleAddons = "Customize language, permanent player defaults and Stremio addons.",
        settingsSubtitleAccess = "Manage which Google accounts can access the app.",
        settingsTabGeneral = "Preferences & Addons",
        settingsTabAccess = "Authorized users",
        settingsLanguageTitle = "App & catalog language",
        settingsLanguageDesc = "Translates the interface and catalog titles to your selected language.",
        settingsPlayerDefaultsTitle = "Permanent Player Defaults",
        settingsPlayerDefaultsDesc = "Configure once and keep screen mode, brightness, and audio boost saved on every playback.",
        settingsScreenModeLabel = "Default screen mode",
        settingsBrightnessLabel = "Default brightness",
        settingsAudioBoostLabel = "Default Audio Boost (up to 500%)",
        settingsResetPlayerDefaults = "Reset defaults",
        settingsThemeLabel = "Interface theme",
        settingsThemeDark = "Obsidian Dark",
        settingsThemeLight = "Light",
        settingsInstallAddonTitle = "Install Stremio addon",
        settingsInstalledAddonsTitle = "Installed addons",
        settingsNoAddonsTitle = "No Stremio addons installed yet",
        settingsNoAddonsHint = "Paste any manifest.json URL above to expand your movie and series sources.",
        screenModeContain = "Fit",
        screenModeCover = "Fill",
        screenModeFill = "Stretch",
        screenModeZoom = "Cinema Zoom",
        movieLabel = "Movie",
        seriesLabel = "TV Series",
        seasonLabel = "Season",
        seasonsLabel = "seasons",
        previousLabel = "Previous",
        nextLabel = "Next",
        directionLabel = "Director",
        creationLabel = "Creator",
        mainCastLabel = "Starring",
        tasteResetLabel = "Reset taste history",
        tasteProfileDetected = "Detected favorite genre:",
        tasteProfileEmpty = "Watch movies or series to personalize your recommendations.",
        backButton = "Back",
        categories = mapOf(
            "filmes-de-natal" to "Christmas Movies",
            "espetaculos-de-natal" to "Christmas Shows",
            "acao-aventura" to "Action & Adventure",
            "ficcao-fantasia" to "Sci-Fi & Fantasy",
            "romance" to "Romance",
            "drama" to "Drama",
            "comedia" to "Comedy",
            "animacao" to "Animation",
            "crime-suspense" to "Crime & Thriller",
            "terror-misterio" to "Horror & Mystery",
            "familia" to "Family",
            "lancamentos-recentes" to "New & Recent Releases",
            "aclamados-critica" to "Critically Acclaimed",
            "maratonas-viciantes" to "Binge-Worthy Hits",
            "misterio-investigacao" to "Mystery & Investigation",
            "classicos-imperdiveis" to "Essential Classics"
        ),
        genres = mapOf(
            28 to "Action", 12 to "Adventure", 16 to "Animation", 35 to "Comedy",
            80 to "Crime", 18 to "Drama", 10751 to "Family", 14 to "Fantasy",
            27 to "Horror", 9648 to "Mystery", 10749 to "Romance",
            878 to "Sci-Fi", 53 to "Thriller", 10759 to "Action & Adventure",
            10765 to "Sci-Fi & Fantasy"
        )
    )

    private val ES_ES = EN_US.copy(
        navHome = "Inicio", navTrending = "Tendencias", navMovie = "Películas", navTv = "Series", navWatchlist = "Mi Lista",
        searchPlaceholder = "Buscar películas, series o géneros...", closeSearch = "Cerrar", platformsTitle = "Plataformas",
        top10Title = "Top 10 hoy", top10All = "General", top10Movies = "Películas", top10Series = "Series",
        continueWatchingTitle = "Seguir viendo", suggestionsPrimaryTitle = "¡Creemos que te encantará!",
        suggestionsTasteTitle = "Recomendado según tus gustos", playButton = "Reproducir", moreInfoButton = "Más info",
        watchNowButton = "Ver ahora", addToListButton = "Añadir a mi lista", inMyListButton = "En mi lista",
        backToCatalog = "Volver al catálogo", myListTitle = "Mi lista guardada", settingsTitle = "Configuración de REFLIX",
        settingsTabGeneral = "Preferencias y Addons", settingsTabAccess = "Usuarios autorizados",
        movieLabel = "Película", seriesLabel = "Serie", backButton = "Volver",
        categories = mapOf(
            "filmes-de-natal" to "Películas de Navidad", "espetaculos-de-natal" to "Series de Navidad",
            "acao-aventura" to "Acción y Aventura", "ficcao-fantasia" to "Ciencia Ficción y Fantasía",
            "romance" to "Romance", "drama" to "Drama", "comedia" to "Comedia", "animacao" to "Animación",
            "crime-suspense" to "Crimen y Suspenso", "terror-misterio" to "Terror y Misterio",
            "familia" to "Familia", "lancamentos-recentes" to "Estrenos y Novedades",
            "aclamados-critica" to "Aclamadas por la Crítica", "maratonas-viciantes" to "Maratones Adictivos",
            "misterio-investigacao" to "Misterio e Investigación", "classicos-imperdiveis" to "Clásicos Imprescindibles"
        )
    )

    private val FR_FR = EN_US.copy(
        navHome = "Accueil", navTrending = "Tendances", navMovie = "Films", navTv = "Séries", navWatchlist = "Ma Liste",
        searchPlaceholder = "Rechercher films, séries ou genres...", closeSearch = "Fermer", platformsTitle = "Plateformes",
        top10Title = "Top 10 aujourd'hui", top10All = "Tout", top10Movies = "Films", top10Series = "Séries",
        continueWatchingTitle = "Reprendre la lecture", suggestionsPrimaryTitle = "Vous allez adorer !",
        playButton = "Lecture", moreInfoButton = "Plus d’infos", watchNowButton = "Regarder",
        addToListButton = "Ajouter à ma liste", inMyListButton = "Dans ma liste",
        backToCatalog = "Retour au catalogue", myListTitle = "Ma liste enregistrée", settingsTitle = "Paramètres REFLIX",
        movieLabel = "Film", seriesLabel = "Série", backButton = "Retour",
        categories = mapOf(
            "filmes-de-natal" to "Films de Noël", "espetaculos-de-natal" to "Séries de Noël",
            "acao-aventura" to "Action et Aventure", "ficcao-fantasia" to "Science-Fiction et Fantastique",
            "romance" to "Romance", "drama" to "Drame", "comedia" to "Comédie", "animacao" to "Animation",
            "crime-suspense" to "Crime et Thriller", "terror-misterio" to "Horreur et Mystère",
            "familia" to "Famille", "lancamentos-recentes" to "Nouveautés & Sorties",
            "aclamados-critica" to "Acclamés par la Critique", "maratonas-viciantes" to "À Dévorer",
            "misterio-investigacao" to "Mystère et Enquête", "classicos-imperdiveis" to "Classiques Incontournables"
        )
    )

    private val DE_DE = EN_US.copy(
        navHome = "Startseite", navTrending = "Angesagt", navMovie = "Filme", navTv = "Serien", navWatchlist = "Meine Liste",
        searchPlaceholder = "Filme, Serien oder Genres suchen...", closeSearch = "Schließen", platformsTitle = "Plattformen",
        top10Title = "Top 10 heute", top10All = "Alle", top10Movies = "Filme", top10Series = "Serien",
        continueWatchingTitle = "Weiterschauen", playButton = "Abspielen", moreInfoButton = "Mehr Infos",
        watchNowButton = "Jetzt ansehen", backToCatalog = "Zurück zum Katalog", settingsTitle = "REFLIX Einstellungen",
        movieLabel = "Film", seriesLabel = "Serie", backButton = "Zurück"
    )

    private val IT_IT = EN_US.copy(
        navHome = "Home", navTrending = "Di tendenza", navMovie = "Film", navTv = "Serie TV", navWatchlist = "La mia lista",
        searchPlaceholder = "Cerca film, serie o generi...", closeSearch = "Chiudi", platformsTitle = "Piattaforme",
        top10Title = "Top 10 oggi", top10All = "Tutti", top10Movies = "Film", top10Series = "Serie",
        continueWatchingTitle = "Continua a guardare", playButton = "Riproduci", moreInfoButton = "Altre info",
        watchNowButton = "Guarda ora", backToCatalog = "Torna al catalogo", settingsTitle = "Impostazioni REFLIX",
        backButton = "Indietro"
    )

    private val JA_JP = EN_US.copy(
        navHome = "ホーム", navTrending = "急上昇", navMovie = "映画", navTv = "ドラマ", navWatchlist = "マイリスト",
        searchPlaceholder = "映画・シリーズ・ジャンルを検索...", closeSearch = "閉じる", platformsTitle = "プラットフォーム",
        top10Title = "本日のトップ10", top10All = "すべて", top10Movies = "映画", top10Series = "シリーズ",
        continueWatchingTitle = "視聴中コンテンツ", playButton = "再生", moreInfoButton = "詳細情報",
        watchNowButton = "今すぐ再生", backToCatalog = "カタログに戻る", settingsTitle = "REFLIX 設定",
        backButton = "戻る"
    )

    private val KO_KR = EN_US.copy(
        navHome = "홈", navTrending = "인기", navMovie = "영화", navTv = "시리즈", navWatchlist = "찜한 콘텐츠",
        searchPlaceholder = "영화, 시리즈 또는 장르 검색...", closeSearch = "닫기", platformsTitle = "플랫폼",
        top10Title = "오늘의 Top 10", top10All = "전체", top10Movies = "영화", top10Series = "시리즈",
        continueWatchingTitle = "시청 중인 콘텐츠", playButton = "재생", moreInfoButton = "상세 정보",
        watchNowButton = "지금 시청하기", backToCatalog = "카탈로그로 돌아가기", settingsTitle = "REFLIX 설정",
        backButton = "뒤로"
    )

    private val RU_RU = EN_US.copy(
        navHome = "Главная", navTrending = "В тренде", navMovie = "Фильмы", navTv = "Сериалы", navWatchlist = "Мой список",
        searchPlaceholder = "Поиск фильмов, сериалов и жанров...", closeSearch = "Закрыть", platformsTitle = "Платформы",
        top10Title = "Топ-10 сегодня", top10All = "Все", top10Movies = "Фильмы", top10Series = "Сериалы",
        continueWatchingTitle = "Продолжить просмотр", playButton = "Смотреть", moreInfoButton = "Подробнее",
        watchNowButton = "Смотреть сейчас", backToCatalog = "Назад в каталог", settingsTitle = "Настройки REFLIX",
        backButton = "Назад"
    )

    private val ZH_CN = EN_US.copy(
        navHome = "首页", navTrending = "热门", navMovie = "电影", navTv = "剧集", navWatchlist = "我的片单",
        searchPlaceholder = "搜索电影、剧集或类型...", closeSearch = "关闭", platformsTitle = "流媒体平台",
        top10Title = "今日 Top 10", top10All = "全部", top10Movies = "电影", top10Series = "剧集",
        continueWatchingTitle = "继续观看", playButton = "播放", moreInfoButton = "更多信息",
        watchNowButton = "立即观看", backToCatalog = "返回目录", settingsTitle = "REFLIX 设置",
        backButton = "返回"
    )

    private val TRANSLATIONS: Map<String, TranslationCatalog> = mapOf(
        "pt-BR" to PT_BR,
        "en-US" to EN_US,
        "es-ES" to ES_ES,
        "fr-FR" to FR_FR,
        "de-DE" to DE_DE,
        "it-IT" to IT_IT,
        "ja-JP" to JA_JP,
        "ko-KR" to KO_KR,
        "ru-RU" to RU_RU,
        "zh-CN" to ZH_CN
    )

    fun normalizeLanguageCode(input: String?): String {
        if (input.isNullOrBlank()) return DEFAULT_LANGUAGE
        val trimmed = input.trim()
        SUPPORTED_LANGUAGES.firstOrNull { it.code.equals(trimmed, ignoreCase = true) }?.let { return it.code }
        val prefix = trimmed.split("-", "_").firstOrNull()?.lowercase().orEmpty()
        SUPPORTED_LANGUAGES.firstOrNull { it.code.lowercase().startsWith("$prefix-") }?.let { return it.code }
        return DEFAULT_LANGUAGE
    }

    fun getTranslations(lang: String?): TranslationCatalog =
        TRANSLATIONS[normalizeLanguageCode(lang)] ?: PT_BR
}
