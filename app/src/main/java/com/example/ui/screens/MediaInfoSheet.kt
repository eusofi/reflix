package com.example.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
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
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.data.model.MediaItem
import com.example.data.model.MediaType
import com.example.data.remote.MediaDetailsResult
import com.example.data.seed.TranslationsData
import com.example.domain.util.MediaUtils
import com.example.ui.components.AwardLaurelBadge
import com.example.ui.components.GlassPillButton
import com.example.ui.components.LiquidGlassSurface
import com.example.ui.components.MediaRowCarousel
import com.example.ui.components.ReflixAsyncImage
import com.example.ui.theme.EmeraldVip
import com.example.ui.theme.GoldAccent
import com.example.ui.theme.JetBrainsMonoFamily
import com.example.ui.theme.LocalReflixColors
import com.example.ui.theme.ReflixRed

@Composable
fun MediaInfoSheet(
    details: MediaDetailsResult?,
    isLoading: Boolean,
    language: String,
    isInWatchlist: (MediaItem) -> Boolean,
    onDismiss: () -> Unit,
    onWatchNow: (MediaItem) -> Unit,
    onToggleWatchlist: (MediaItem) -> Unit,
    onSelectRelated: (MediaItem) -> Unit
) {
    BackHandler(onBack = onDismiss)

    val colors = LocalReflixColors.current
    val t = remember(language) { TranslationsData.getTranslations(language) }
    val item = details?.item

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(colors.background)
            .navigationBarsPadding()
            .testTag("media_info_sheet")
    ) {
        if (item == null) {
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = ReflixRed)
            }
        } else {
            val inList = isInWatchlist(item)
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(bottom = 36.dp),
                verticalArrangement = Arrangement.spacedBy(20.dp)
            ) {
                item(key = "hero_banner") {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(340.dp)
                    ) {
                        ReflixAsyncImage(
                            model = MediaUtils.getBackdropModel(item),
                            contentDescription = item.title,
                            modifier = Modifier.fillMaxSize(),
                            contentScale = ContentScale.Crop
                        )
                        Box(
                            modifier = Modifier
                                .fillMaxSize()
                                .background(
                                    Brush.verticalGradient(
                                        0.0f to Color.Black.copy(alpha = 0.4f),
                                        0.55f to colors.background.copy(alpha = 0.55f),
                                        1.0f to colors.background
                                    )
                                )
                        )

                        Column(
                            modifier = Modifier
                                .align(Alignment.BottomStart)
                                .fillMaxWidth()
                                .padding(horizontal = 20.dp, vertical = 14.dp)
                        ) {
                            if (!item.logoUrl.isNullOrBlank()) {
                                ReflixAsyncImage(
                                    model = item.logoUrl,
                                    contentDescription = item.title,
                                    modifier = Modifier
                                        .height(66.dp)
                                        .width(230.dp),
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
                        }
                    }
                }

                item(key = "meta_actions") {
                    Column(
                        modifier = Modifier.padding(horizontal = 20.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            if (item.rating > 0) {
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                    Icon(Icons.Filled.Star, null, tint = GoldAccent, modifier = Modifier.size(16.dp))
                                    Text(MediaUtils.getRatingText(item), fontFamily = JetBrainsMonoFamily, color = GoldAccent, fontWeight = FontWeight.Bold)
                                }
                            }
                            Text("${item.releaseYear}", fontFamily = JetBrainsMonoFamily, color = colors.textSecondary)
                            item.runtime?.let { Text(it, fontFamily = JetBrainsMonoFamily, color = colors.textSecondary) }
                            if (item.type == MediaType.tv && (item.numberOfSeasons ?: 0) > 0) {
                                Text("${item.numberOfSeasons} ${t.seasonsLabel}", color = colors.textSecondary, style = MaterialTheme.typography.bodySmall)
                            }
                            item.maturityRating?.let { mat ->
                                Surface(
                                    shape = RoundedCornerShape(6.dp),
                                    color = colors.glassSurface,
                                    border = BorderStroke(1.dp, colors.glassBorder)
                                ) {
                                    Text(mat, style = MaterialTheme.typography.labelSmall, color = colors.textPrimary, modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp))
                                }
                            }
                        }

                        item.awardInfo?.let { AwardLaurelBadge(award = it) }

                        if (!item.tagline.isNullOrBlank()) {
                            Text(
                                text = "“${item.tagline}”",
                                style = MaterialTheme.typography.bodyMedium,
                                fontStyle = FontStyle.Italic,
                                color = colors.textSecondary
                            )
                        }

                        Row(
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            GlassPillButton(
                                text = t.watchNowButton,
                                isPrimary = true,
                                onClick = { onWatchNow(item) },
                                leadingIcon = { Icon(Icons.Filled.PlayArrow, null, modifier = Modifier.size(20.dp)) },
                                modifier = Modifier.weight(1f).testTag("media_info_watch_button")
                            )
                            GlassPillButton(
                                text = if (inList) t.inMyListButton else t.addToListButton,
                                isPrimary = false,
                                onClick = { onToggleWatchlist(item) },
                                leadingIcon = {
                                    Icon(
                                        if (inList) Icons.Filled.Check else Icons.Filled.Add,
                                        null,
                                        tint = if (inList) EmeraldVip else colors.textPrimary,
                                        modifier = Modifier.size(18.dp)
                                    )
                                },
                                modifier = Modifier.weight(1f).testTag("media_info_watchlist_button")
                            )
                        }

                        if (item.overview.isNotBlank()) {
                            Text(
                                text = item.overview,
                                style = MaterialTheme.typography.bodyLarge,
                                color = colors.textPrimary
                            )
                        }

                        if (item.genres.isNotEmpty()) {
                            Text(
                                text = item.genres.joinToString(" · "),
                                style = MaterialTheme.typography.bodySmall,
                                color = colors.textSecondary
                            )
                        }

                        if (!item.directorOrCreator.isNullOrBlank()) {
                            val label = if (item.type == MediaType.tv) t.creationLabel else t.directionLabel
                            Text(
                                text = "$label: ${item.directorOrCreator}",
                                style = MaterialTheme.typography.bodyMedium,
                                color = colors.textSecondary
                            )
                        }

                        if (item.studios.isNotEmpty()) {
                            Text(
                                text = item.studios.joinToString(" · "),
                                style = MaterialTheme.typography.bodySmall,
                                color = colors.textMuted
                            )
                        }
                    }
                }

                if (isLoading && item.cast.isEmpty()) {
                    item(key = "loading_details") {
                        Box(Modifier.fillMaxWidth().padding(16.dp), contentAlignment = Alignment.Center) {
                            CircularProgressIndicator(modifier = Modifier.size(24.dp), color = ReflixRed)
                        }
                    }
                }

                if (item.cast.isNotEmpty()) {
                    item(key = "cast_row") {
                        Column {
                            Text(
                                text = t.mainCastLabel,
                                style = MaterialTheme.typography.titleLarge,
                                color = colors.textPrimary,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.padding(horizontal = 20.dp)
                            )
                            Spacer(Modifier.height(12.dp))
                            LazyRow(
                                contentPadding = PaddingValues(horizontal = 20.dp),
                                horizontalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                items(item.cast, key = { it.id }) { member ->
                                    Column(
                                        horizontalAlignment = Alignment.CenterHorizontally,
                                        modifier = Modifier.width(86.dp)
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .size(74.dp)
                                                .clip(CircleShape)
                                                .background(colors.surfaceElevated)
                                                .border(1.dp, colors.glassBorder, CircleShape),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            if (member.profileUrl.isNotBlank()) {
                                                ReflixAsyncImage(
                                                    model = member.profileUrl,
                                                    contentDescription = member.name,
                                                    modifier = Modifier.fillMaxSize(),
                                                    contentScale = ContentScale.Crop
                                                )
                                            } else {
                                                Icon(Icons.Filled.Person, null, tint = colors.textMuted)
                                            }
                                        }
                                        Spacer(Modifier.height(6.dp))
                                        Text(
                                            text = member.name,
                                            style = MaterialTheme.typography.labelMedium,
                                            color = colors.textPrimary,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        if (member.character.isNotBlank()) {
                                            Text(
                                                text = member.character,
                                                style = MaterialTheme.typography.bodySmall,
                                                color = colors.textMuted,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                if (details.youMightAlsoLike.isNotEmpty()) {
                    item(key = "similar_recs") {
                        MediaRowCarousel(
                            title = stringResource(R.string.watch_similar_title),
                            items = details.youMightAlsoLike,
                            onItemClick = onSelectRelated
                        )
                    }
                }
            }
        }

        // Top close button
        LiquidGlassSurface(
            shape = CircleShape,
            modifier = Modifier
                .align(Alignment.TopEnd)
                .statusBarsPadding()
                .padding(16.dp)
        ) {
            IconButton(
                onClick = onDismiss,
                modifier = Modifier.testTag("media_info_close_button")
            ) {
                Icon(Icons.Filled.Close, contentDescription = t.closeSearch, tint = Color.White)
            }
        }
    }
}
