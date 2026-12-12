package com.example.ui.viewmodel

import android.content.Context
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.example.data.firebase.AccessControl
import com.example.data.firebase.ReflixFirestoreRepository
import com.example.data.local.LocalPreferencesStore
import com.example.data.model.AccessGateState
import com.example.data.model.AllowedUserRecord
import com.example.data.model.ContinueWatchingItem
import com.example.data.model.EpisodeInfo
import com.example.data.model.Genre
import com.example.data.model.MainNavTab
import com.example.data.model.MediaItem
import com.example.data.model.MediaType
import com.example.data.model.PlayerPreferences
import com.example.data.model.ProfileDataUsageTier
import com.example.data.model.ResolvedShelf
import com.example.data.model.StreamingPlatformId
import com.example.data.model.StremioAddon
import com.example.data.model.StremioStreamItem
import com.example.data.model.TasteProfile
import com.example.data.model.UiState
import com.example.data.model.UserProfile
import com.example.data.model.VipUserRecord
import com.example.data.remote.CharacterAvatarGroupResult
import com.example.data.remote.CharacterAvatarService
import com.example.data.remote.DirectTrailerResolver
import com.example.data.remote.MediaDetailsResult
import com.example.data.remote.PlatformShowcaseData
import com.example.data.remote.StremioAddonStatus
import com.example.data.remote.StremioRepository
import com.example.data.remote.TmdbApiClient
import com.example.data.seed.StreamingPlatformsData
import com.example.data.seed.TranslationsData
import com.example.domain.util.ContinueWatchingManager
import com.example.domain.util.MediaUtils
import com.example.domain.util.TasteProfileManager
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class WatchUiState(
    val isWatching: Boolean = false,
    val media: MediaItem? = null,
    val season: Int = 1,
    val episode: Int = 1,
    val episodes: List<EpisodeInfo> = emptyList(),
    val loadingEpisodes: Boolean = false,
    val streams: List<StremioStreamItem> = emptyList(),
    val statuses: List<StremioAddonStatus> = emptyList(),
    val selectedStream: StremioStreamItem? = null,
    val loadingStreams: Boolean = false,
    val streamError: String? = null,
    val similarItems: List<MediaItem> = emptyList(),
    val resumePositionMs: Long = 0L
)

