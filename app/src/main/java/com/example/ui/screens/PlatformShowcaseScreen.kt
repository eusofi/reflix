package com.example.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.data.model.MediaItem
import com.example.data.model.UiState
import com.example.data.remote.PlatformShowcaseData
import com.example.domain.util.MediaUtils
import com.example.ui.components.LiquidGlassSurface
import com.example.ui.components.MediaRowCarousel
import com.example.ui.components.PosterCard
import com.example.ui.components.ReflixAsyncImage
import com.example.ui.theme.ReflixRed

@Composable
fun PlatformShowcaseScreen(
    showcaseState: UiState<PlatformShowcaseData>,
    onBack: () -> Unit,
    onItemClick: (MediaItem) -> Unit
) {
    BackHandler(onBack = onBack)

    when (showcaseState) {
        is UiState.Loading -> {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color(0xFF07080C)),
                contentAlignment = Alignment.Center
            ) {
                CircularProgressIndicator(color = ReflixRed)
            }
        }

        is UiState.Error -> {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color(0xFF07080C))
                    .padding(24.dp),
                contentAlignment = Alignment.Center
            ) {
                Text(showcaseState.message, color = Color.White, textAlign = TextAlign.Center)
            }
        }

        is UiState.Success -> {
            val data = showcaseState.data
            val platform = data.platform
            val pageBg = Color(platform.pageBgColorHex)
            val accent = Color(platform.accentColorHex)
            val collagePool = (data.originals + data.highlights).take(6)

            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(pageBg)
                    .testTag("platform_showcase_${platform.id.rawId}")
            ) {
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(bottom = 36.dp),
                    verticalArrangement = Arrangement.spacedBy(24.dp)
                ) {
                    item(key = "platform_hero") {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(320.dp)
                        ) {
                            // Subtle angled poster collage backdrop
                            Row(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .alpha(0.24f)
                                    .rotate(-8f),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                collagePool.forEach { poster ->
                                    ReflixAsyncImage(
                                        model = MediaUtils.getPosterModel(poster),
                                        contentDescription = null,
                                        modifier = Modifier
                                            .weight(1f)
                                            .fillMaxSize(),
                                        contentScale = ContentScale.Crop
                                    )
                                }
                            }

                            Box(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .background(
                                        Brush.verticalGradient(
                                            listOf(
                                                pageBg.copy(alpha = 0.55f),
                                                accent.copy(alpha = 0.22f),
                                                pageBg
                                            )
                                        )
                                    )
                            )

                            Column(
                                modifier = Modifier
                                    .align(Alignment.BottomCenter)
                                    .fillMaxWidth()
                                    .padding(horizontal = 24.dp, vertical = 22.dp),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                ReflixAsyncImage(
                                    model = MediaUtils.resolveAssetModel(platform.officialLogoUrl),
                                    contentDescription = platform.name,
                                    modifier = Modifier
                                        .width(210.dp)
                                        .height(64.dp),
                                    contentScale = ContentScale.Fit,
                                    useSvgLoader = true
                                )
                                Spacer(Modifier.height(12.dp))
                                Text(
                                    text = platform.tagline,
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = Color.White.copy(alpha = 0.85f),
                                    textAlign = TextAlign.Center
                                )
                            }
                        }
                    }

                    if (data.originals.isNotEmpty()) {
                        item(key = "originals") {
                            MediaRowCarousel(
                                title = platform.originalsHeading,
                                items = data.originals,
                                onItemClick = onItemClick
                            )
                        }
                    }

                    if (data.highlights.isNotEmpty()) {
                        item(key = "highlights") {
                            MediaRowCarousel(
                                title = platform.highlightsHeading,
                                items = data.highlights,
                                onItemClick = onItemClick
                            )
                        }
                    }

                    if (data.explore.isNotEmpty()) {
                        item(key = "explore_title") {
                            Text(
                                text = platform.exploreHeading,
                                style = MaterialTheme.typography.titleLarge,
                                color = Color.White,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.padding(horizontal = 16.dp)
                            )
                        }
                        val chunked = data.explore.chunked(3)
                        items(chunked.size) { rowIdx ->
                            val rowItems = chunked[rowIdx]
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 16.dp),
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                rowItems.forEach { m ->
                                    Box(modifier = Modifier.weight(1f)) {
                                        PosterCard(item = m, onClick = { onItemClick(m) }, width = 160.dp)
                                    }
                                }
                                repeat(3 - rowItems.size) {
                                    Spacer(modifier = Modifier.weight(1f))
                                }
                            }
                        }
                    }
                }

                // Floating Back Pill
                LiquidGlassSurface(
                    shape = CircleShape,
                    modifier = Modifier
                        .align(Alignment.TopStart)
                        .statusBarsPadding()
                        .padding(16.dp)
                ) {
                    IconButton(
                        onClick = onBack,
                        modifier = Modifier.testTag("platform_back_button")
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = stringResource(R.string.cd_back_button),
                            tint = Color.White
                        )
                    }
                }
            }
        }
    }
}
