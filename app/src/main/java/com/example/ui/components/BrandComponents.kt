package com.example.ui.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.ImageLoader
import coil.compose.AsyncImage
import coil.decode.SvgDecoder
import com.example.R
import com.example.data.model.MediaAwardInfo
import com.example.data.model.MediaItem
import com.example.domain.util.MediaUtils
import com.example.ui.theme.GoldAccent
import com.example.ui.theme.JetBrainsMonoFamily
import com.example.ui.theme.LocalReflixColors
import com.example.ui.theme.OrbitronFamily
import com.example.ui.theme.ReflixRed
import java.util.Calendar

@Composable
fun rememberReflixSvgImageLoader(): ImageLoader {
    val context = LocalContext.current
    return remember(context) {
        ImageLoader.Builder(context)
            .components {
                add(SvgDecoder.Factory())
            }
            .crossfade(true)
            .build()
    }
}

@Composable
fun ReflixAsyncImage(
    model: Any?,
    contentDescription: String?,
    modifier: Modifier = Modifier,
    contentScale: ContentScale = ContentScale.Crop,
    useSvgLoader: Boolean = false
) {
    if (useSvgLoader) {
        val svgLoader = rememberReflixSvgImageLoader()
        AsyncImage(
            model = model,
            imageLoader = svgLoader,
            contentDescription = contentDescription,
            modifier = modifier,
            contentScale = contentScale
        )
    } else {
        AsyncImage(
            model = model,
            contentDescription = contentDescription,
            modifier = modifier,
            contentScale = contentScale
        )
    }
}

@Composable
fun ReflixBrandLogo(
    modifier: Modifier = Modifier,
    showWordmark: Boolean = true,
    iconSize: Dp = 36.dp
) {
    val colors = LocalReflixColors.current
    val isDecember = remember {
        Calendar.getInstance().get(Calendar.MONTH) == Calendar.DECEMBER
    }

    Row(
        modifier = modifier,
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Box(modifier = Modifier.size(iconSize)) {
            ReflixAsyncImage(
                model = MediaUtils.resolveAssetModel("/assets/aistudio/logo_7469b5bc.png"),
                contentDescription = stringResource(R.string.cd_brand_logo),
                modifier = Modifier
                    .fillMaxSize()
                    .clip(RoundedCornerShape(10.dp)),
                contentScale = ContentScale.Crop
            )
            if (isDecember) {
                ReflixAsyncImage(
                    model = MediaUtils.resolveAssetModel("/assets/santa-hat.png"),
                    contentDescription = null,
                    modifier = Modifier
                        .size(iconSize * 0.65f)
                        .align(Alignment.TopEnd)
                        .offset(x = 5.dp, y = (-6).dp),
                    contentScale = ContentScale.Fit
                )
            }
        }
        if (showWordmark) {
            Text(
                text = "REFLIX",
                fontFamily = OrbitronFamily,
                fontWeight = FontWeight.Bold,
                fontSize = (iconSize.value * 0.62f).sp,
                letterSpacing = 2.4.sp,
                color = colors.textPrimary
            )
        }
    }
}

@Composable
fun LiquidGlassSurface(
    modifier: Modifier = Modifier,
    shape: Shape = RoundedCornerShape(20.dp),
    backgroundColor: Color? = null,
    borderColor: Color? = null,
    content: @Composable BoxScope.() -> Unit
) {
    val colors = LocalReflixColors.current
    Surface(
        modifier = modifier,
        shape = shape,
        color = backgroundColor ?: colors.glassSurface,
        border = BorderStroke(1.dp, borderColor ?: colors.glassBorder),
        shadowElevation = if (colors.isDark) 12.dp else 4.dp
    ) {
        Box(
            modifier = Modifier.background(
                Brush.verticalGradient(
                    listOf(
                        colors.glassHighlight,
                        Color.Transparent
                    )
                )
            ),
            content = content
        )
    }
}