class ReflixViewModel(
    private val uid: String,
    private val userEmail: String,
    private val firestoreRepo: ReflixFirestoreRepository,
    private val prefsStore: LocalPreferencesStore,
    private val tmdbClient: TmdbApiClient = TmdbApiClient(),
    private val stremioRepo: StremioRepository = StremioRepository(),
    private val trailerResolver: DirectTrailerResolver = DirectTrailerResolver(),
    private val characterAvatarService: CharacterAvatarService = CharacterAvatarService()
) : ViewModel() {

    private val _accessGateState = MutableStateFlow(AccessGateState.Loading)
    val accessGateState: StateFlow<AccessGateState> = _accessGateState.asStateFlow()

    private val _isOwner = MutableStateFlow(AccessControl.isOwnerEmail(userEmail))
    val isOwner: StateFlow<Boolean> = _isOwner.asStateFlow()

    private val _isVip = MutableStateFlow(false)
    val isVip: StateFlow<Boolean> = _isVip.asStateFlow()

    private val _vipPlanLabel = MutableStateFlow<String?>(null)
    val vipPlanLabel: StateFlow<String?> = _vipPlanLabel.asStateFlow()

    private val _profilesState = MutableStateFlow<UiState<List<UserProfile>>>(UiState.Loading)
    val profilesState: StateFlow<UiState<List<UserProfile>>> = _profilesState.asStateFlow()

    private val _activeProfile = MutableStateFlow<UserProfile?>(null)
    val activeProfile: StateFlow<UserProfile?> = _activeProfile.asStateFlow()

    private val _showProfileGate = MutableStateFlow(true)
    val showProfileGate: StateFlow<Boolean> = _showProfileGate.asStateFlow()

    private val _allowedUsersState = MutableStateFlow<UiState<List<AllowedUserRecord>>>(UiState.Success(emptyList()))
    val allowedUsersState: StateFlow<UiState<List<AllowedUserRecord>>> = _allowedUsersState.asStateFlow()

    private val _vipUsersState = MutableStateFlow<UiState<List<VipUserRecord>>>(UiState.Success(emptyList()))
    val vipUsersState: StateFlow<UiState<List<VipUserRecord>>> = _vipUsersState.asStateFlow()

    val isDarkTheme: StateFlow<Boolean> = prefsStore.isDarkThemeFlow
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), true)

    private val _language = MutableStateFlow(TranslationsData.DEFAULT_LANGUAGE)
    val language: StateFlow<String> = _language.asStateFlow()

    private val _activeTab = MutableStateFlow(MainNavTab.home)
    val activeTab: StateFlow<MainNavTab> = _activeTab.asStateFlow()

    private val _selectedPlatformId = MutableStateFlow<StreamingPlatformId?>(null)
    val selectedPlatformId: StateFlow<StreamingPlatformId?> = _selectedPlatformId.asStateFlow()

    private val _platformShowcase = MutableStateFlow<UiState<PlatformShowcaseData>?>(null)
    val platformShowcase: StateFlow<UiState<PlatformShowcaseData>?> = _platformShowcase.asStateFlow()

    private val _top10Type = MutableStateFlow("all")
    val top10Type: StateFlow<String> = _top10Type.asStateFlow()

    private val _top10Items = MutableStateFlow<List<MediaItem>>(emptyList())
    val top10Items: StateFlow<List<MediaItem>> = _top10Items.asStateFlow()

    private val _spotlightTrailerUrls = MutableStateFlow<Map<String, String?>>(emptyMap())
    val spotlightTrailerUrls: StateFlow<Map<String, String?>> = _spotlightTrailerUrls.asStateFlow()

    private val _genres = MutableStateFlow<List<Genre>>(emptyList())
    val genres: StateFlow<List<Genre>> = _genres.asStateFlow()

    private val _selectedGenreId = MutableStateFlow<Int?>(null)
    val selectedGenreId: StateFlow<Int?> = _selectedGenreId.asStateFlow()

    private val _searchQuery = MutableStateFlow("")
    val searchQuery: StateFlow<String> = _searchQuery.asStateFlow()

    private val _categoryShelves = MutableStateFlow<List<ResolvedShelf>>(emptyList())
    val categoryShelves: StateFlow<List<ResolvedShelf>> = _categoryShelves.asStateFlow()

    private val _browseItems = MutableStateFlow<List<MediaItem>>(emptyList())
    val browseItems: StateFlow<List<MediaItem>> = _browseItems.asStateFlow()

    private val _recommendations = MutableStateFlow<List<MediaItem>>(emptyList())
    val recommendations: StateFlow<List<MediaItem>> = _recommendations.asStateFlow()

    private val _tasteRecommendations = MutableStateFlow<List<MediaItem>>(emptyList())
    val tasteRecommendations: StateFlow<List<MediaItem>> = _tasteRecommendations.asStateFlow()

    private val _isLoadingCatalog = MutableStateFlow(false)
    val isLoadingCatalog: StateFlow<Boolean> = _isLoadingCatalog.asStateFlow()

    private val _watchlistKeys = MutableStateFlow<Set<String>>(emptySet())
    val watchlistKeys: StateFlow<Set<String>> = _watchlistKeys.asStateFlow()

    private val _continueWatching = MutableStateFlow<List<ContinueWatchingItem>>(emptyList())
    val continueWatching: StateFlow<List<ContinueWatchingItem>> = _continueWatching.asStateFlow()

    private val _tasteProfile = MutableStateFlow(TasteProfile())
    val tasteProfile: StateFlow<TasteProfile> = _tasteProfile.asStateFlow()

    private val _playerPrefs = MutableStateFlow(PlayerPreferences())
    val playerPrefs: StateFlow<PlayerPreferences> = _playerPrefs.asStateFlow()

    private val _addons = MutableStateFlow<List<StremioAddon>>(listOf(StremioRepository.DEFAULT_FENIXFLIX_ADDON))
    val addons: StateFlow<List<StremioAddon>> = _addons.asStateFlow()

    private val _selectedMediaDetails = MutableStateFlow<MediaDetailsResult?>(null)
    val selectedMediaDetails: StateFlow<MediaDetailsResult?> = _selectedMediaDetails.asStateFlow()

    private val _loadingDetails = MutableStateFlow(false)
    val loadingDetails: StateFlow<Boolean> = _loadingDetails.asStateFlow()

    private val _mediaInfoOpen = MutableStateFlow(false)
    val mediaInfoOpen: StateFlow<Boolean> = _mediaInfoOpen.asStateFlow()

    private val _watchState = MutableStateFlow(WatchUiState())
    val watchState: StateFlow<WatchUiState> = _watchState.asStateFlow()

    private val _avatarSearchGroups = MutableStateFlow<List<CharacterAvatarGroupResult>>(emptyList())
    val avatarSearchGroups: StateFlow<List<CharacterAvatarGroupResult>> = _avatarSearchGroups.asStateFlow()

    private val _searchingAvatars = MutableStateFlow(false)
    val searchingAvatars: StateFlow<Boolean> = _searchingAvatars.asStateFlow()

    private val _statusBanner = MutableStateFlow<String?>(null)
    val statusBanner: StateFlow<String?> = _statusBanner.asStateFlow()

    private var catalogJob: Job? = null
    private var top10Job: Job? = null
    private var watchJob: Job? = null
    private var avatarSearchJob: Job? = null

    private val itemRegistry = LinkedHashMap<String, MediaItem>()

    init {
        viewModelScope.launch {
            prefsStore.languageFlow.collect { savedLang ->
                if (_activeProfile.value?.displayLanguage.isNullOrBlank()) {
                    val norm = TranslationsData.normalizeLanguageCode(savedLang)
                    if (_language.value != norm) {
                        _language.value = norm
                        refreshCatalog()
                    }
                }
            }
        }
        viewModelScope.launch {
            val custom = prefsStore.loadCustomAddons()
            val dismissed = prefsStore.loadDismissedAddonIds()
            _addons.value = stremioRepo.ensureWithDefaultAddons(custom, dismissed)
        }
        verifyAccessAndBootstrap()
    }

    fun verifyAccessAndBootstrap() {
        viewModelScope.launch {
            _accessGateState.value = AccessGateState.Loading
            val authSummary = firestoreRepo.checkAuthorization(uid, userEmail)
            _isOwner.value = authSummary.isOwner
            _isVip.value = authSummary.isVip
            _vipPlanLabel.value = authSummary.vipPlanLabel
            _accessGateState.value = if (authSummary.authorized) {
                AccessGateState.Authorized
            } else {
                AccessGateState.Denied
            }

            if (authSummary.authorized) {
                firestoreRepo.ensureDefaultProfile(uid)
                startObservingProfiles()
                if (authSummary.isOwner) {
                    startObservingOwnerCollections()
                }
                refreshCatalog()
            }
        }
    }

    private fun startObservingProfiles() {
        viewModelScope.launch {
            val savedProfileId = prefsStore.getActiveProfileId(uid)
            firestoreRepo.observeProfiles(uid).collect { state ->
                _profilesState.value = state
                if (state is UiState.Success && state.data.isNotEmpty()) {
                    val current = _activeProfile.value
                    val matched = state.data.firstOrNull { it.id == current?.id }
                        ?: state.data.firstOrNull { it.id == savedProfileId }
                    if (current != null && matched != null) {
                        _activeProfile.value = matched
                    }
                }
            }
        }
    }

    private fun startObservingOwnerCollections() {
        viewModelScope.launch {
            firestoreRepo.observeAllowedUsers(userEmail).collect { _allowedUsersState.value = it }
        }
        viewModelScope.launch {
            firestoreRepo.observeVipUsers(userEmail).collect { _vipUsersState.value = it }
        }
    }

    fun selectProfile(profile: UserProfile) {
        _activeProfile.value = profile
        _showProfileGate.value = false
        val nextLang = TranslationsData.normalizeLanguageCode(profile.displayLanguage ?: _language.value)
        _language.value = nextLang
        viewModelScope.launch {
            prefsStore.setActiveProfileId(uid, profile.id)
            _watchlistKeys.value = prefsStore.loadWatchlistKeys(uid, profile.id)
            _continueWatching.value = prefsStore.loadContinueWatching(uid, profile.id)
            _tasteProfile.value = prefsStore.loadTasteProfile(uid, profile.id)
            _playerPrefs.value = prefsStore.loadPlayerPreferences(uid, profile.id)
            refreshCatalog()
        }
    }

    fun openProfileGate() {
        _watchState.value = WatchUiState()
        _mediaInfoOpen.value = false
        _selectedPlatformId.value = null
        _showProfileGate.value = true
    }

    suspend fun saveProfile(
        editingId: String?,
        name: String,
        avatarId: String,
        avatarUrl: String?,
        isKids: Boolean,
        isLocked: Boolean,
        newPin: String?,
        existingPinHash: String?,
        displayLanguage: String,
        subtitleLanguage: String,
        autoplayNextEpisode: Boolean,
        autoplayPreviews: Boolean,
        autoSkipIntro: Boolean,
        dataUsage: ProfileDataUsageTier
    ): Result<Unit> {
        val result = if (editingId.isNullOrBlank()) {
            firestoreRepo.createProfile(
                uid = uid,
                name = name,
                avatarId = avatarId,
                avatarUrl = avatarUrl,
                isKids = isKids,
                pin = if (isLocked) newPin else null,
                displayLanguage = displayLanguage,
                subtitleLanguage = subtitleLanguage,
                autoplayNextEpisode = autoplayNextEpisode,
                autoplayPreviews = autoplayPreviews,
                autoSkipIntro = autoSkipIntro,
                dataUsage = dataUsage
            ).map { }
        } else {
            firestoreRepo.updateProfile(
                uid = uid,
                profileId = editingId,
                name = name,
                avatarId = avatarId,
                avatarUrl = avatarUrl,
                isKids = isKids,
                isLocked = isLocked,
                newPin = newPin,
                existingPinHash = existingPinHash,
                displayLanguage = displayLanguage,
                subtitleLanguage = subtitleLanguage,
                autoplayNextEpisode = autoplayNextEpisode,
                autoplayPreviews = autoplayPreviews,
                autoSkipIntro = autoSkipIntro,
                dataUsage = dataUsage
            )
        }
        return result
    }

    suspend fun deleteProfile(profileId: String): Result<Unit> {
        val res = firestoreRepo.deleteProfile(uid, profileId)
        if (res.isSuccess && _activeProfile.value?.id == profileId) {
            _activeProfile.value = null
            _showProfileGate.value = true
        }
        return res
    }

    fun searchCharacterAvatars(query: String) {
        avatarSearchJob?.cancel()
        val trimmed = query.trim()
        if (trimmed.isEmpty()) {
            _avatarSearchGroups.value = emptyList()
            _searchingAvatars.value = false
            return
        }
        avatarSearchJob = viewModelScope.launch {
            _searchingAvatars.value = true
            val hint = tmdbClient.findOriginalTitleHint(trimmed, _language.value)
            _avatarSearchGroups.value = characterAvatarService.searchOfficialCharacterAvatars(trimmed, hint)
            _searchingAvatars.value = false
        }
    }

    fun setDarkTheme(isDark: Boolean) {
        viewModelScope.launch { prefsStore.setDarkTheme(isDark) }
    }

    fun setLanguage(code: String) {
        val norm = TranslationsData.normalizeLanguageCode(code)
        _language.value = norm
        viewModelScope.launch {
            prefsStore.setLanguage(norm)
            refreshCatalog()
        }
    }

    fun selectTab(tab: MainNavTab) {
        _activeTab.value = tab
        _selectedPlatformId.value = null
        _platformShowcase.value = null
        _selectedGenreId.value = null
        if (tab != MainNavTab.search) {
            _searchQuery.value = ""
        }
        refreshCatalog()
    }

    fun updateSearchQuery(query: String) {
        _searchQuery.value = query
        if (query.isNotBlank() && _activeTab.value != MainNavTab.search) {
            _activeTab.value = MainNavTab.search
        }
        refreshBrowseOnly()
    }

    fun selectGenre(genreId: Int?) {
        _selectedGenreId.value = if (_selectedGenreId.value == genreId) null else genreId
        refreshBrowseOnly()
    }

    fun selectTop10Type(type: String) {
        _top10Type.value = type
        loadTop10()
    }

    fun selectPlatform(platformId: StreamingPlatformId) {
        _selectedPlatformId.value = platformId
        val config = StreamingPlatformsData.getPlatformById(platformId)
        val isKids = _activeProfile.value?.isKids == true
        val lang = _language.value
        _platformShowcase.value = UiState.Loading
        viewModelScope.launch {
            val data = tmdbClient.fetchPlatformShowcase(config, isKids, lang)
            registerItems(data.originals + data.highlights + data.explore)
            _platformShowcase.value = UiState.Success(data)
        }
    }

    fun closePlatformShowcase() {
        _selectedPlatformId.value = null
        _platformShowcase.value = null
    }

    fun refreshCatalog() {
        catalogJob?.cancel()
        val isKids = _activeProfile.value?.isKids == true
        val lang = _language.value
        val tab = _activeTab.value
        val scope = when (tab) {
            MainNavTab.movies -> "movie"
            MainNavTab.series -> "tv"
            else -> "all"
        }

        loadTop10()

        catalogJob = viewModelScope.launch {
            _isLoadingCatalog.value = true
            try {
                coroutineScope {
                    val genresDef = async { tmdbClient.fetchGenres(lang) }
                    val shelvesDef = async { tmdbClient.fetchCategoryShelves(scope, isKids, lang) }
                    val recsDef = async { tmdbClient.fetchRecommendations(scope, emptyList(), emptySet(), isKids, lang, 24) }

                    val topGenres = TasteProfileManager.getTopFavoriteGenre(_tasteProfile.value)
                    val topGenreId = topGenres?.let { name ->
                        genresDef.await().firstOrNull { it.name.equals(name, ignoreCase = true) }?.id
                    }
                    val tasteRecsDef = if (topGenreId != null) {
                        async { tmdbClient.fetchRecommendations(scope, listOf(topGenreId), emptySet(), isKids, lang, 18) }
                    } else null

                    val browseDef = async {
                        val cat = when (tab) {
                            MainNavTab.movies -> "movie"
                            MainNavTab.series -> "tv"
                            else -> "home"
                        }
                        tmdbClient.fetchCatalog(cat, _searchQuery.value, _selectedGenreId.value, 1, isKids, lang)
                    }

                    _genres.value = genresDef.await()
                    val shelves = shelvesDef.await()
                    _categoryShelves.value = shelves
                    val recs = recsDef.await()
                    _recommendations.value = recs
                    val browse = browseDef.await().first
                    _browseItems.value = browse

                    val allLoaded = browse + recs + shelves.flatMap { it.items }
                    registerItems(allLoaded)

                    _tasteRecommendations.value = tasteRecsDef?.await()
                        ?: TasteProfileManager.scoreItemsForTaste(allLoaded, _tasteProfile.value, 18)
                }
            } finally {
                _isLoadingCatalog.value = false
            }
        }
    }

    private fun refreshBrowseOnly() {
        catalogJob?.cancel()
        val isKids = _activeProfile.value?.isKids == true
        val lang = _language.value
        val tab = _activeTab.value
        val cat = when (tab) {
            MainNavTab.movies -> "movie"
            MainNavTab.series -> "tv"
            else -> "home"
        }
        catalogJob = viewModelScope.launch {
            _isLoadingCatalog.value = true
            val (items, _) = tmdbClient.fetchCatalog(cat, _searchQuery.value, _selectedGenreId.value, 1, isKids, lang)
            registerItems(items)
            _browseItems.value = items
            _isLoadingCatalog.value = false
        }
    }

    private fun loadTop10() {
        top10Job?.cancel()
        val isKids = _activeProfile.value?.isKids == true
        val lang = _language.value
        val t = _top10Type.value
        top10Job = viewModelScope.launch {
            val items = tmdbClient.fetchTop10(t, isKids, lang)
            registerItems(items)
            _top10Items.value = items
            if (items.isNotEmpty() && _activeProfile.value?.autoplayPreviews != false) {
                resolveSpotlightTrailers(items.take(4))
            }
        }
    }

    private fun resolveSpotlightTrailers(items: List<MediaItem>) {
        viewModelScope.launch {
            items.forEach { item ->
                val key = MediaUtils.getMediaKey(item)
                if (!_spotlightTrailerUrls.value.containsKey(key)) {
                    val stream = trailerResolver.resolveDirectHdTrailer(
                        mediaType = item.type,
                        id = item.id,
                        title = item.title,
                        originalTitle = item.originalTitle,
                        lang = _language.value
                    )
                    _spotlightTrailerUrls.update { it + (key to stream?.streamUrl) }
                }
            }
        }
    }

    fun openMediaInfo(item: MediaItem) {
        _mediaInfoOpen.value = true
        _loadingDetails.value = true
        recordTasteInteraction(item, 2.0)

        viewModelScope.launch {
            val details = tmdbClient.fetchMediaDetails(
                type = item.type,
                id = item.id,
                isKids = _activeProfile.value?.isKids == true,
                lang = _language.value
            )
            if (details != null) {
                registerItems(listOf(details.item) + details.youMightAlsoLike + details.trendingNow)
                _selectedMediaDetails.value = details
            } else {
                _selectedMediaDetails.value = MediaDetailsResult(item, emptyList(), emptyList(), false)
            }
            _loadingDetails.value = false
        }
    }

    fun closeMediaInfo() {
        _mediaInfoOpen.value = false
    }

    fun toggleWatchlist(item: MediaItem) {
        val profileId = _activeProfile.value?.id ?: AccessControl.DEFAULT_PROFILE_ID
        val key = MediaUtils.getMediaKey(item)
        registerItems(listOf(item))
        val current = _watchlistKeys.value
        val next = if (current.contains(key)) current - key else current + key
        _watchlistKeys.value = next
        if (!current.contains(key)) {
            recordTasteInteraction(item, 3.0)
        }
        viewModelScope.launch {
            prefsStore.saveWatchlistKeys(uid, profileId, next)
        }
    }

    fun isInWatchlist(item: MediaItem): Boolean =
        _watchlistKeys.value.contains(MediaUtils.getMediaKey(item))

    fun getWatchlistItems(): List<MediaItem> =
        _watchlistKeys.value.mapNotNull { itemRegistry[it] }

    fun resumeContinueWatching(entry: ContinueWatchingItem) {
        val item = itemRegistry[MediaUtils.getMediaKey(entry.type, entry.id)] ?: MediaItem(
            id = entry.id,
            title = entry.title,
            posterUrl = entry.posterUrl,
            backdropUrl = entry.backdropUrl,
            type = entry.type,
            releaseYear = entry.releaseYear
        )
        startWatch(
            item = item,
            season = entry.season ?: 1,
            episode = entry.episode ?: 1,
            resumeMs = (entry.progressSeconds * 1000.0).toLong().coerceAtLeast(0L)
        )
    }

    fun removeContinueWatching(entry: ContinueWatchingItem) {
        val profileId = _activeProfile.value?.id ?: AccessControl.DEFAULT_PROFILE_ID
        val next = ContinueWatchingManager.removeEntry(_continueWatching.value, entry.id, entry.type.asApiString())
        _continueWatching.value = next
        viewModelScope.launch {
            prefsStore.saveContinueWatching(uid, profileId, next)
        }
    }

    fun startWatch(
        item: MediaItem,
        season: Int = 1,
        episode: Int = 1,
        resumeMs: Long = 0L
    ) {
        watchJob?.cancel()
        _mediaInfoOpen.value = false
        recordTasteInteraction(item, 4.0)

        val cleanSeason = if (item.type == MediaType.tv) season.coerceAtLeast(1) else 1
        val cleanEp = if (item.type == MediaType.tv) episode.coerceAtLeast(1) else 1

        val existingProgress = if (resumeMs > 0L) resumeMs else {
            _continueWatching.value.firstOrNull {
                it.id == item.id && it.type == item.type &&
                    (item.type == MediaType.movie || (it.season == cleanSeason && it.episode == cleanEp))
            }?.progressSeconds?.let { (it * 1000.0).toLong() } ?: 0L
        }

        _watchState.value = WatchUiState(
            isWatching = true,
            media = item,
            season = cleanSeason,
            episode = cleanEp,
            loadingEpisodes = item.type == MediaType.tv,
            loadingStreams = true,
            resumePositionMs = existingProgress
        )

        watchJob = viewModelScope.launch {
            val enrichedDetails = tmdbClient.fetchMediaDetails(
                type = item.type,
                id = item.id,
                isKids = _activeProfile.value?.isKids == true,
                lang = _language.value
            )
            val resolvedItem = enrichedDetails?.item ?: item
            val similar = enrichedDetails?.youMightAlsoLike.orEmpty()
            registerItems(listOf(resolvedItem) + similar)

            _watchState.update { it.copy(media = resolvedItem, similarItems = similar) }

            val epsDef = if (resolvedItem.type == MediaType.tv) {
                async { tmdbClient.fetchSeasonEpisodes(resolvedItem.id, cleanSeason, resolvedItem, _language.value) }
            } else null

            val streamsDef = async {
                stremioRepo.fetchStreams(
                    mediaType = resolvedItem.type,
                    tmdbId = resolvedItem.id,
                    imdbId = resolvedItem.imdbId,
                    title = resolvedItem.title,
                    originalTitle = resolvedItem.originalTitle,
                    releaseYear = resolvedItem.releaseYear,
                    season = cleanSeason,
                    episode = cleanEp,
                    addons = _addons.value
                )
            }

            val episodes = epsDef?.await().orEmpty()
            val streamRes = streamsDef.await()
            val firstPlayable = streamRes.streams.firstOrNull { it.isDirectPlayable }
                ?: streamRes.streams.firstOrNull()
            val errorMsg = if (streamRes.streams.isEmpty()) {
                when {
                    streamRes.statuses.isEmpty() -> "Nenhuma addon Stremio está instalada."
                    streamRes.statuses.all { it.rateLimited } -> "As addons atingiram o limite temporário de requisições. Tente em instantes."
                    else -> "Nenhuma fonte encontrada para este título ou episódio."
                }
            } else null

            _watchState.update {
                it.copy(
                    episodes = episodes,
                    loadingEpisodes = false,
                    streams = streamRes.streams,
                    statuses = streamRes.statuses,
                    selectedStream = firstPlayable,
                    loadingStreams = false,
                    streamError = errorMsg
                )
            }
        }
    }

    fun selectSeason(season: Int) {
        val current = _watchState.value
        val media = current.media ?: return
        if (media.type != MediaType.tv) return
        startWatch(media, season = season, episode = 1, resumeMs = 0L)
    }

    fun selectEpisode(episode: Int) {
        val current = _watchState.value
        val media = current.media ?: return
        startWatch(media, season = current.season, episode = episode, resumeMs = 0L)
    }

    fun retryFetchStreams() {
        val current = _watchState.value
        val media = current.media ?: return
        startWatch(media, season = current.season, episode = current.episode, resumeMs = current.resumePositionMs)
    }

    fun selectStream(stream: StremioStreamItem) {
        _watchState.update { it.copy(selectedStream = stream) }
    }

    fun recordPlaybackProgress(positionMs: Long, durationMs: Long) {
        val current = _watchState.value
        val media = current.media ?: return
        if (positionMs < 5000L || durationMs <= 0L) return
        val profileId = _activeProfile.value?.id ?: AccessControl.DEFAULT_PROFILE_ID
        val epTitle = if (media.type == MediaType.tv) {
            current.episodes.firstOrNull { it.episodeNumber == current.episode }?.name
                ?: "T${current.season} · Ep ${current.episode}"
        } else null

        val next = ContinueWatchingManager.upsertProgress(
            current = _continueWatching.value,
            item = media,
            progressSeconds = positionMs / 1000.0,
            durationSeconds = durationMs / 1000.0,
            season = if (media.type == MediaType.tv) current.season else null,
            episode = if (media.type == MediaType.tv) current.episode else null,
            episodeTitle = epTitle
        )
        _continueWatching.value = next
        viewModelScope.launch {
            prefsStore.saveContinueWatching(uid, profileId, next)
        }
    }

    fun closeWatch() {
        watchJob?.cancel()
        _watchState.value = WatchUiState()
    }

    fun updatePlayerPreferences(transform: (PlayerPreferences) -> PlayerPreferences) {
        val profileId = _activeProfile.value?.id ?: AccessControl.DEFAULT_PROFILE_ID
        val next = transform(_playerPrefs.value)
        _playerPrefs.value = next
        viewModelScope.launch {
            prefsStore.savePlayerPreferences(uid, profileId, next)
        }
    }

    fun resetPlayerPreferences() {
        val profileId = _activeProfile.value?.id ?: AccessControl.DEFAULT_PROFILE_ID
        val next = PlayerPreferences()
        _playerPrefs.value = next
        viewModelScope.launch {
            prefsStore.savePlayerPreferences(uid, profileId, next)
        }
    }

    suspend fun installAddon(rawUrl: String): Result<StremioAddon> {
        val res = stremioRepo.installAddonFromUrl(rawUrl)
        if (res.isSuccess) {
            val installed = res.getOrThrow()
            val dismissed = prefsStore.loadDismissedAddonIds() - installed.id
            prefsStore.saveDismissedAddonIds(dismissed)
            val custom = (prefsStore.loadCustomAddons().filterNot { it.id == installed.id } + installed)
            prefsStore.saveCustomAddons(custom)
            _addons.value = stremioRepo.ensureWithDefaultAddons(custom, dismissed)
        }
        return res
    }

    fun removeAddon(addonId: String) {
        viewModelScope.launch {
            val dismissed = prefsStore.loadDismissedAddonIds().toMutableSet()
            if (addonId == StremioRepository.DEFAULT_FENIXFLIX_ADDON.id) {
                dismissed.add(addonId)
            }
            prefsStore.saveDismissedAddonIds(dismissed)
            val custom = prefsStore.loadCustomAddons().filterNot { it.id == addonId }
            prefsStore.saveCustomAddons(custom)
            _addons.value = stremioRepo.ensureWithDefaultAddons(custom, dismissed)
        }
    }

    fun restoreDefaultAddon() {
        viewModelScope.launch {
            val dismissed = prefsStore.loadDismissedAddonIds() - StremioRepository.DEFAULT_FENIXFLIX_ADDON.id
            prefsStore.saveDismissedAddonIds(dismissed)
            val custom = prefsStore.loadCustomAddons()
            _addons.value = stremioRepo.ensureWithDefaultAddons(custom, dismissed)
        }
    }

    fun resetTasteProfile() {
        val profileId = _activeProfile.value?.id ?: AccessControl.DEFAULT_PROFILE_ID
        val empty = TasteProfile()
        _tasteProfile.value = empty
        _tasteRecommendations.value = emptyList()
        viewModelScope.launch {
            prefsStore.saveTasteProfile(uid, profileId, empty)
        }
    }

    private fun recordTasteInteraction(item: MediaItem, weight: Double) {
        val profileId = _activeProfile.value?.id ?: AccessControl.DEFAULT_PROFILE_ID
        val updated = TasteProfileManager.recordInteraction(_tasteProfile.value, item, weight)
        _tasteProfile.value = updated
        viewModelScope.launch {
            prefsStore.saveTasteProfile(uid, profileId, updated)
        }
    }

    suspend fun upsertAllowedUser(email: String, displayName: String?, role: String, active: Boolean): Result<Unit> =
        firestoreRepo.upsertAllowedUser(email, displayName, role, active)

    suspend fun deleteAllowedUser(emailLower: String): Result<Unit> =
        firestoreRepo.deleteAllowedUser(emailLower)

    suspend fun upsertVipUser(email: String, displayName: String?, planLabel: String?, active: Boolean): Result<Unit> =
        firestoreRepo.upsertVipUser(email, displayName, planLabel, active)

    suspend fun deleteVipUser(emailLower: String): Result<Unit> =
        firestoreRepo.deleteVipUser(emailLower)

    fun showStatusMessage(message: String?) {
        _statusBanner.value = message
    }

    private fun registerItems(items: List<MediaItem>) {
        items.forEach { item ->
            itemRegistry[MediaUtils.getMediaKey(item)] = item
        }
    }

    companion object {
        fun factory(
            context: Context,
            uid: String,
            userEmail: String
        ): ViewModelProvider.Factory = object : ViewModelProvider.Factory {
            @Suppress("UNCHECKED_CAST")
            override fun <T : ViewModel> create(modelClass: Class<T>): T {
                val appCtx = context.applicationContext
                return ReflixViewModel(
                    uid = uid,
                    userEmail = userEmail,
                    firestoreRepo = ReflixFirestoreRepository(appCtx),
                    prefsStore = LocalPreferencesStore(appCtx)
                ) as T
            }
        }
    }
}
