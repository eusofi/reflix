package com.example.ui.screens

import android.view.ViewGroup
import androidx.annotation.OptIn
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.VolumeOff
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.BookmarkBorder
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.ChildCare
import androidx.compose.material.icons.filled.ChevronLeft
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Movie
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.Tv
import androidx.compose.material.icons.outlined.BookmarkBorder
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Movie
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.Tv
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import com.example.R
import com.example.data.model.ContinueWatchingItem
import com.example.data.model.Genre
import com.example.data.model.MainNavTab
import com.example.data.model.MediaItem
import com.example.data.model.ResolvedShelf
import com.example.data.model.StreamingPlatformId
import com.example.data.model.TasteProfile
import com.example.data.model.UserProfile
import com.example.data.seed.StreamingPlatformsData
import com.example.data.seed.TranslationsData
import com.example.domain.util.MediaUtils
import com.example.domain.util.TasteProfileManager
import com.example.ui.components.AwardLaurelBadge
import com.example.ui.components.GlassPillButton
import com.example.ui.components.LiquidGlassSurface
import com.example.ui.components.MediaRowCarousel
import com.example.ui.components.PosterCard
import com.example.ui.components.ReflixAsyncImage
import com.example.ui.components.ReflixBrandLogo
import com.example.ui.theme.EmeraldVip
import com.example.ui.theme.GoldAccent
import com.example.ui.theme.JetBrainsMonoFamily
import com.example.ui.theme.LocalReflixColors
import com.example.ui.theme.ReflixRed
import com.example.ui.theme.UrbanistFamily
import androidx.media3.common.MediaItem as ExoMediaItem

