package com.example.ui.screens

import android.content.Intent
import android.content.pm.ActivityInfo
import android.media.audiofx.LoudnessEnhancer
import android.net.Uri
import android.view.ViewGroup
import android.view.WindowManager
import androidx.activity.compose.BackHandler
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
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.filled.AspectRatio
import androidx.compose.material.icons.filled.BrightnessHigh
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Forward10
import androidx.compose.material.icons.filled.Fullscreen
import androidx.compose.material.icons.filled.FullscreenExit
import androidx.compose.material.icons.filled.OpenInNew
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Replay10
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Speed
import androidx.compose.material.icons.filled.WorkspacePremium
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.common.PlaybackParameters
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import com.example.R
import com.example.data.firebase.findActivity
import com.example.data.model.MediaItem
import com.example.data.model.MediaType
import com.example.data.model.PlayerPreferences
import com.example.data.model.StremioStreamItem
import com.example.data.seed.TranslationsData
import com.example.domain.util.DownloadHelper
import com.example.domain.util.DownloadTriggerResult
import com.example.domain.util.StremioRanker
import com.example.ui.components.LiquidGlassSurface
import com.example.ui.components.MediaRowCarousel
import com.example.ui.components.ReflixAsyncImage
import com.example.ui.theme.EmeraldVip
import com.example.ui.theme.GoldAccent
import com.example.ui.theme.JetBrainsMonoFamily
import com.example.ui.theme.LocalReflixColors
import com.example.ui.theme.ReflixRed
import com.example.ui.viewmodel.WatchUiState
import kotlinx.coroutines.delay
import androidx.media3.common.MediaItem as ExoMediaItem

