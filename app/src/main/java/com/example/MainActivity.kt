package com.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.material3.windowsizeclass.ExperimentalMaterial3WindowSizeClassApi
import androidx.compose.material3.windowsizeclass.WindowWidthSizeClass
import androidx.compose.material3.windowsizeclass.calculateWindowSizeClass
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.data.firebase.AuthManager
import com.example.data.local.LocalPreferencesStore
import com.example.data.model.AccessGateState
import com.example.data.seed.TranslationsData
import com.example.ui.screens.HomeScreen
import com.example.ui.screens.MediaInfoSheet
import com.example.ui.screens.PlatformShowcaseScreen
import com.example.ui.screens.PrivateLoginScreen
import com.example.ui.screens.ProfileGateScreen
import com.example.ui.screens.SettingsSheet
import com.example.ui.screens.WatchScreen
import com.example.ui.theme.ReflixTheme
import com.example.ui.viewmodel.ReflixViewModel
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    @OptIn(ExperimentalMaterial3WindowSizeClassApi::class)
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        val authManager = AuthManager(applicationContext)
        val prefsStore = LocalPreferencesStore(applicationContext)

        setContent {
            val windowSizeClass = calculateWindowSizeClass(this)
            val isExpandedWidth = windowSizeClass.widthSizeClass == WindowWidthSizeClass.Expanded

            val firebaseUser by authManager.authStateFlow().collectAsStateWithLifecycle(
                initialValue = authManager.currentUser
            )
            val isDarkTheme by prefsStore.isDarkThemeFlow.collectAsStateWithLifecycle(initialValue = true)
            val storedLanguage by prefsStore.languageFlow.collectAsStateWithLifecycle(
                initialValue = TranslationsData.DEFAULT_LANGUAGE
            )

            val scope = rememberCoroutineScope()
            val activityContext = LocalContext.current

            var signingIn by remember { mutableStateOf(false) }
            var authError by remember { mutableStateOf<String?>(null) }

            LaunchedEffect(Unit) {
                authManager.attemptSilentSignIn(this@MainActivity)
            }

            fun triggerGoogleSignIn() {
                if (signingIn) return
                scope.launch {
                    signingIn = true
                    authError = null
                    val res = authManager.signInWithGoogle(activityContext)
                    if (res.isFailure) {
                        authError = res.exceptionOrNull()?.localizedMessage
                            ?: getString(R.string.login_error_generic)
                    }
                    signingIn = false
                }
            }

            fun triggerSwitchGoogleAccount() {
                if (signingIn) return
                scope.launch {
                    signingIn = true
                    authError = null
                    authManager.signOut()
                    val res = authManager.signInWithGoogle(activityContext)
                    if (res.isFailure) {
                        authError = res.exceptionOrNull()?.localizedMessage
                            ?: getString(R.string.login_error_generic)
                    }
                    signingIn = false
                }
            }

            ReflixTheme(darkTheme = isDarkTheme) {
                val activeUser = firebaseUser
                if (activeUser == null) {
                    PrivateLoginScreen(
                        mode = AccessGateState.SignedOut,
                        userEmail = null,
                        authError = authError,
                        signingIn = signingIn,
                        language = storedLanguage,
                        onLanguageChange = { lang ->
                            scope.launch { prefsStore.setLanguage(lang) }
                        },
                        onGoogleSignIn = ::triggerGoogleSignIn,
                        onSwitchGoogleAccount = ::triggerSwitchGoogleAccount,
                        onSignOut = {
                            scope.launch { authManager.signOut() }
                        }
                    )
                } else {
                    key(activeUser.uid) {
                        val vm: ReflixViewModel = viewModel(
                            key = activeUser.uid,
                            factory = ReflixViewModel.factory(
                                context = applicationContext,
                                uid = activeUser.uid,
                                userEmail = activeUser.email.orEmpty()
                            )
                        )

                        val accessGateState by vm.accessGateState.collectAsStateWithLifecycle()
                        val isOwner by vm.isOwner.collectAsStateWithLifecycle()
                        val isVip by vm.isVip.collectAsStateWithLifecycle()
                        val vipPlanLabel by vm.vipPlanLabel.collectAsStateWithLifecycle()
                        val profilesState by vm.profilesState.collectAsStateWithLifecycle()
                        val activeProfile by vm.activeProfile.collectAsStateWithLifecycle()
                        val showProfileGate by vm.showProfileGate.collectAsStateWithLifecycle()
                        val allowedUsersState by vm.allowedUsersState.collectAsStateWithLifecycle()
                        val vipUsersState by vm.vipUsersState.collectAsStateWithLifecycle()

                        val vmIsDarkTheme by vm.isDarkTheme.collectAsStateWithLifecycle()
                        val language by vm.language.collectAsStateWithLifecycle()
                        val activeTab by vm.activeTab.collectAsStateWithLifecycle()
                        val selectedPlatformId by vm.selectedPlatformId.collectAsStateWithLifecycle()
                        val platformShowcase by vm.platformShowcase.collectAsStateWithLifecycle()

                        val top10Type by vm.top10Type.collectAsStateWithLifecycle()
                        val top10Items by vm.top10Items.collectAsStateWithLifecycle()
                        val spotlightTrailerUrls by vm.spotlightTrailerUrls.collectAsStateWithLifecycle()
                        val continueWatching by vm.continueWatching.collectAsStateWithLifecycle()
                        val genres by vm.genres.collectAsStateWithLifecycle()
                        val selectedGenreId by vm.selectedGenreId.collectAsStateWithLifecycle()
                        val searchQuery by vm.searchQuery.collectAsStateWithLifecycle()
                        val categoryShelves by vm.categoryShelves.collectAsStateWithLifecycle()
                        val browseItems by vm.browseItems.collectAsStateWithLifecycle()
                        val recommendations by vm.recommendations.collectAsStateWithLifecycle()
                        val tasteRecommendations by vm.tasteRecommendations.collectAsStateWithLifecycle()
                        val tasteProfile by vm.tasteProfile.collectAsStateWithLifecycle()
                        val watchlistKeys by vm.watchlistKeys.collectAsStateWithLifecycle()
                        val isLoadingCatalog by vm.isLoadingCatalog.collectAsStateWithLifecycle()

                        val playerPrefs by vm.playerPrefs.collectAsStateWithLifecycle()
                        val addons by vm.addons.collectAsStateWithLifecycle()
                        val selectedMediaDetails by vm.selectedMediaDetails.collectAsStateWithLifecycle()
                        val loadingDetails by vm.loadingDetails.collectAsStateWithLifecycle()
                        val mediaInfoOpen by vm.mediaInfoOpen.collectAsStateWithLifecycle()
                        val watchState by vm.watchState.collectAsStateWithLifecycle()
                        val avatarSearchGroups by vm.avatarSearchGroups.collectAsStateWithLifecycle()
                        val searchingAvatars by vm.searchingAvatars.collectAsStateWithLifecycle()

                        var settingsOpen by remember { mutableStateOf(false) }
                        var settingsInitialTab by remember { mutableIntStateOf(0) }

                        val watchlistItems = remember(
                            watchlistKeys,
                            browseItems,
                            top10Items,
                            recommendations,
                            tasteRecommendations,
                            categoryShelves
                        ) {
                            vm.getWatchlistItems()
                        }

                        when (accessGateState) {
                            AccessGateState.Loading,
                            AccessGateState.Denied,
                            AccessGateState.SignedOut -> {
                                PrivateLoginScreen(
                                    mode = accessGateState,
                                    userEmail = activeUser.email,
                                    authError = authError,
                                    signingIn = signingIn,
                                    language = language,
                                    onLanguageChange = vm::setLanguage,
                                    onGoogleSignIn = ::triggerGoogleSignIn,
                                    onSwitchGoogleAccount = ::triggerSwitchGoogleAccount,
                                    onSignOut = {
                                        scope.launch { authManager.signOut() }
                                    }
                                )
                            }

                            AccessGateState.Authorized -> {
                                when {
                                    showProfileGate -> {
                                        ProfileGateScreen(
                                            profilesState = profilesState,
                                            userEmail = activeUser.email.orEmpty(),
                                            isOwner = isOwner,
                                            isVip = isVip,
                                            vipPlanLabel = vipPlanLabel,
                                            avatarSearchGroups = avatarSearchGroups,
                                            searchingAvatars = searchingAvatars,
                                            onSearchAvatars = vm::searchCharacterAvatars,
                                            onSelectProfile = vm::selectProfile,
                                            onSaveProfile = vm::saveProfile,
                                            onDeleteProfile = vm::deleteProfile,
                                            onOpenOwnerSettings = {
                                                settingsInitialTab = 1
                                                settingsOpen = true
                                            },
                                            onSignOut = {
                                                scope.launch { authManager.signOut() }
                                            }
                                        )
                                    }

                                    watchState.isWatching && watchState.media != null -> {
                                        WatchScreen(
                                            watchState = watchState,
                                            playerPrefs = playerPrefs,
                                            language = language,
                                            isVip = isVip,
                                            autoplayNextEpisode = activeProfile?.autoplayNextEpisode ?: true,
                                            onBack = vm::closeWatch,
                                            onSelectSeason = vm::selectSeason,
                                            onSelectEpisode = vm::selectEpisode,
                                            onSelectStream = vm::selectStream,
                                            onRetryStreams = vm::retryFetchStreams,
                                            onOpenSettings = {
                                                settingsInitialTab = 0
                                                settingsOpen = true
                                            },
                                            onUpdatePlayerPrefs = vm::updatePlayerPreferences,
                                            onSaveProgress = vm::recordPlaybackProgress,
                                            onSelectRelated = { related ->
                                                vm.startWatch(related)
                                            }
                                        )
                                    }

                                    selectedPlatformId != null && platformShowcase != null -> {
                                        PlatformShowcaseScreen(
                                            showcaseState = platformShowcase!!,
                                            onBack = vm::closePlatformShowcase,
                                            onItemClick = vm::openMediaInfo
                                        )
                                    }

                                    else -> {
                                        HomeScreen(
                                            isExpandedWidth = isExpandedWidth,
                                            activeProfile = activeProfile,
                                            activeTab = activeTab,
                                            language = language,
                                            top10Type = top10Type,
                                            top10Items = top10Items,
                                            spotlightTrailerUrls = spotlightTrailerUrls,
                                            continueWatching = continueWatching,
                                            genres = genres,
                                            selectedGenreId = selectedGenreId,
                                            searchQuery = searchQuery,
                                            categoryShelves = categoryShelves,
                                            browseItems = browseItems,
                                            recommendations = recommendations,
                                            tasteRecommendations = tasteRecommendations,
                                            tasteProfile = tasteProfile,
                                            watchlistItems = watchlistItems,
                                            isLoadingCatalog = isLoadingCatalog,
                                            watchlistKeys = watchlistKeys,
                                            onSelectTab = vm::selectTab,
                                            onSearchQueryChange = vm::updateSearchQuery,
                                            onSelectGenre = vm::selectGenre,
                                            onSelectTop10Type = vm::selectTop10Type,
                                            onSelectPlatform = vm::selectPlatform,
                                            onOpenMediaInfo = vm::openMediaInfo,
                                            onWatchMedia = { item -> vm.startWatch(item) },
                                            onToggleWatchlist = vm::toggleWatchlist,
                                            onResumeContinueWatching = vm::resumeContinueWatching,
                                            onRemoveContinueWatching = vm::removeContinueWatching,
                                            onOpenProfileGate = vm::openProfileGate,
                                            onOpenSettings = {
                                                settingsInitialTab = 0
                                                settingsOpen = true
                                            }
                                        )
                                    }
                                }

                                if (mediaInfoOpen && !watchState.isWatching) {
                                    MediaInfoSheet(
                                        details = selectedMediaDetails,
                                        isLoading = loadingDetails,
                                        language = language,
                                        isInWatchlist = vm::isInWatchlist,
                                        onDismiss = vm::closeMediaInfo,
                                        onWatchNow = { item -> vm.startWatch(item) },
                                        onToggleWatchlist = vm::toggleWatchlist,
                                        onSelectRelated = vm::openMediaInfo
                                    )
                                }

                                if (settingsOpen) {
                                    SettingsSheet(
                                        isOwner = isOwner,
                                        userEmail = activeUser.email.orEmpty(),
                                        isDarkTheme = vmIsDarkTheme,
                                        language = language,
                                        playerPrefs = playerPrefs,
                                        addons = addons,
                                        tasteProfile = tasteProfile,
                                        allowedUsersState = allowedUsersState,
                                        vipUsersState = vipUsersState,
                                        initialTabIndex = settingsInitialTab,
                                        onDismiss = { settingsOpen = false },
                                        onToggleTheme = vm::setDarkTheme,
                                        onSelectLanguage = vm::setLanguage,
                                        onUpdatePlayerPrefs = vm::updatePlayerPreferences,
                                        onResetPlayerPrefs = vm::resetPlayerPreferences,
                                        onInstallAddon = vm::installAddon,
                                        onRemoveAddon = vm::removeAddon,
                                        onRestoreDefaultAddon = vm::restoreDefaultAddon,
                                        onResetTasteProfile = vm::resetTasteProfile,
                                        onUpsertAllowedUser = vm::upsertAllowedUser,
                                        onDeleteAllowedUser = vm::deleteAllowedUser,
                                        onUpsertVipUser = vm::upsertVipUser,
                                        onDeleteVipUser = vm::deleteVipUser,
                                        onSignOut = {
                                            settingsOpen = false
                                            scope.launch { authManager.signOut() }
                                        }
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