@Composable
fun HomeScreen(
    isExpandedWidth: Boolean,
    activeProfile: UserProfile?,
    activeTab: MainNavTab,
    language: String,
    top10Type: String,
    top10Items: List<MediaItem>,
    spotlightTrailerUrls: Map<String, String?>,
    continueWatching: List<ContinueWatchingItem>,
    genres: List<Genre>,
    selectedGenreId: Int?,
    searchQuery: String,
    categoryShelves: List<ResolvedShelf>,
    browseItems: List<MediaItem>,
    recommendations: List<MediaItem>,
    tasteRecommendations: List<MediaItem>,
    tasteProfile: TasteProfile,
    watchlistItems: List<MediaItem>,
    isLoadingCatalog: Boolean,
    watchlistKeys: Set<String>,
    onSelectTab: (MainNavTab) -> Unit,
    onSearchQueryChange: (String) -> Unit,
    onSelectGenre: (Int?) -> Unit,
    onSelectTop10Type: (String) -> Unit,
    onSelectPlatform: (StreamingPlatformId) -> Unit,
    onOpenMediaInfo: (MediaItem) -> Unit,
    onWatchMedia: (MediaItem) -> Unit,
    onToggleWatchlist: (MediaItem) -> Unit,
    onResumeContinueWatching: (ContinueWatchingItem) -> Unit,
    onRemoveContinueWatching: (ContinueWatchingItem) -> Unit,
    onOpenProfileGate: () -> Unit,
    onOpenSettings: () -> Unit
) {
    val colors = LocalReflixColors.current
    val t = remember(language) { TranslationsData.getTranslations(language) }
    val isKids = activeProfile?.isKids == true

    val navItems = listOf(
        Triple(MainNavTab.home, t.navHome, Icons.Filled.Home to Icons.Outlined.Home),
        Triple(MainNavTab.movies, t.navMovie, Icons.Filled.Movie to Icons.Outlined.Movie),
        Triple(MainNavTab.series, t.navTv, Icons.Filled.Tv to Icons.Outlined.Tv),
        Triple(MainNavTab.mylist, t.navWatchlist, Icons.Filled.Bookmark to Icons.Outlined.BookmarkBorder),
        Triple(MainNavTab.search, "Buscar", Icons.Filled.Search to Icons.Outlined.Search)
    )

    Row(
        modifier = Modifier
            .fillMaxSize()
            .background(colors.background)
    ) {
        if (isExpandedWidth) {
            NavigationRail(
                containerColor = colors.surface,
                contentColor = colors.textPrimary,
                header = {
                    Spacer(Modifier.height(12.dp))
                    ReflixBrandLogo(showWordmark = false, iconSize = 36.dp)
                },
                modifier = Modifier.statusBarsPadding()
            ) {
                Spacer(Modifier.height(16.dp))
                navItems.forEach { (tab, label, icons) ->
                    val selected = activeTab == tab
                    NavigationRailItem(
                        selected = selected,
                        onClick = { onSelectTab(tab) },
                        icon = { Icon(if (selected) icons.first else icons.second, contentDescription = label) },
                        label = { Text(label, maxLines = 1) },
                        modifier = Modifier.testTag("nav_rail_${tab.name}")
                    )
                }
                Spacer(Modifier.weight(1f))
                IconButton(onClick = onOpenSettings, modifier = Modifier.testTag("rail_settings_button")) {
                    Icon(Icons.Filled.Settings, contentDescription = stringResource(R.string.cd_settings_button))
                }
                Spacer(Modifier.height(12.dp))
            }
        }

        Scaffold(
            containerColor = colors.background,
            bottomBar = {
                if (!isExpandedWidth) {
                    NavigationBar(
                        containerColor = colors.glassSurface,
                        contentColor = colors.textPrimary,
                        modifier = Modifier.navigationBarsPadding()
                    ) {
                        navItems.forEach { (tab, label, icons) ->
                            val selected = activeTab == tab
                            NavigationBarItem(
                                selected = selected,
                                onClick = { onSelectTab(tab) },
                                icon = {
                                    Icon(
                                        imageVector = if (selected) icons.first else icons.second,
                                        contentDescription = label
                                    )
                                },
                                label = {
                                    Text(
                                        text = label,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        fontSize = 10.sp
                                    )
                                },
                                modifier = Modifier.testTag("bottom_nav_${tab.name}")
                            )
                        }
                    }
                }
            }
        ) { innerPadding ->
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(bottom = innerPadding.calculateBottomPadding())
            ) {
                when (activeTab) {
                    MainNavTab.mylist -> {
                        WatchlistGridView(
                            title = t.myListTitle,
                            emptyTitle = t.emptyWatchlistTitle,
                            emptyHint = t.emptyWatchlistHint,
                            exploreCta = t.exploreCatalog,
                            items = watchlistItems,
                            onItemClick = onOpenMediaInfo,
                            onExploreClick = { onSelectTab(MainNavTab.home) }
                        )
                    }

                    MainNavTab.search -> {
                        SearchAndFilterView(
                            searchPlaceholder = t.searchPlaceholder,
                            searchQuery = searchQuery,
                            genres = genres,
                            selectedGenreId = selectedGenreId,
                            items = browseItems,
                            isLoading = isLoadingCatalog,
                            noResultsTitle = t.noResultsTitle,
                            noResultsHint = t.noResultsHint,
                            onSearchQueryChange = onSearchQueryChange,
                            onSelectGenre = onSelectGenre,
                            onItemClick = onOpenMediaInfo
                        )
                    }

                    else -> {
                        val spotlightPool = remember(top10Items, recommendations, browseItems) {
                            (top10Items.take(6).ifEmpty { recommendations.take(6) }.ifEmpty { browseItems.take(6) })
                        }
                        val favoriteGenre = remember(tasteProfile) {
                            TasteProfileManager.getTopFavoriteGenre(tasteProfile)
                        }

                        LazyColumn(
                            modifier = Modifier
                                .fillMaxSize()
                                .testTag("home_feed_list"),
                            contentPadding = PaddingValues(bottom = 28.dp),
                            verticalArrangement = Arrangement.spacedBy(26.dp)
                        ) {
                            // 1. Featured Spotlight Cinema Hero
                            if (spotlightPool.isNotEmpty() && selectedGenreId == null) {
                                item(key = "featured_spotlight") {
                                    FeaturedSpotlightSection(
                                        items = spotlightPool,
                                        trailerUrls = spotlightTrailerUrls,
                                        autoplayTrailers = activeProfile?.autoplayPreviews != false,
                                        watchlistKeys = watchlistKeys,
                                        playLabel = t.playButton,
                                        moreInfoLabel = t.moreInfoButton,
                                        onPlayClick = onWatchMedia,
                                        onMoreInfoClick = onOpenMediaInfo,
                                        onToggleWatchlist = onToggleWatchlist
                                    )
                                }
                            } else {
                                item { Spacer(Modifier.statusBarsPadding().height(72.dp)) }
                            }

                            // Kids indicator banner
                            if (isKids) {
                                item(key = "kids_banner") {
                                    Surface(
                                        shape = RoundedCornerShape(16.dp),
                                        color = EmeraldVip.copy(alpha = 0.14f),
                                        border = BorderStroke(1.dp, EmeraldVip.copy(alpha = 0.35f)),
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(horizontal = 16.dp)
                                    ) {
                                        Row(
                                            modifier = Modifier.padding(14.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                                        ) {
                                            Icon(Icons.Filled.ChildCare, null, tint = EmeraldVip)
                                            Column {
                                                Text(
                                                    stringResource(R.string.kids_mode_banner_title),
                                                    style = MaterialTheme.typography.titleSmall,
                                                    color = EmeraldVip,
                                                    fontWeight = FontWeight.Bold
                                                )
                                                Text(
                                                    stringResource(R.string.kids_mode_banner_desc),
                                                    style = MaterialTheme.typography.bodySmall,
                                                    color = colors.textSecondary
                                                )
                                            }
                                        }
                                    }
                                }
                            }

                            // 2. Genre filter chips
                            if (genres.isNotEmpty()) {
                                item(key = "genre_chips") {
                                    LazyRow(
                                        contentPadding = PaddingValues(horizontal = 16.dp),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        item {
                                            FilterChip(
                                                selected = selectedGenreId == null,
                                                onClick = { onSelectGenre(null) },
                                                label = { Text(t.top10All) },
                                                colors = FilterChipDefaults.filterChipColors(
                                                    selectedContainerColor = ReflixRed,
                                                    selectedLabelColor = Color.White
                                                )
                                            )
                                        }
                                        items(genres, key = { it.id }) { g ->
                                            FilterChip(
                                                selected = selectedGenreId == g.id,
                                                onClick = { onSelectGenre(g.id) },
                                                label = { Text(g.name) },
                                                colors = FilterChipDefaults.filterChipColors(
                                                    selectedContainerColor = ReflixRed,
                                                    selectedLabelColor = Color.White
                                                )
                                            )
                                        }
                                    }
                                }
                            }

                            if (selectedGenreId != null) {
                                item(key = "filtered_genre_grid") {
                                    Column(modifier = Modifier.padding(horizontal = 16.dp)) {
                                        val genreName = genres.firstOrNull { it.id == selectedGenreId }?.name.orEmpty()
                                        Text(
                                            text = genreName,
                                            style = MaterialTheme.typography.headlineMedium,
                                            color = colors.textPrimary
                                        )
                                        Spacer(Modifier.height(14.dp))
                                        val rows = browseItems.chunked(if (isExpandedWidth) 5 else 2)
                                        Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
                                            rows.forEach { row ->
                                                Row(
                                                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                                                    modifier = Modifier.fillMaxWidth()
                                                ) {
                                                    row.forEach { item ->
                                                        Box(modifier = Modifier.weight(1f)) {
                                                            PosterCard(
                                                                item = item,
                                                                onClick = { onOpenMediaInfo(item) },
                                                                width = 200.dp
                                                            )
                                                        }
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }
                            } else {
                                // 3. Continue Watching
                                if (continueWatching.isNotEmpty() && activeTab == MainNavTab.home) {
                                    item(key = "continue_watching") {
                                        ContinueWatchingRow(
                                            title = t.continueWatchingTitle,
                                            items = continueWatching,
                                            onResume = onResumeContinueWatching,
                                            onRemove = onRemoveContinueWatching
                                        )
                                    }
                                }

                                // 4. Streaming Platforms Row
                                if (activeTab == MainNavTab.home) {
                                    item(key = "streaming_platforms") {
                                        StreamingPlatformsRow(
                                            title = t.platformsTitle,
                                            onPlatformClick = onSelectPlatform
                                        )
                                    }
                                }

                                // 5. Top 10 Hoje
                                if (top10Items.isNotEmpty() && activeTab == MainNavTab.home) {
                                    item(key = "top10_row") {
                                        TopTenRowSection(
                                            title = t.top10Title,
                                            allLabel = t.top10All,
                                            moviesLabel = t.top10Movies,
                                            seriesLabel = t.top10Series,
                                            selectedType = top10Type,
                                            items = top10Items,
                                            onSelectType = onSelectTop10Type,
                                            onItemClick = onOpenMediaInfo
                                        )
                                    }
                                }

                                // 6. Taste Recommendations
                                if (tasteRecommendations.isNotEmpty()) {
                                    item(key = "taste_recs") {
                                        MediaRowCarousel(
                                            title = t.suggestionsTasteTitle,
                                            subtitle = favoriteGenre?.let { "${t.suggestionsTasteSubtitlePrefix} $it" },
                                            items = tasteRecommendations,
                                            onItemClick = onOpenMediaInfo
                                        )
                                    }
                                }

                                // 7. Curated Recommendations
                                if (recommendations.isNotEmpty()) {
                                    item(key = "primary_recs") {
                                        MediaRowCarousel(
                                            title = t.suggestionsPrimaryTitle,
                                            items = recommendations,
                                            onItemClick = onOpenMediaInfo
                                        )
                                    }
                                }

                                // 8. Dynamic Category Shelves
                                items(categoryShelves, key = { it.id }) { shelf ->
                                    MediaRowCarousel(
                                        title = shelf.title,
                                        items = shelf.items,
                                        onItemClick = onOpenMediaInfo
                                    )
                                }
                            }
                        }
                    }
                }

                // Floating Glass Top Bar (for Home / Movies / Series / MyList)
                if (activeTab != MainNavTab.search) {
                    FloatingTopHeader(
                        activeProfile = activeProfile,
                        isExpandedWidth = isExpandedWidth,
                        onOpenProfileGate = onOpenProfileGate,
                        onOpenSettings = onOpenSettings,
                        onOpenSearch = { onSelectTab(MainNavTab.search) },
                        modifier = Modifier
                            .align(Alignment.TopCenter)
                            .statusBarsPadding()
                    )
                }
            }
        }
    }
}

@Composable
private fun FloatingTopHeader(
    activeProfile: UserProfile?,
    isExpandedWidth: Boolean,
    onOpenProfileGate: () -> Unit,
    onOpenSettings: () -> Unit,
    onOpenSearch: () -> Unit,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 10.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        if (!isExpandedWidth) {
            LiquidGlassSurface(shape = CircleShape) {
                Box(modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp)) {
                    ReflixBrandLogo(iconSize = 26.dp)
                }
            }
        } else {
            Spacer(Modifier.width(1.dp))
        }

        LiquidGlassSurface(shape = CircleShape) {
            Row(
                modifier = Modifier.padding(horizontal = 6.dp, vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(2.dp)
            ) {
                IconButton(onClick = onOpenSearch, modifier = Modifier.testTag("top_search_button")) {
                    Icon(Icons.Filled.Search, contentDescription = stringResource(R.string.cd_search_button))
                }
                IconButton(onClick = onOpenSettings, modifier = Modifier.testTag("top_settings_button")) {
                    Icon(Icons.Filled.Settings, contentDescription = stringResource(R.string.cd_settings_button))
                }
                activeProfile?.let { prof ->
                    Box(
                        modifier = Modifier
                            .padding(end = 4.dp)
                            .clip(CircleShape)
                            .clickable(onClick = onOpenProfileGate)
                            .testTag("top_profile_avatar_button")
                    ) {
                        ProfileAvatarVisual(
                            avatarId = prof.avatarId,
                            avatarUrl = prof.avatarUrl,
                            isKids = false,
                            size = 36.dp
                        )
                    }
                }
            }
        }
    }
}

@OptIn(UnstableApi::class)
@Composable
private fun FeaturedSpotlightSection(
    items: List<MediaItem>,
    trailerUrls: Map<String, String?>,
    autoplayTrailers: Boolean,
    watchlistKeys: Set<String>,
    playLabel: String,
    moreInfoLabel: String,
    onPlayClick: (MediaItem) -> Unit,
    onMoreInfoClick: (MediaItem) -> Unit,
    onToggleWatchlist: (MediaItem) -> Unit
) {
    val colors = LocalReflixColors.current
    val context = LocalContext.current
    var activeIndex by remember(items.size) { mutableIntStateOf(0) }
    val item = items.getOrElse(activeIndex) { items.first() }
    val key = MediaUtils.getMediaKey(item)
    val trailerUrl = if (autoplayTrailers) trailerUrls[key] else null
    var isTrailerPaused by remember(key) { mutableStateOf(false) }
    var isMuted by remember { mutableStateOf(true) }
    val inList = watchlistKeys.contains(key)

    val trailerPlayer = remember(context) {
        ExoPlayer.Builder(context).build().apply {
            repeatMode = Player.REPEAT_MODE_ONE
            volume = 0f
            playWhenReady = true
        }
    }

    DisposableEffect(Unit) {
        onDispose {
            trailerPlayer.release()
        }
    }

    LaunchedEffect(trailerUrl, isTrailerPaused, isMuted) {
        if (!trailerUrl.isNullOrBlank()) {
            val currentUri = trailerPlayer.currentMediaItem?.localConfiguration?.uri?.toString()
            if (currentUri != trailerUrl) {
                trailerPlayer.setMediaItem(ExoMediaItem.fromUri(trailerUrl))
                trailerPlayer.prepare()
            }
            trailerPlayer.volume = if (isMuted) 0f else 1f
            trailerPlayer.playWhenReady = !isTrailerPaused
        } else {
            trailerPlayer.pause()
        }
    }

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .height(540.dp)
            .testTag("featured_spotlight")
    ) {
        ReflixAsyncImage(
            model = MediaUtils.getBackdropModel(item),
            contentDescription = item.title,
            modifier = Modifier.fillMaxSize(),
            contentScale = ContentScale.Crop
        )

        if (!trailerUrl.isNullOrBlank() && !isTrailerPaused) {
            AndroidView(
                factory = { ctx ->
                    PlayerView(ctx).apply {
                        player = trailerPlayer
                        useController = false
                        resizeMode = AspectRatioFrameLayout.RESIZE_MODE_ZOOM
                        layoutParams = ViewGroup.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            ViewGroup.LayoutParams.MATCH_PARENT
                        )
                    }
                },
                update = { view ->
                    view.player = trailerPlayer
                },
                modifier = Modifier.fillMaxSize()
            )
        }

        // Top & Bottom cinema scrim
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        0.0f to Color.Black.copy(alpha = 0.55f),
                        0.32f to Color.Transparent,
                        0.68f to colors.background.copy(alpha = 0.72f),
                        1.0f to colors.background
                    )
                )
        )

        // Trailer Mute & Play/Pause glass controls (when trailer active)
        if (!trailerUrl.isNullOrBlank()) {
            Row(
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .padding(end = 16.dp, bottom = 152.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                LiquidGlassSurface(shape = CircleShape) {
                    IconButton(
                        onClick = { isTrailerPaused = !isTrailerPaused },
                        modifier = Modifier.size(44.dp).testTag("spotlight_trailer_toggle")
                    ) {
                        Icon(
                            imageVector = if (isTrailerPaused) Icons.Filled.PlayArrow else Icons.Filled.Pause,
                            contentDescription = stringResource(R.string.cd_toggle_trailer),
                            tint = Color.White
                        )
                    }
                }
                LiquidGlassSurface(shape = CircleShape) {
                    IconButton(
                        onClick = { isMuted = !isMuted },
                        modifier = Modifier.size(44.dp).testTag("spotlight_mute_toggle")
                    ) {
                        Icon(
                            imageVector = if (isMuted) Icons.AutoMirrored.Filled.VolumeOff else Icons.AutoMirrored.Filled.VolumeUp,
                            contentDescription = stringResource(R.string.cd_mute_trailer),
                            tint = Color.White
                        )
                    }
                }
            }
        }

        // Prev / Next slide arrows
        if (items.size > 1) {
            Row(
                modifier = Modifier
                    .align(Alignment.Center)
                    .fillMaxWidth()
                    .padding(horizontal = 8.dp),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                IconButton(
                    onClick = { activeIndex = if (activeIndex <= 0) items.lastIndex else activeIndex - 1 },
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(Color.Black.copy(alpha = 0.32f))
                ) {
                    Icon(Icons.Filled.ChevronLeft, contentDescription = null, tint = Color.White)
                }
                IconButton(
                    onClick = { activeIndex = (activeIndex + 1) % items.size },
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(Color.Black.copy(alpha = 0.32f))
                ) {
                    Icon(Icons.Filled.ChevronRight, contentDescription = null, tint = Color.White)
                }
            }
        }

        // Foreground Metadata & CTAs
        Column(
            modifier = Modifier
                .align(Alignment.BottomStart)
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 18.dp)
        ) {
            if (!item.logoUrl.isNullOrBlank()) {
                ReflixAsyncImage(
                    model = item.logoUrl,
                    contentDescription = item.title,
                    modifier = Modifier
                        .height(74.dp)
                        .width(240.dp),
                    contentScale = ContentScale.Fit
                )
            } else {
                Text(
                    text = item.title,
                    style = MaterialTheme.typography.displayMedium,
                    color = colors.textPrimary,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }

            Spacer(Modifier.height(10.dp))

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                if (item.rating > 0) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        Icon(Icons.Filled.Star, null, tint = GoldAccent, modifier = Modifier.size(14.dp))
                        Text(MediaUtils.getRatingText(item), fontFamily = JetBrainsMonoFamily, style = MaterialTheme.typography.labelMedium, color = GoldAccent)
                    }
                }
                Text(
                    text = "${item.releaseYear}",
                    fontFamily = JetBrainsMonoFamily,
                    style = MaterialTheme.typography.labelMedium,
                    color = colors.textSecondary
                )
                item.genres.take(2).forEach { g ->
                    Surface(
                        shape = CircleShape,
                        color = colors.glassSurface,
                        border = BorderStroke(1.dp, colors.glassBorder)
                    ) {
                        Text(
                            text = g,
                            style = MaterialTheme.typography.labelSmall,
                            color = colors.textPrimary,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 3.dp)
                        )
                    }
                }
            }

            item.awardInfo?.let { aw ->
                Spacer(Modifier.height(10.dp))
                AwardLaurelBadge(award = aw)
            }

            if (item.overview.isNotBlank()) {
                Spacer(Modifier.height(10.dp))
                Text(
                    text = item.overview,
                    style = MaterialTheme.typography.bodyMedium,
                    color = colors.textSecondary,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }

            Spacer(Modifier.height(16.dp))

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                GlassPillButton(
                    text = playLabel,
                    isPrimary = true,
                    onClick = { onPlayClick(item) },
                    leadingIcon = { Icon(Icons.Filled.PlayArrow, null, modifier = Modifier.size(20.dp)) },
                    modifier = Modifier.testTag("hero_play_button")
                )
                GlassPillButton(
                    text = moreInfoLabel,
                    isPrimary = false,
                    onClick = { onMoreInfoClick(item) },
                    leadingIcon = { Icon(Icons.Filled.Info, null, modifier = Modifier.size(18.dp)) },
                    modifier = Modifier.testTag("hero_info_button")
                )
                LiquidGlassSurface(shape = CircleShape) {
                    IconButton(
                        onClick = { onToggleWatchlist(item) },
                        modifier = Modifier.size(48.dp).testTag("hero_watchlist_button")
                    ) {
                        Icon(
                            imageVector = if (inList) Icons.Filled.Check else Icons.Filled.Add,
                            contentDescription = stringResource(R.string.cd_watchlist_toggle),
                            tint = if (inList) EmeraldVip else colors.textPrimary
                        )
                    }
                }
            }

            if (items.size > 1) {
                Spacer(Modifier.height(14.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    items.forEachIndexed { idx, _ ->
                        Box(
                            modifier = Modifier
                                .height(4.dp)
                                .width(if (idx == activeIndex) 22.dp else 8.dp)
                                .clip(CircleShape)
                                .background(if (idx == activeIndex) ReflixRed else Color.White.copy(alpha = 0.35f))
                                .clickable { activeIndex = idx }
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun ContinueWatchingRow(
    title: String,
    items: List<ContinueWatchingItem>,
    onResume: (ContinueWatchingItem) -> Unit,
    onRemove: (ContinueWatchingItem) -> Unit
) {
    val colors = LocalReflixColors.current
    Column(modifier = Modifier.fillMaxWidth()) {
        Text(
            text = title,
            style = MaterialTheme.typography.titleLarge,
            color = colors.textPrimary,
            fontWeight = FontWeight.Bold,
            modifier = Modifier.padding(horizontal = 16.dp)
        )
        Spacer(Modifier.height(12.dp))
        LazyRow(
            contentPadding = PaddingValues(horizontal = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            items(items, key = { "${it.type.asApiString()}:${it.id}" }) { entry ->
                Box(
                    modifier = Modifier
                        .width(216.dp)
                        .clip(RoundedCornerShape(16.dp))
                        .background(colors.surface)
                        .border(1.dp, colors.glassBorder, RoundedCornerShape(16.dp))
                        .clickable { onResume(entry) }
                        .testTag("continue_card_${entry.id}")
                ) {
                    Column {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .aspectRatio(16f / 9f)
                        ) {
                            ReflixAsyncImage(
                                model = MediaUtils.resolveAssetModel(entry.backdropUrl.ifBlank { entry.posterUrl }),
                                contentDescription = entry.title,
                                modifier = Modifier.fillMaxSize(),
                                contentScale = ContentScale.Crop
                            )
                            Box(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .background(Color.Black.copy(alpha = 0.25f)),
                                contentAlignment = Alignment.Center
                            ) {
                                Surface(shape = CircleShape, color = Color.Black.copy(alpha = 0.65f), modifier = Modifier.size(40.dp)) {
                                    Box(contentAlignment = Alignment.Center) {
                                        Icon(Icons.Filled.PlayArrow, null, tint = Color.White)
                                    }
                                }
                            }
                            IconButton(
                                onClick = { onRemove(entry) },
                                modifier = Modifier
                                    .align(Alignment.TopEnd)
                                    .padding(4.dp)
                                    .size(30.dp)
                                    .clip(CircleShape)
                                    .background(Color.Black.copy(alpha = 0.6f))
                            ) {
                                Icon(Icons.Filled.Close, contentDescription = "Remover", tint = Color.White, modifier = Modifier.size(14.dp))
                            }
                            LinearProgressIndicator(
                                progress = { entry.progressFraction },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(3.5.dp)
                                    .align(Alignment.BottomCenter),
                                color = ReflixRed,
                                trackColor = Color.White.copy(alpha = 0.25f)
                            )
                        }
                        Column(modifier = Modifier.padding(10.dp)) {
                            Text(
                                text = entry.title,
                                style = MaterialTheme.typography.titleSmall,
                                color = colors.textPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = entry.episodeTitle ?: if (entry.season != null) "T${entry.season} · Ep ${entry.episode}" else "Continuar",
                                style = MaterialTheme.typography.bodySmall,
                                color = colors.textSecondary,
                                maxLines = 1
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun StreamingPlatformsRow(
    title: String,
    onPlatformClick: (StreamingPlatformId) -> Unit
) {
    val colors = LocalReflixColors.current
    Column(modifier = Modifier.fillMaxWidth()) {
        Text(
            text = title,
            style = MaterialTheme.typography.titleLarge,
            color = colors.textPrimary,
            fontWeight = FontWeight.Bold,
            modifier = Modifier.padding(horizontal = 16.dp)
        )
        Spacer(Modifier.height(12.dp))
        LazyRow(
            contentPadding = PaddingValues(horizontal = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            items(StreamingPlatformsData.STREAMING_PLATFORMS, key = { it.id.rawId }) { plat ->
                val accent = Color(plat.accentColorHex)
                Box(
                    modifier = Modifier
                        .width(172.dp)
                        .height(98.dp)
                        .clip(RoundedCornerShape(18.dp))
                        .background(Color(plat.emblemBgColorHex))
                        .border(1.dp, accent.copy(alpha = 0.4f), RoundedCornerShape(18.dp))
                        .clickable { onPlatformClick(plat.id) }
                        .testTag("platform_card_${plat.id.rawId}")
                ) {
                    ReflixAsyncImage(
                        model = MediaUtils.resolveAssetModel(plat.bannerUrl),
                        contentDescription = null,
                        modifier = Modifier
                            .fillMaxSize()
                            .alpha(0.32f),
                        contentScale = ContentScale.Crop
                    )
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(
                                Brush.verticalGradient(
                                    listOf(
                                        Color(plat.emblemBgColorHex).copy(alpha = 0.45f),
                                        Color(plat.emblemBgColorHex).copy(alpha = 0.90f)
                                    )
                                )
                            ),
                        contentAlignment = Alignment.Center
                    ) {
                        ReflixAsyncImage(
                            model = MediaUtils.resolveAssetModel(plat.officialLogoUrl),
                            contentDescription = plat.name,
                            modifier = Modifier
                                .fillMaxWidth(0.68f)
                                .height(36.dp),
                            contentScale = ContentScale.Fit,
                            useSvgLoader = true
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun TopTenRowSection(
    title: String,
    allLabel: String,
    moviesLabel: String,
    seriesLabel: String,
    selectedType: String,
    items: List<MediaItem>,
    onSelectType: (String) -> Unit,
    onItemClick: (MediaItem) -> Unit
) {
    val colors = LocalReflixColors.current
    Column(modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleLarge,
                color = colors.textPrimary,
                fontWeight = FontWeight.Bold
            )
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf("all" to allLabel, "movie" to moviesLabel, "tv" to seriesLabel).forEach { (key, label) ->
                    val selected = selectedType == key
                    Surface(
                        onClick = { onSelectType(key) },
                        shape = CircleShape,
                        color = if (selected) ReflixRed else colors.glassSurface,
                        border = BorderStroke(1.dp, if (selected) ReflixRed else colors.glassBorder)
                    ) {
                        Text(
                            text = label,
                            style = MaterialTheme.typography.labelSmall,
                            color = if (selected) Color.White else colors.textSecondary,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                        )
                    }
                }
            }
        }

        Spacer(Modifier.height(14.dp))
        LazyRow(
            contentPadding = PaddingValues(horizontal = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            itemsIndexed(items, key = { _, m -> "${m.type.asApiString()}:${m.id}" }) { index, item ->
                Box(
                    modifier = Modifier.width(170.dp),
                    contentAlignment = Alignment.BottomStart
                ) {
                    Text(
                        text = "${index + 1}",
                        fontFamily = UrbanistFamily,
                        fontWeight = FontWeight.Black,
                        fontSize = 86.sp,
                        color = colors.textPrimary.copy(alpha = 0.22f),
                        modifier = Modifier
                            .align(Alignment.BottomStart)
                            .offset(x = (-4).dp, y = (-26).dp)
                    )
                    PosterCard(
                        item = item,
                        onClick = { onItemClick(item) },
                        width = 132.dp,
                        modifier = Modifier.align(Alignment.CenterEnd)
                    )
                }
            }
        }
    }
}

@Composable
private fun SearchAndFilterView(
    searchPlaceholder: String,
    searchQuery: String,
    genres: List<Genre>,
    selectedGenreId: Int?,
    items: List<MediaItem>,
    isLoading: Boolean,
    noResultsTitle: String,
    noResultsHint: String,
    onSearchQueryChange: (String) -> Unit,
    onSelectGenre: (Int?) -> Unit,
    onItemClick: (MediaItem) -> Unit
) {
    val colors = LocalReflixColors.current
    Column(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .padding(top = 12.dp)
    ) {
        OutlinedTextField(
            value = searchQuery,
            onValueChange = onSearchQueryChange,
            placeholder = { Text(searchPlaceholder) },
            leadingIcon = { Icon(Icons.Filled.Search, null) },
            trailingIcon = {
                if (searchQuery.isNotEmpty()) {
                    IconButton(onClick = { onSearchQueryChange("") }) {
                        Icon(Icons.Filled.Close, contentDescription = "Limpar busca")
                    }
                }
            },
            singleLine = true,
            shape = CircleShape,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp)
                .testTag("search_catalog_input")
        )
        Spacer(Modifier.height(12.dp))
        LazyRow(
            contentPadding = PaddingValues(horizontal = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            item {
                FilterChip(
                    selected = selectedGenreId == null,
                    onClick = { onSelectGenre(null) },
                    label = { Text("Todos") }
                )
            }
            items(genres, key = { it.id }) { g ->
                FilterChip(
                    selected = selectedGenreId == g.id,
                    onClick = { onSelectGenre(g.id) },
                    label = { Text(g.name) }
                )
            }
        }
        Spacer(Modifier.height(12.dp))
        if (isLoading) {
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = ReflixRed)
            }
        } else if (items.isEmpty()) {
            Column(
                modifier = Modifier.fillMaxSize().padding(32.dp),
                verticalArrangement = Arrangement.Center,
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text(noResultsTitle, style = MaterialTheme.typography.titleMedium, color = colors.textPrimary)
                Spacer(Modifier.height(6.dp))
                Text(noResultsHint, style = MaterialTheme.typography.bodySmall, color = colors.textSecondary)
            }
        } else {
            LazyVerticalGrid(
                columns = GridCells.Adaptive(130.dp),
                contentPadding = PaddingValues(16.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                items(items, key = { "${it.type.asApiString()}:${it.id}" }) { media ->
                    PosterCard(item = media, onClick = { onItemClick(media) }, width = 160.dp)
                }
            }
        }
    }
}

@Composable
private fun WatchlistGridView(
    title: String,
    emptyTitle: String,
    emptyHint: String,
    exploreCta: String,
    items: List<MediaItem>,
    onItemClick: (MediaItem) -> Unit,
    onExploreClick: () -> Unit
) {
    val colors = LocalReflixColors.current
    Column(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .padding(top = 74.dp)
    ) {
        Text(
            text = title,
            style = MaterialTheme.typography.headlineMedium,
            color = colors.textPrimary,
            modifier = Modifier.padding(horizontal = 16.dp)
        )
        Spacer(Modifier.height(14.dp))
        if (items.isEmpty()) {
            Column(
                modifier = Modifier.fillMaxSize().padding(32.dp),
                verticalArrangement = Arrangement.Center,
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Icon(Icons.Filled.BookmarkBorder, null, tint = colors.textMuted, modifier = Modifier.size(48.dp))
                Spacer(Modifier.height(12.dp))
                Text(emptyTitle, style = MaterialTheme.typography.titleMedium, color = colors.textPrimary)
                Spacer(Modifier.height(6.dp))
                Text(emptyHint, style = MaterialTheme.typography.bodySmall, color = colors.textSecondary)
                Spacer(Modifier.height(18.dp))
                GlassPillButton(text = exploreCta, isPrimary = true, onClick = onExploreClick)
            }
        } else {
            LazyVerticalGrid(
                columns = GridCells.Adaptive(130.dp),
                contentPadding = PaddingValues(16.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                items(items, key = { "${it.type.asApiString()}:${it.id}" }) { media ->
                    PosterCard(item = media, onClick = { onItemClick(media) }, width = 160.dp)
                }
            }
        }
    }
}