@Composable
fun GlassPillButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    isPrimary: Boolean = false,
    accentColor: Color = ReflixRed,
    leadingIcon: (@Composable () -> Unit)? = null
) {
    val colors = LocalReflixColors.current
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed) 0.96f else 1f,
        animationSpec = spring(stiffness = 500f),
        label = "pillScale"
    )

    val container = if (isPrimary) accentColor else colors.glassSurface
    val contentColor = if (isPrimary) Color.White else colors.textPrimary
    val border = if (isPrimary) accentColor.copy(alpha = 0.7f) else colors.glassBorder

    Surface(
        onClick = onClick,
        interactionSource = interaction,
        shape = CircleShape,
        color = container,
        contentColor = contentColor,
        border = BorderStroke(1.dp, border),
        modifier = modifier
            .scale(scale)
            .minimumInteractiveComponentSize()
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 20.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            if (leadingIcon != null) {
                leadingIcon()
            }
            Text(
                text = text,
                style = MaterialTheme.typography.labelLarge,
                fontWeight = FontWeight.Bold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
fun AwardLaurelBadge(
    award: MediaAwardInfo,
    modifier: Modifier = Modifier
) {
    val colors = LocalReflixColors.current
    val tint = GoldAccent
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(14.dp))
            .background(tint.copy(alpha = 0.14f))
            .border(1.dp, tint.copy(alpha = 0.35f), RoundedCornerShape(14.dp))
            .padding(horizontal = 12.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Canvas(modifier = Modifier.size(26.dp)) {
            val stroke = Stroke(width = 2.dp.toPx(), cap = StrokeCap.Round)
            val leftWreath = Path().apply {
                moveTo(size.width * 0.42f, size.height * 0.85f)
                quadraticTo(size.width * 0.10f, size.height * 0.52f, size.width * 0.36f, size.height * 0.15f)
            }
            val rightWreath = Path().apply {
                moveTo(size.width * 0.58f, size.height * 0.85f)
                quadraticTo(size.width * 0.90f, size.height * 0.52f, size.width * 0.64f, size.height * 0.15f)
            }
            drawPath(leftWreath, tint, style = stroke)
            drawPath(rightWreath, tint, style = stroke)
            drawCircle(tint, radius = 2.5.dp.toPx(), center = Offset(size.width * 0.5f, size.height * 0.5f))
        }
        Column {
            Text(
                text = "${award.wins}x ${award.ceremony}",
                style = MaterialTheme.typography.labelMedium,
                color = tint,
                fontWeight = FontWeight.Bold
            )
            Text(
                text = award.label,
                style = MaterialTheme.typography.bodySmall,
                color = colors.textPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
fun PosterCard(
    item: MediaItem,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    width: Dp = 136.dp,
    progressFraction: Float? = null,
    subtitleOverride: String? = null
) {
    val colors = LocalReflixColors.current
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed) 0.95f else 1f,
        animationSpec = spring(stiffness = 450f),
        label = "posterScale"
    )
    val imageModel = remember(item.posterUrl, item.backdropUrl) {
        MediaUtils.getPosterModel(item)
    }

    Column(
        modifier = modifier
            .width(width)
            .scale(scale)
            .clip(RoundedCornerShape(16.dp))
            .clickable(interactionSource = interaction, indication = null, onClick = onClick)
            .testTag("poster_card_${item.type.asApiString()}_${item.id}")
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(0.67f)
                .clip(RoundedCornerShape(16.dp))
                .background(
                    Brush.linearGradient(
                        listOf(
                            Color(item.palette?.fromHex ?: 0xFF141824),
                            Color(item.palette?.toHex ?: 0xFF283044)
                        )
                    )
                )
                .border(1.dp, colors.glassBorder, RoundedCornerShape(16.dp))
        ) {
            if (imageModel != null) {
                ReflixAsyncImage(
                    model = imageModel,
                    contentDescription = item.title,
                    modifier = Modifier.fillMaxSize(),
                    contentScale = ContentScale.Crop
                )
            } else {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(12.dp),
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Icon(
                        imageVector = Icons.Filled.PlayArrow,
                        contentDescription = null,
                        tint = Color.White.copy(alpha = 0.7f),
                        modifier = Modifier.size(32.dp)
                    )
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = item.title,
                        style = MaterialTheme.typography.labelMedium,
                        color = Color.White,
                        maxLines = 3,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            // Bottom gradient scrim for crisp badges
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(64.dp)
                    .align(Alignment.BottomCenter)
                    .background(
                        Brush.verticalGradient(
                            listOf(Color.Transparent, Color.Black.copy(alpha = 0.78f))
                        )
                    )
            )

            // Rating pill top-right
            if (item.rating > 0.0) {
                Row(
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(8.dp)
                        .clip(CircleShape)
                        .background(Color.Black.copy(alpha = 0.65f))
                        .padding(horizontal = 7.dp, vertical = 3.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(3.dp)
                ) {
                    Icon(
                        imageVector = Icons.Filled.Star,
                        contentDescription = null,
                        tint = GoldAccent,
                        modifier = Modifier.size(11.dp)
                    )
                    Text(
                        text = MediaUtils.getRatingText(item),
                        fontFamily = JetBrainsMonoFamily,
                        fontSize = 10.sp,
                        color = Color.White,
                        fontWeight = FontWeight.Medium
                    )
                }
            }

            if (progressFraction != null && progressFraction > 0f) {
                LinearProgressIndicator(
                    progress = { progressFraction.coerceIn(0f, 1f) },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(3.5.dp)
                        .align(Alignment.BottomCenter),
                    color = ReflixRed,
                    trackColor = Color.White.copy(alpha = 0.25f)
                )
            }
        }

        Spacer(Modifier.height(6.dp))
        Text(
            text = item.title,
            style = MaterialTheme.typography.titleSmall,
            color = colors.textPrimary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
        Text(
            text = subtitleOverride ?: "${item.releaseYear} · ${if (item.type.asApiString() == "tv") "Série" else "Filme"}",
            style = MaterialTheme.typography.bodySmall,
            color = colors.textSecondary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
fun MediaRowCarousel(
    title: String,
    items: List<MediaItem>,
    onItemClick: (MediaItem) -> Unit,
    modifier: Modifier = Modifier,
    subtitle: String? = null
) {
    if (items.isEmpty()) return
    val colors = LocalReflixColors.current

    Column(modifier = modifier.fillMaxWidth()) {
        Column(modifier = Modifier.padding(horizontal = 16.dp)) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleLarge,
                color = colors.textPrimary,
                fontWeight = FontWeight.Bold
            )
            if (!subtitle.isNullOrBlank()) {
                Spacer(Modifier.height(2.dp))
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textSecondary
                )
            }
        }
        Spacer(Modifier.height(12.dp))
        LazyRow(
            contentPadding = PaddingValues(horizontal = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            items(
                items = items,
                key = { "${it.type.asApiString()}:${it.id}" }
            ) { media ->
                PosterCard(
                    item = media,
                    onClick = { onItemClick(media) }
                )
            }
        }
    }
}