@OptIn(UnstableApi::class)
@Composable
fun WatchScreen(
    watchState: WatchUiState,
    playerPrefs: PlayerPreferences,
    language: String,
    isVip: Boolean,
    autoplayNextEpisode: Boolean,
    onBack: () -> Unit,
    onSelectSeason: (Int) -> Unit,
    onSelectEpisode: (Int) -> Unit,
    onSelectStream: (StremioStreamItem) -> Unit,
    onRetryStreams: () -> Unit,
    onOpenSettings: () -> Unit,
    onUpdatePlayerPrefs: ((PlayerPreferences) -> PlayerPreferences) -> Unit,
    onSaveProgress: (positionMs: Long, durationMs: Long) -> Unit,
    onSelectRelated: (MediaItem) -> Unit
) {
    val context = LocalContext.current
    val activity = remember(context) { context.findActivity() }
    val colors = LocalReflixColors.current
    val t = remember(language) { TranslationsData.getTranslations(language) }
    val media = watchState.media ?: return
    val selectedStream = watchState.selectedStream

    var isFullscreen by remember { mutableStateOf(false) }
    var controlsVisible by remember { mutableStateOf(true) }
    var audioPanelOpen by remember { mutableStateOf(false) }
    var isPlaying by remember { mutableStateOf(true) }
    var isBuffering by remember { mutableStateOf(false) }
    var positionMs by remember { mutableLongStateOf(0L) }
    var durationMs by remember { mutableLongStateOf(0L) }
    var downloadBanner by remember { mutableStateOf<String?>(null) }
    var dismissedNextPrompt by remember(watchState.season, watchState.episode) { mutableStateOf(false) }

    BackHandler {
        if (isFullscreen) isFullscreen = false else onBack()
    }

    // Apply orientation & brightness cleanly
    DisposableEffect(isFullscreen) {
        activity?.requestedOrientation = if (isFullscreen) {
            ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
        } else {
            ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        }
        onDispose {
            activity?.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        }
    }

    DisposableEffect(playerPrefs.brightness) {
        val window = activity?.window
        if (window != null) {
            val lp = window.attributes
            lp.screenBrightness = playerPrefs.brightness.coerceIn(0.1f, 1.0f)
            window.attributes = lp
        }
        onDispose {
            if (window != null) {
                val lp = window.attributes
                lp.screenBrightness = WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE
                window.attributes = lp
            }
        }
    }

    val exoPlayer = remember(context) {
        val httpFactory = DefaultHttpDataSource.Factory()
            .setAllowCrossProtocolRedirects(true)
            .setUserAgent("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36")
        ExoPlayer.Builder(context)
            .setMediaSourceFactory(DefaultMediaSourceFactory(httpFactory))
            .build()
    }

    var loudnessEnhancer by remember { mutableStateOf<LoudnessEnhancer?>(null) }

    DisposableEffect(exoPlayer) {
        val listener = object : Player.Listener {
            override fun onIsPlayingChanged(playing: Boolean) {
                isPlaying = playing
            }

            override fun onPlaybackStateChanged(playbackState: Int) {
                isBuffering = playbackState == Player.STATE_BUFFERING
            }

            override fun onAudioSessionIdChanged(audioSessionId: Int) {
                runCatching {
                    loudnessEnhancer?.release()
                    loudnessEnhancer = LoudnessEnhancer(audioSessionId).apply {
                        val gainMb = ((playerPrefs.volumeBoost - 1f).coerceIn(0f, 4f) * 600f).toInt()
                        setTargetGain(gainMb)
                        enabled = playerPrefs.volumeBoost > 1.05f
                    }
                }
            }
        }
        exoPlayer.addListener(listener)
        onDispose {
            runCatching { loudnessEnhancer?.release() }
            loudnessEnhancer = null
            exoPlayer.removeListener(listener)
            exoPlayer.release()
        }
    }

    LaunchedEffect(playerPrefs.volumeBoost) {
        runCatching {
            loudnessEnhancer?.apply {
                val gainMb = ((playerPrefs.volumeBoost - 1f).coerceIn(0f, 4f) * 600f).toInt()
                setTargetGain(gainMb)
                enabled = playerPrefs.volumeBoost > 1.05f
            }
        }
    }

    LaunchedEffect(playerPrefs.playbackSpeed) {
        exoPlayer.playbackParameters = PlaybackParameters(playerPrefs.playbackSpeed.coerceIn(0.5f, 2.0f))
    }

    // Bind playable HTTP/HLS stream URL to ExoPlayer
    val streamUrl = selectedStream?.url?.takeIf { it.startsWith("http://") || it.startsWith("https://") }
    LaunchedEffect(streamUrl) {
        if (!streamUrl.isNullOrBlank()) {
            val currentUri = exoPlayer.currentMediaItem?.localConfiguration?.uri?.toString()
            if (currentUri != streamUrl) {
                exoPlayer.setMediaItem(ExoMediaItem.fromUri(streamUrl))
                exoPlayer.prepare()
                if (watchState.resumePositionMs > 5000L) {
                    exoPlayer.seekTo(watchState.resumePositionMs)
                }
                exoPlayer.playWhenReady = true
            }
        } else {
            exoPlayer.stop()
        }
    }

    // Periodic progress tracking & Continue Watching persistence
    LaunchedEffect(exoPlayer, streamUrl) {
        var tick = 0
        while (true) {
            positionMs = exoPlayer.currentPosition.coerceAtLeast(0L)
            durationMs = exoPlayer.duration.coerceAtLeast(0L)
            if (tick % 5 == 0 && exoPlayer.isPlaying && durationMs > 0L) {
                onSaveProgress(positionMs, durationMs)
            }
            tick++
            delay(1000L)
        }
    }

    val nextEpisodeObj = remember(media.type, watchState.episodes, watchState.episode) {
        if (media.type == MediaType.tv) {
            watchState.episodes.firstOrNull { it.episodeNumber == watchState.episode + 1 }
        } else null
    }
    val remainingSec = if (durationMs > 10_000L) ((durationMs - positionMs) / 1000L) else Long.MAX_VALUE
    val showNextEpisodePrompt = autoplayNextEpisode &&
        !dismissedNextPrompt &&
        nextEpisodeObj != null &&
        remainingSec in 1..15

    LaunchedEffect(showNextEpisodePrompt, nextEpisodeObj?.episodeNumber) {
        if (showNextEpisodePrompt && remainingSec <= 1 && nextEpisodeObj != null) {
            onSelectEpisode(nextEpisodeObj.episodeNumber)
        }
    }

    val resizeMode = when (playerPrefs.aspectRatioMode) {
        "cover" -> AspectRatioFrameLayout.RESIZE_MODE_ZOOM
        "fill" -> AspectRatioFrameLayout.RESIZE_MODE_FILL
        "zoom" -> AspectRatioFrameLayout.RESIZE_MODE_FIXED_WIDTH
        else -> AspectRatioFrameLayout.RESIZE_MODE_FIT
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF050608))
            .then(if (!isFullscreen) Modifier.statusBarsPadding().navigationBarsPadding() else Modifier)
            .testTag("watch_screen")
    ) {
        // Video Player Viewport
        Box(
            modifier = if (isFullscreen) {
                Modifier.fillMaxSize()
            } else {
                Modifier
                    .fillMaxWidth()
                    .aspectRatio(16f / 9f)
            }
                .background(Color.Black)
                .clickable { controlsVisible = !controlsVisible }
        ) {
            if (!streamUrl.isNullOrBlank()) {
                AndroidView(
                    factory = { ctx ->
                        PlayerView(ctx).apply {
                            player = exoPlayer
                            useController = false
                            this.resizeMode = resizeMode
                            layoutParams = ViewGroup.LayoutParams(
                                ViewGroup.LayoutParams.MATCH_PARENT,
                                ViewGroup.LayoutParams.MATCH_PARENT
                            )
                        }
                    },
                    update = { view ->
                        view.player = exoPlayer
                        view.resizeMode = resizeMode
                    },
                    modifier = Modifier.fillMaxSize()
                )
            } else {
                // Atmospheric poster/backdrop while loading streams or when torrent/empty
                ReflixAsyncImage(
                    model = com.example.domain.util.MediaUtils.getBackdropModel(media),
                    contentDescription = media.title,
                    modifier = Modifier.fillMaxSize(),
                    contentScale = ContentScale.Crop
                )
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color.Black.copy(alpha = 0.65f)),
                    contentAlignment = Alignment.Center
                ) {
                    when {
                        watchState.loadingStreams -> {
                            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                CircularProgressIndicator(color = ReflixRed)
                                Spacer(Modifier.height(10.dp))
                                Text(
                                    stringResource(R.string.watch_loading_streams),
                                    color = Color.White,
                                    style = MaterialTheme.typography.bodySmall
                                )
                            }
                        }
                        selectedStream?.isTorrent == true -> {
                            val magnet = StremioRanker.buildMagnetUri(selectedStream, media.title)
                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                modifier = Modifier.padding(16.dp)
                            ) {
                                Text(
                                    "Fonte Torrent / Magnet selecionada",
                                    color = Color.White,
                                    style = MaterialTheme.typography.titleMedium
                                )
                                Spacer(Modifier.height(8.dp))
                                if (!magnet.isNullOrBlank()) {
                                    Button(
                                        onClick = {
                                            runCatching {
                                                context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(magnet)))
                                            }
                                        },
                                        colors = ButtonDefaults.buttonColors(containerColor = ReflixRed),
                                        shape = CircleShape,
                                        modifier = Modifier.testTag("open_magnet_button")
                                    ) {
                                        Icon(Icons.Filled.OpenInNew, null, modifier = Modifier.size(16.dp))
                                        Spacer(Modifier.width(6.dp))
                                        Text(stringResource(R.string.watch_open_magnet))
                                    }
                                }
                            }
                        }
                        !watchState.streamError.isNullOrBlank() -> {
                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                modifier = Modifier.padding(16.dp)
                            ) {
                                Text(
                                    watchState.streamError,
                                    color = Color(0xFFFCA5A5),
                                    style = MaterialTheme.typography.bodySmall
                                )
                                Spacer(Modifier.height(10.dp))
                                OutlinedButton(
                                    onClick = onRetryStreams,
                                    shape = CircleShape,
                                    colors = ButtonDefaults.outlinedButtonColors(contentColor = Color.White)
                                ) {
                                    Icon(Icons.Filled.Refresh, null, modifier = Modifier.size(16.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Text("Tentar novamente")
                                }
                            }
                        }
                    }
                }
            }

            if (isBuffering && !streamUrl.isNullOrBlank()) {
                CircularProgressIndicator(
                    color = ReflixRed,
                    modifier = Modifier.align(Alignment.Center)
                )
            }

            // Custom ExoPlayer Glass Overlay Controls
            androidx.compose.animation.AnimatedVisibility(
                visible = controlsVisible && !streamUrl.isNullOrBlank(),
                modifier = Modifier.fillMaxSize()
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.verticalGradient(
                                listOf(
                                    Color.Black.copy(alpha = 0.65f),
                                    Color.Transparent,
                                    Color.Black.copy(alpha = 0.78f)
                                )
                            )
                        )
                        .padding(12.dp)
                ) {
                    // Top Controls
                    Row(
                        modifier = Modifier.align(Alignment.TopCenter).fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            IconButton(onClick = { if (isFullscreen) isFullscreen = false else onBack() }) {
                                Icon(Icons.AutoMirrored.Filled.ArrowBack, stringResource(R.string.cd_back_button), tint = Color.White)
                            }
                            Column {
                                Text(media.title, color = Color.White, style = MaterialTheme.typography.titleSmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                if (media.type == MediaType.tv) {
                                    Text("T${watchState.season} · Ep ${watchState.episode}", fontFamily = JetBrainsMonoFamily, color = Color.White.copy(alpha = 0.75f), style = MaterialTheme.typography.labelSmall)
                                }
                            }
                        }

                        Row(verticalAlignment = Alignment.CenterVertically) {
                            IconButton(
                                onClick = { audioPanelOpen = !audioPanelOpen },
                                modifier = Modifier.testTag("player_controls_panel_button")
                            ) {
                                Icon(Icons.AutoMirrored.Filled.VolumeUp, "Áudio & Vídeo", tint = Color.White)
                            }
                            IconButton(
                                onClick = { isFullscreen = !isFullscreen },
                                modifier = Modifier.testTag("player_fullscreen_button")
                            ) {
                                Icon(
                                    if (isFullscreen) Icons.Filled.FullscreenExit else Icons.Filled.Fullscreen,
                                    stringResource(R.string.cd_fullscreen),
                                    tint = Color.White
                                )
                            }
                        }
                    }

                    // Center Transport Row
                    Row(
                        modifier = Modifier.align(Alignment.Center),
                        horizontalArrangement = Arrangement.spacedBy(24.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        IconButton(
                            onClick = { exoPlayer.seekTo((exoPlayer.currentPosition - 10_000L).coerceAtLeast(0L)) },
                            modifier = Modifier.size(48.dp)
                        ) {
                            Icon(Icons.Filled.Replay10, "-10s", tint = Color.White, modifier = Modifier.size(32.dp))
                        }
                        Surface(
                            onClick = {
                                if (exoPlayer.isPlaying) exoPlayer.pause() else exoPlayer.play()
                            },
                            shape = CircleShape,
                            color = ReflixRed,
                            modifier = Modifier.size(56.dp).testTag("player_play_pause_button")
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(
                                    if (isPlaying) Icons.Filled.Pause else Icons.Filled.PlayArrow,
                                    null,
                                    tint = Color.White,
                                    modifier = Modifier.size(30.dp)
                                )
                            }
                        }
                        IconButton(
                            onClick = { exoPlayer.seekTo(exoPlayer.currentPosition + 10_000L) },
                            modifier = Modifier.size(48.dp)
                        ) {
                            Icon(Icons.Filled.Forward10, "+10s", tint = Color.White, modifier = Modifier.size(32.dp))
                        }
                    }

                    // Bottom Scrubber
                    Column(modifier = Modifier.align(Alignment.BottomCenter).fillMaxWidth()) {
                        val safeDuration = durationMs.coerceAtLeast(1L).toFloat()
                        Slider(
                            value = (positionMs / safeDuration).coerceIn(0f, 1f),
                            onValueChange = { frac ->
                                exoPlayer.seekTo((frac * safeDuration).toLong())
                            },
                            colors = SliderDefaults.colors(thumbColor = ReflixRed, activeTrackColor = ReflixRed),
                            modifier = Modifier.fillMaxWidth().height(26.dp)
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(horizontal = 4.dp),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(formatClock(positionMs), fontFamily = JetBrainsMonoFamily, style = MaterialTheme.typography.labelSmall, color = Color.White)
                            Text(formatClock(durationMs), fontFamily = JetBrainsMonoFamily, style = MaterialTheme.typography.labelSmall, color = Color.White.copy(alpha = 0.7f))
                        }
                    }
                }
            }

            // Back button if no streamUrl
            if (streamUrl.isNullOrBlank()) {
                IconButton(
                    onClick = onBack,
                    modifier = Modifier
                        .align(Alignment.TopStart)
                        .padding(10.dp)
                        .clip(CircleShape)
                        .background(Color.Black.copy(alpha = 0.55f))
                ) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, stringResource(R.string.cd_back_button), tint = Color.White)
                }
            }

            // Next Episode Countdown Card
            if (showNextEpisodePrompt && nextEpisodeObj != null) {
                LiquidGlassSurface(
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier
                        .align(Alignment.BottomEnd)
                        .padding(16.dp)
                ) {
                    Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(
                            "${stringResource(R.string.watch_next_episode_label)} em ${remainingSec}s",
                            style = MaterialTheme.typography.labelMedium,
                            color = GoldAccent
                        )
                        Text(
                            "Ep ${nextEpisodeObj.episodeNumber}: ${nextEpisodeObj.name}",
                            style = MaterialTheme.typography.bodySmall,
                            color = Color.White,
                            maxLines = 1
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(
                                onClick = { onSelectEpisode(nextEpisodeObj.episodeNumber) },
                                colors = ButtonDefaults.buttonColors(containerColor = ReflixRed),
                                shape = CircleShape
                            ) {
                                Text("Assistir agora")
                            }
                            OutlinedButton(
                                onClick = { dismissedNextPrompt = true },
                                shape = CircleShape
                            ) {
                                Text("Cancelar", color = Color.White)
                            }
                        }
                    }
                }
            }
        }

        if (!isFullscreen) {
            LazyColumn(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .background(colors.background),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(18.dp)
            ) {
                // Quick Audio Boost, Brightness, Speed & Aspect Ratio Control Drawer
                if (audioPanelOpen) {
                    item(key = "player_enhancements") {
                        LiquidGlassSurface(shape = RoundedCornerShape(18.dp)) {
                            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                                // Volume Boost 100%-500%
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                        Icon(Icons.AutoMirrored.Filled.VolumeUp, null, tint = ReflixRed, modifier = Modifier.size(18.dp))
                                        Text("Áudio Boost", color = colors.textPrimary, style = MaterialTheme.typography.titleSmall)
                                    }
                                    Text("${(playerPrefs.volumeBoost * 100).toInt()}%", fontFamily = JetBrainsMonoFamily, color = GoldAccent)
                                }
                                Slider(
                                    value = playerPrefs.volumeBoost,
                                    onValueChange = { v -> onUpdatePlayerPrefs { it.copy(volumeBoost = v) } },
                                    valueRange = 1f..5f
                                )

                                // Brightness
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                        Icon(Icons.Filled.BrightnessHigh, null, tint = GoldAccent, modifier = Modifier.size(18.dp))
                                        Text("Brilho da tela", color = colors.textPrimary, style = MaterialTheme.typography.titleSmall)
                                    }
                                    Text("${(playerPrefs.brightness * 100).toInt()}%", fontFamily = JetBrainsMonoFamily, color = colors.textSecondary)
                                }
                                Slider(
                                    value = playerPrefs.brightness,
                                    onValueChange = { b -> onUpdatePlayerPrefs { it.copy(brightness = b) } },
                                    valueRange = 0.15f..1.0f
                                )

                                // Speed & Aspect Ratio
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                        Icon(Icons.Filled.Speed, null, tint = colors.textSecondary, modifier = Modifier.size(16.dp))
                                        Text("Velocidade", style = MaterialTheme.typography.labelMedium, color = colors.textPrimary)
                                    }
                                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                        listOf(0.5f, 1.0f, 1.25f, 1.5f, 2.0f).forEach { spd ->
                                            val sel = playerPrefs.playbackSpeed == spd
                                            Surface(
                                                onClick = { onUpdatePlayerPrefs { it.copy(playbackSpeed = spd) } },
                                                shape = CircleShape,
                                                color = if (sel) ReflixRed else colors.surfaceElevated
                                            ) {
                                                Text("${spd}x", style = MaterialTheme.typography.labelSmall, color = Color.White, modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp))
                                            }
                                        }
                                    }
                                }

                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                        Icon(Icons.Filled.AspectRatio, null, tint = colors.textSecondary, modifier = Modifier.size(16.dp))
                                        Text("Tela", style = MaterialTheme.typography.labelMedium, color = colors.textPrimary)
                                    }
                                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                        listOf(
                                            "contain" to t.screenModeContain,
                                            "cover" to t.screenModeCover,
                                            "fill" to t.screenModeFill,
                                            "zoom" to t.screenModeZoom
                                        ).forEach { (mode, lbl) ->
                                            val sel = playerPrefs.aspectRatioMode == mode
                                            Surface(
                                                onClick = { onUpdatePlayerPrefs { it.copy(aspectRatioMode = mode) } },
                                                shape = CircleShape,
                                                color = if (sel) ReflixRed else colors.surfaceElevated
                                            ) {
                                                Text(lbl, style = MaterialTheme.typography.labelSmall, color = Color.White, modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp))
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                // Title Header + VIP Download + Settings
                item(key = "watch_header") {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(media.title, style = MaterialTheme.typography.headlineMedium, color = colors.textPrimary)
                            Text(
                                text = "${media.releaseYear} · ${media.genres.take(3).joinToString(" · ")}",
                                style = MaterialTheme.typography.bodySmall,
                                color = colors.textSecondary
                            )
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            if (isVip) {
                                Surface(
                                    onClick = {
                                        when (val res = DownloadHelper.triggerVipDownload(context, media.title, selectedStream)) {
                                            is DownloadTriggerResult.Enqueued ->
                                                downloadBanner = "Download iniciado: ${res.fileName}"
                                            is DownloadTriggerResult.InfoMessage ->
                                                downloadBanner = res.message
                                        }
                                    },
                                    shape = CircleShape,
                                    color = EmeraldVip.copy(alpha = 0.16f),
                                    border = BorderStroke(1.dp, EmeraldVip.copy(alpha = 0.45f)),
                                    modifier = Modifier.testTag("vip_download_button")
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        Icon(Icons.Filled.Download, stringResource(R.string.cd_download_vip), tint = EmeraldVip, modifier = Modifier.size(16.dp))
                                        Text("VIP", style = MaterialTheme.typography.labelSmall, color = EmeraldVip, fontWeight = FontWeight.Bold)
                                    }
                                }
                            }
                            IconButton(onClick = onOpenSettings) {
                                Icon(Icons.Filled.Settings, t.manageAddons, tint = colors.textSecondary)
                            }
                        }
                    }
                }

                if (!downloadBanner.isNullOrBlank()) {
                    item(key = "download_banner") {
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = EmeraldVip.copy(alpha = 0.14f),
                            border = BorderStroke(1.dp, EmeraldVip.copy(alpha = 0.35f))
                        ) {
                            Text(
                                text = downloadBanner.orEmpty(),
                                style = MaterialTheme.typography.bodySmall,
                                color = EmeraldVip,
                                modifier = Modifier.padding(12.dp)
                            )
                        }
                    }
                }

                // Streams Picker Section
                item(key = "streams_section") {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                text = stringResource(R.string.watch_select_source),
                                style = MaterialTheme.typography.titleMedium,
                                color = colors.textPrimary,
                                fontWeight = FontWeight.Bold
                            )
                            IconButton(onClick = onRetryStreams, modifier = Modifier.size(36.dp)) {
                                Icon(Icons.Filled.Refresh, "Atualizar fontes", tint = colors.textSecondary, modifier = Modifier.size(18.dp))
                            }
                        }

                        if (watchState.loadingStreams) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                CircularProgressIndicator(modifier = Modifier.size(18.dp), color = ReflixRed, strokeWidth = 2.dp)
                                Text(stringResource(R.string.watch_loading_streams), style = MaterialTheme.typography.bodySmall, color = colors.textSecondary)
                            }
                        } else if (watchState.streams.isEmpty()) {
                            Text(
                                watchState.streamError ?: "Nenhuma fonte encontrada.",
                                style = MaterialTheme.typography.bodySmall,
                                color = Color(0xFFFCA5A5)
                            )
                        } else {
                            LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                items(watchState.streams, key = { "${it.addonId}_${it.url ?: it.infoHash}_${it.fileIdx}" }) { st ->
                                    val isSelected = selectedStream == st
                                    Surface(
                                        onClick = { onSelectStream(st) },
                                        shape = RoundedCornerShape(14.dp),
                                        color = if (isSelected) ReflixRed.copy(alpha = 0.18f) else colors.surfaceElevated,
                                        border = BorderStroke(1.dp, if (isSelected) ReflixRed else colors.glassBorder),
                                        modifier = Modifier.width(210.dp)
                                    ) {
                                        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                                Surface(shape = CircleShape, color = ReflixRed) {
                                                    Text(st.parsedQuality, style = MaterialTheme.typography.labelSmall, color = Color.White, modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp))
                                                }
                                                if (st.parsedAudio.isNotBlank()) {
                                                    Text(st.parsedAudio, style = MaterialTheme.typography.labelSmall, color = EmeraldVip, maxLines = 1)
                                                }
                                            }
                                            Text(st.name, style = MaterialTheme.typography.titleSmall, color = colors.textPrimary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                            Text(
                                                listOfNotNull(st.addonName.takeIf { it.isNotBlank() }, st.parsedSize.takeIf { it.isNotBlank() }, if (st.isTorrent && !st.isDirectPlayable) "Magnet/P2P" else "Direto")
                                                    .joinToString(" · "),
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

                // TV Seasons & Episodes
                if (media.type == MediaType.tv) {
                    val seasons = media.seasons.ifEmpty {
                        listOf(com.example.data.model.SeasonSummary(seasonNumber = 1, name = "${t.seasonLabel} 1", episodeCount = 10))
                    }
                    item(key = "seasons_row") {
                        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            Text(
                                text = stringResource(R.string.watch_episodes_title),
                                style = MaterialTheme.typography.titleMedium,
                                color = colors.textPrimary,
                                fontWeight = FontWeight.Bold
                            )
                            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                items(seasons, key = { it.seasonNumber }) { s ->
                                    val selected = watchState.season == s.seasonNumber
                                    Surface(
                                        onClick = { onSelectSeason(s.seasonNumber) },
                                        shape = CircleShape,
                                        color = if (selected) ReflixRed else colors.surfaceElevated,
                                        border = BorderStroke(1.dp, if (selected) ReflixRed else colors.glassBorder)
                                    ) {
                                        Text(
                                            text = s.name,
                                            style = MaterialTheme.typography.labelMedium,
                                            color = if (selected) Color.White else colors.textSecondary,
                                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }

                    if (watchState.loadingEpisodes) {
                        item {
                            CircularProgressIndicator(modifier = Modifier.size(22.dp), color = ReflixRed)
                        }
                    } else {
                        items(watchState.episodes, key = { it.episodeNumber }) { ep ->
                            val active = watchState.episode == ep.episodeNumber
                            Surface(
                                onClick = { onSelectEpisode(ep.episodeNumber) },
                                shape = RoundedCornerShape(14.dp),
                                color = if (active) ReflixRed.copy(alpha = 0.14f) else colors.surface,
                                border = BorderStroke(1.dp, if (active) ReflixRed else colors.glassBorder),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(
                                    modifier = Modifier.padding(10.dp),
                                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .width(116.dp)
                                            .aspectRatio(16f / 9f)
                                            .clip(RoundedCornerShape(10.dp))
                                            .background(colors.surfaceElevated)
                                    ) {
                                        if (ep.stillUrl.isNotBlank()) {
                                            ReflixAsyncImage(
                                                model = com.example.domain.util.MediaUtils.resolveAssetModel(ep.stillUrl),
                                                contentDescription = ep.name,
                                                modifier = Modifier.fillMaxSize(),
                                                contentScale = ContentScale.Crop
                                            )
                                        }
                                        Box(
                                            modifier = Modifier.fillMaxSize().background(Color.Black.copy(alpha = 0.25f)),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Icon(Icons.Filled.PlayArrow, null, tint = Color.White, modifier = Modifier.size(22.dp))
                                        }
                                    }
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            "${ep.episodeNumber}. ${ep.name}",
                                            style = MaterialTheme.typography.titleSmall,
                                            color = colors.textPrimary,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        ep.runtime?.let {
                                            Text("${it}min", fontFamily = JetBrainsMonoFamily, style = MaterialTheme.typography.labelSmall, color = colors.textMuted)
                                        }
                                        if (ep.overview.isNotBlank()) {
                                            Text(ep.overview, style = MaterialTheme.typography.bodySmall, color = colors.textSecondary, maxLines = 2, overflow = TextOverflow.Ellipsis)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                if (watchState.similarItems.isNotEmpty()) {
                    item(key = "watch_similar") {
                        MediaRowCarousel(
                            title = stringResource(R.string.watch_similar_title),
                            items = watchState.similarItems,
                            onItemClick = onSelectRelated
                        )
                    }
                }
            }
        }
    }
}

private fun formatClock(ms: Long): String {
    val totalSec = (ms / 1000L).coerceAtLeast(0L)
    val hrs = totalSec / 3600L
    val mins = (totalSec % 3600L) / 60L
    val secs = totalSec % 60L
    return if (hrs > 0) String.format("%d:%02d:%02d", hrs, mins, secs)
    else String.format("%02d:%02d", mins, secs)
}
