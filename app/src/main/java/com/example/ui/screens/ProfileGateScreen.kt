package com.example.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AdminPanelSettings
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.ChildCare
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.WorkspacePremium
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.example.R
import com.example.data.firebase.AccessControl
import com.example.data.model.ProfileDataUsageTier
import com.example.data.model.UiState
import com.example.data.model.UserProfile
import com.example.data.remote.CharacterAvatarGroupResult
import com.example.data.seed.ProfileAvatarsData
import com.example.data.seed.TranslationsData
import com.example.domain.util.MediaUtils
import com.example.ui.components.LiquidGlassSurface
import com.example.ui.components.ReflixAsyncImage
import com.example.ui.components.ReflixBrandLogo
import com.example.ui.theme.DarkBg
import com.example.ui.theme.EmeraldVip
import com.example.ui.theme.GoldAccent
import com.example.ui.theme.ReflixRed
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun ProfileAvatarVisual(
    avatarId: String,
    avatarUrl: String?,
    isKids: Boolean,
    size: Dp = 104.dp,
    modifier: Modifier = Modifier
) {
    val avatarOption = remember(avatarId) { ProfileAvatarsData.getAvatarOption(avatarId) }
    val model = remember(avatarUrl, avatarOption) {
        if (AccessControl.isValidCharacterAvatarUrl(avatarUrl)) avatarUrl
        else MediaUtils.resolveAssetModel(avatarOption.imageSrc)
    }

    Box(
        modifier = modifier
            .size(size)
            .clip(RoundedCornerShape(24.dp))
            .background(Color(avatarOption.accentColorHex).copy(alpha = 0.25f))
            .border(1.5.dp, Color.White.copy(alpha = 0.22f), RoundedCornerShape(24.dp))
    ) {
        ReflixAsyncImage(
            model = model,
            contentDescription = avatarOption.label,
            modifier = Modifier.fillMaxSize(),
            contentScale = ContentScale.Crop
        )
        if (isKids) {
            Surface(
                shape = RoundedCornerShape(topStart = 10.dp),
                color = EmeraldVip,
                modifier = Modifier.align(Alignment.BottomEnd)
            ) {
                Text(
                    text = stringResource(R.string.profiles_kids_badge),
                    style = MaterialTheme.typography.labelSmall,
                    fontWeight = FontWeight.ExtraBold,
                    color = Color.White,
                    modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp)
                )
            }
        }
    }
}

@Composable
fun ProfileGateScreen(
    profilesState: UiState<List<UserProfile>>,
    userEmail: String,
    isOwner: Boolean,
    isVip: Boolean,
    vipPlanLabel: String?,
    avatarSearchGroups: List<CharacterAvatarGroupResult>,
    searchingAvatars: Boolean,
    onSearchAvatars: (String) -> Unit,
    onSelectProfile: (UserProfile) -> Unit,
    onSaveProfile: suspend (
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
    ) -> Result<Unit>,
    onDeleteProfile: suspend (String) -> Result<Unit>,
    onOpenOwnerSettings: () -> Unit,
    onSignOut: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var isManaging by remember { mutableStateOf(false) }
    var editingTarget by remember { mutableStateOf<UserProfile?>(null) }
    var editorOpen by remember { mutableStateOf(false) }
    var pinPromptProfile by remember { mutableStateOf<UserProfile?>(null) }

    val backdrops = remember {
        listOf(
            "/src/assets/images/hero_sci_fi_desert_1796248204353.jpg",
            "/src/assets/images/poster_orbital_odyssey_1796248203524.jpg",
            "/src/assets/images/poster_northern_realm_1796248205735.jpg",
            "/src/assets/images/poster_noir_metropolis_1796248205363.jpg"
        )
    }
    var bgIdx by remember { mutableIntStateOf(0) }
    LaunchedEffect(Unit) {
        while (true) {
            delay(6500)
            bgIdx = (bgIdx + 1) % backdrops.size
        }
    }

    BackHandler(enabled = isManaging || editorOpen || pinPromptProfile != null) {
        when {
            pinPromptProfile != null -> pinPromptProfile = null
            editorOpen -> editorOpen = false
            isManaging -> isManaging = false
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(DarkBg)
            .safeDrawingPadding()
            .testTag("profile_gate_screen")
    ) {
        ReflixAsyncImage(
            model = MediaUtils.resolveAssetModel(backdrops[bgIdx]),
            contentDescription = null,
            modifier = Modifier
                .fillMaxSize()
                .alpha(0.28f),
            contentScale = ContentScale.Crop
        )

        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        listOf(
                            Color(0xD907080C),
                            Color(0xBA07080C),
                            Color(0xF507080C)
                        )
                    )
                )
        )

        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 20.dp, vertical = 16.dp)
        ) {
            // Top bar
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                ReflixBrandLogo(iconSize = 32.dp)

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    if (isVip) {
                        Surface(
                            shape = CircleShape,
                            color = EmeraldVip.copy(alpha = 0.16f),
                            border = BorderStroke(1.dp, EmeraldVip.copy(alpha = 0.45f))
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Icon(Icons.Filled.WorkspacePremium, null, tint = EmeraldVip, modifier = Modifier.size(14.dp))
                                Text(vipPlanLabel ?: "VIP", style = MaterialTheme.typography.labelSmall, color = EmeraldVip)
                            }
                        }
                    }

                    if (isOwner) {
                        Surface(
                            onClick = onOpenOwnerSettings,
                            shape = CircleShape,
                            color = GoldAccent.copy(alpha = 0.16f),
                            border = BorderStroke(1.dp, GoldAccent.copy(alpha = 0.4f)),
                            modifier = Modifier.testTag("profile_gate_owner_button")
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Icon(Icons.Filled.AdminPanelSettings, null, tint = GoldAccent, modifier = Modifier.size(14.dp))
                                Text(stringResource(R.string.profiles_owner_badge), style = MaterialTheme.typography.labelSmall, color = GoldAccent)
                            }
                        }
                    }

                    IconButton(
                        onClick = onSignOut,
                        modifier = Modifier.testTag("profile_gate_sign_out")
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.Logout,
                            contentDescription = stringResource(R.string.login_sign_out),
                            tint = Color.White.copy(alpha = 0.8f)
                        )
                    }
                }
            }

            Column(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.Center,
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text(
                    text = if (isManaging) stringResource(R.string.profiles_manage_button) else stringResource(R.string.profiles_who_is_watching),
                    style = MaterialTheme.typography.displayMedium,
                    color = Color.White,
                    textAlign = TextAlign.Center
                )
                Spacer(Modifier.height(6.dp))
                Text(
                    text = userEmail,
                    style = MaterialTheme.typography.bodySmall,
                    color = Color.White.copy(alpha = 0.6f)
                )
                Spacer(Modifier.height(28.dp))

                when (profilesState) {
                    is UiState.Loading -> {
                        CircularProgressIndicator(color = ReflixRed)
                    }
                    is UiState.Error -> {
                        Text(
                            text = profilesState.message,
                            color = Color(0xFFFCA5A5),
                            textAlign = TextAlign.Center
                        )
                    }
                    is UiState.Success -> {
                        val profiles = profilesState.data
                        BoxWithConstraints(modifier = Modifier.widthIn(max = 760.dp).fillMaxWidth()) {
                            val columns = if (maxWidth > 560.dp) 4 else 2
                            val rows = profiles.chunked(columns)
                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(20.dp),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                rows.forEach { rowItems ->
                                    Row(
                                        horizontalArrangement = Arrangement.spacedBy(20.dp, Alignment.CenterHorizontally),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        rowItems.forEach { prof ->
                                            Column(
                                                horizontalAlignment = Alignment.CenterHorizontally,
                                                modifier = Modifier
                                                    .width(124.dp)
                                                    .clip(RoundedCornerShape(18.dp))
                                                    .clickable {
                                                        if (isManaging) {
                                                            editingTarget = prof
                                                            editorOpen = true
                                                        } else if (prof.isLocked && !prof.pinHash.isNullOrBlank()) {
                                                            pinPromptProfile = prof
                                                        } else {
                                                            onSelectProfile(prof)
                                                        }
                                                    }
                                                    .padding(6.dp)
                                                    .testTag("profile_card_${prof.id}")
                                            ) {
                                                Box {
                                                    ProfileAvatarVisual(
                                                        avatarId = prof.avatarId,
                                                        avatarUrl = prof.avatarUrl,
                                                        isKids = prof.isKids,
                                                        size = 104.dp
                                                    )
                                                    if (isManaging) {
                                                        Box(
                                                            modifier = Modifier
                                                                .matchParentSize()
                                                                .clip(RoundedCornerShape(24.dp))
                                                                .background(Color.Black.copy(alpha = 0.55f)),
                                                            contentAlignment = Alignment.Center
                                                        ) {
                                                            Icon(
                                                                imageVector = Icons.Filled.Edit,
                                                                contentDescription = null,
                                                                tint = Color.White,
                                                                modifier = Modifier.size(30.dp)
                                                            )
                                                        }
                                                    } else if (prof.isLocked) {
                                                        Surface(
                                                            shape = CircleShape,
                                                            color = Color.Black.copy(alpha = 0.72f),
                                                            modifier = Modifier
                                                                .align(Alignment.TopEnd)
                                                                .padding(6.dp)
                                                                .size(26.dp)
                                                        ) {
                                                            Box(contentAlignment = Alignment.Center) {
                                                                Icon(
                                                                    imageVector = Icons.Filled.Lock,
                                                                    contentDescription = stringResource(R.string.cd_lock_badge),
                                                                    tint = Color.White,
                                                                    modifier = Modifier.size(14.dp)
                                                                )
                                                            }
                                                        }
                                                    }
                                                }
                                                Spacer(Modifier.height(10.dp))
                                                Text(
                                                    text = prof.name,
                                                    style = MaterialTheme.typography.titleMedium,
                                                    color = Color.White,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis,
                                                    textAlign = TextAlign.Center
                                                )
                                            }
                                        }
                                    }
                                }

                                if (profiles.size < AccessControl.MAX_PROFILES_PER_ACCOUNT) {
                                    Surface(
                                        onClick = {
                                            editingTarget = null
                                            editorOpen = true
                                        },
                                        shape = RoundedCornerShape(20.dp),
                                        color = Color.White.copy(alpha = 0.08f),
                                        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.18f)),
                                        modifier = Modifier.testTag("add_profile_button")
                                    ) {
                                        Row(
                                            modifier = Modifier.padding(horizontal = 20.dp, vertical = 14.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                                        ) {
                                            Icon(Icons.Filled.Add, contentDescription = null, tint = Color.White)
                                            Text(
                                                text = stringResource(R.string.profiles_add_profile),
                                                style = MaterialTheme.typography.labelLarge,
                                                color = Color.White
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                Spacer(Modifier.height(28.dp))

                OutlinedButton(
                    onClick = { isManaging = !isManaging },
                    shape = CircleShape,
                    border = BorderStroke(1.dp, Color.White.copy(alpha = 0.35f)),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = Color.White),
                    modifier = Modifier
                        .height(48.dp)
                        .testTag("manage_profiles_button")
                ) {
                    Text(
                        text = if (isManaging) stringResource(R.string.profiles_done_button) else stringResource(R.string.profiles_manage_button),
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }
        }
    }

    // Animated PIN verification dialog
    pinPromptProfile?.let { target ->
        ProfilePinPromptDialog(
            profile = target,
            onDismiss = { pinPromptProfile = null },
            onUnlocked = {
                pinPromptProfile = null
                onSelectProfile(target)
            }
        )
    }

    // Create/Edit profile modal
    if (editorOpen) {
        ProfileEditorDialog(
            existing = editingTarget,
            avatarSearchGroups = avatarSearchGroups,
            searchingAvatars = searchingAvatars,
            onSearchAvatars = onSearchAvatars,
            onDismiss = { editorOpen = false },
            onSave = { name, avatarId, avatarUrl, isKids, isLocked, newPin, dispLang, subLang, autoNext, autoPrev, autoSkip, dataTier ->
                scope.launch {
                    val res = onSaveProfile(
                        editingTarget?.id, name, avatarId, avatarUrl, isKids, isLocked,
                        newPin, editingTarget?.pinHash, dispLang, subLang,
                        autoNext, autoPrev, autoSkip, dataTier
                    )
                    if (res.isSuccess) editorOpen = false
                }
            },
            onDelete = editingTarget?.takeIf { it.id != AccessControl.DEFAULT_PROFILE_ID }?.let { prof ->
                {
                    scope.launch {
                        val res = onDeleteProfile(prof.id)
                        if (res.isSuccess) editorOpen = false
                    }
                }
            }
        )
    }
}

@Composable
private fun ProfilePinPromptDialog(
    profile: UserProfile,
    onDismiss: () -> Unit,
    onUnlocked: () -> Unit
) {
    var pinValue by remember { mutableStateOf("") }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var verified by remember { mutableStateOf(false) }
    val sweepAnim = remember { Animatable(0f) }
    val shakeOffset = remember { Animatable(0f) }
    val wrongPinLabel = stringResource(R.string.profiles_wrong_pin)

    LaunchedEffect(pinValue) {
        if (pinValue.length == 4) {
            sweepAnim.snapTo(0f)
            sweepAnim.animateTo(1f, tween(340))
            if (AccessControl.verifyProfilePin(pinValue, profile.pinHash)) {
                verified = true
                delay(220)
                onUnlocked()
            } else {
                errorMsg = wrongPinLabel
                for (dx in listOf(-14f, 14f, -10f, 10f, 0f)) {
                    shakeOffset.animateTo(dx, tween(55))
                }
                pinValue = ""
                sweepAnim.snapTo(0f)
            }
        }
    }

    Dialog(onDismissRequest = onDismiss) {
        LiquidGlassSurface(
            shape = RoundedCornerShape(24.dp),
            backgroundColor = Color(0xEE121622),
            borderColor = Color.White.copy(alpha = 0.2f),
            modifier = Modifier
                .fillMaxWidth()
                .offset(x = shakeOffset.value.dp)
                .testTag("profile_pin_dialog")
        ) {
            Column(
                modifier = Modifier.padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Box(contentAlignment = Alignment.Center) {
                    ProfileAvatarVisual(
                        avatarId = profile.avatarId,
                        avatarUrl = profile.avatarUrl,
                        isKids = profile.isKids,
                        size = 86.dp
                    )
                    if (sweepAnim.value > 0f) {
                        Canvas(modifier = Modifier.size(96.dp)) {
                            drawArc(
                                color = if (verified) EmeraldVip else ReflixRed,
                                startAngle = -90f,
                                sweepAngle = 360f * sweepAnim.value,
                                useCenter = false,
                                style = Stroke(width = 4.dp.toPx(), cap = StrokeCap.Round)
                            )
                        }
                    }
                }
                Spacer(Modifier.height(14.dp))
                Text(profile.name, style = MaterialTheme.typography.titleLarge, color = Color.White)
                Text(
                    stringResource(R.string.profiles_enter_pin),
                    style = MaterialTheme.typography.bodySmall,
                    color = Color.White.copy(alpha = 0.7f)
                )
                Spacer(Modifier.height(16.dp))

                OutlinedTextField(
                    value = pinValue,
                    onValueChange = { raw ->
                        errorMsg = null
                        pinValue = raw.filter { it.isDigit() }.take(4)
                    },
                    singleLine = true,
                    visualTransformation = PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                    label = { Text("PIN (4 dígitos)") },
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("profile_pin_input")
                )

                if (!errorMsg.isNullOrBlank()) {
                    Spacer(Modifier.height(8.dp))
                    Text(errorMsg.orEmpty(), color = Color(0xFFFCA5A5), style = MaterialTheme.typography.bodySmall)
                }

                Spacer(Modifier.height(18.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.End
                ) {
                    TextButton(onClick = onDismiss) {
                        Text(stringResource(R.string.profiles_cancel_cta), color = Color.White.copy(alpha = 0.8f))
                    }
                }
            }
        }
    }
}

@Composable
private fun ProfileEditorDialog(
    existing: UserProfile?,
    avatarSearchGroups: List<CharacterAvatarGroupResult>,
    searchingAvatars: Boolean,
    onSearchAvatars: (String) -> Unit,
    onDismiss: () -> Unit,
    onSave: (
        name: String,
        avatarId: String,
        avatarUrl: String?,
        isKids: Boolean,
        isLocked: Boolean,
        newPin: String?,
        displayLanguage: String,
        subtitleLanguage: String,
        autoplayNextEpisode: Boolean,
        autoplayPreviews: Boolean,
        autoSkipIntro: Boolean,
        dataUsage: ProfileDataUsageTier
    ) -> Unit,
    onDelete: (() -> Unit)?
) {
    var name by remember(existing) { mutableStateOf(existing?.name ?: "") }
    var avatarId by remember(existing) { mutableStateOf(existing?.avatarId ?: ProfileAvatarsData.DEFAULT_AVATAR_ID) }
    var avatarUrl by remember(existing) { mutableStateOf(existing?.avatarUrl) }
    var isKids by remember(existing) { mutableStateOf(existing?.isKids ?: false) }
    var isLocked by remember(existing) { mutableStateOf(existing?.isLocked ?: false) }
    var newPin by remember { mutableStateOf("") }
    var displayLang by remember(existing) { mutableStateOf(existing?.displayLanguage ?: "pt-BR") }
    var subLang by remember(existing) { mutableStateOf(existing?.subtitleLanguage ?: "pt-BR") }
    var autoplayNext by remember(existing) { mutableStateOf(existing?.autoplayNextEpisode ?: true) }
    var autoplayPreviews by remember(existing) { mutableStateOf(existing?.autoplayPreviews ?: true) }
    var autoSkipIntro by remember(existing) { mutableStateOf(existing?.autoSkipIntro ?: false) }
    var dataTier by remember(existing) { mutableStateOf(existing?.dataUsageTier ?: ProfileDataUsageTier.high) }

    var showAvatarGallery by remember { mutableStateOf(false) }
    var avatarSearchQuery by remember { mutableStateOf("") }
    var langMenuOpen by remember { mutableStateOf(false) }
    var confirmDelete by remember { mutableStateOf(false) }
    var validationError by remember { mutableStateOf<String?>(null) }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            modifier = Modifier
                .fillMaxSize()
                .safeDrawingPadding(),
            color = Color(0xFF0B0E17)
        ) {
            Column(modifier = Modifier.fillMaxSize()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    IconButton(onClick = {
                        if (showAvatarGallery) showAvatarGallery = false else onDismiss()
                    }) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = stringResource(R.string.cd_back_button), tint = Color.White)
                    }
                    Text(
                        text = if (showAvatarGallery) "Escolher Avatar"
                        else if (existing == null) "Novo Perfil"
                        else "Editar Perfil",
                        style = MaterialTheme.typography.titleLarge,
                        color = Color.White
                    )
                    if (!showAvatarGallery) {
                        Button(
                            onClick = {
                                val cleanName = name.trim()
                                if (cleanName.isEmpty()) {
                                    validationError = "Informe o nome do perfil."
                                    return@Button
                                }
                                if (isLocked && newPin.isNotEmpty() && newPin.length != 4) {
                                    validationError = "O PIN precisa ter 4 dígitos."
                                    return@Button
                                }
                                if (isLocked && existing?.pinHash.isNullOrBlank() && newPin.length != 4) {
                                    validationError = "Digite um PIN de 4 dígitos para ativar o bloqueio."
                                    return@Button
                                }
                                onSave(
                                    cleanName, avatarId, avatarUrl, isKids, isLocked,
                                    newPin.takeIf { it.length == 4 },
                                    displayLang, subLang, autoplayNext, autoplayPreviews, autoSkipIntro, dataTier
                                )
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = ReflixRed),
                            shape = CircleShape,
                            modifier = Modifier.testTag("save_profile_button")
                        ) {
                            Icon(Icons.Filled.Check, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Salvar")
                        }
                    } else {
                        Spacer(Modifier.width(48.dp))
                    }
                }

                HorizontalDivider(color = Color.White.copy(alpha = 0.08f))

                if (showAvatarGallery) {
                    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
                        OutlinedTextField(
                            value = avatarSearchQuery,
                            onValueChange = {
                                avatarSearchQuery = it
                                onSearchAvatars(it)
                            },
                            leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) },
                            trailingIcon = {
                                if (avatarSearchQuery.isNotEmpty()) {
                                    IconButton(onClick = {
                                        avatarSearchQuery = ""
                                        onSearchAvatars("")
                                    }) {
                                        Icon(Icons.Filled.Close, contentDescription = null)
                                    }
                                }
                            },
                            placeholder = { Text("Buscar personagem (ex: Batman, Naruto, Breaking Bad)...") },
                            singleLine = true,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("avatar_character_search")
                        )
                        Spacer(Modifier.height(14.dp))

                        LazyColumn(
                            verticalArrangement = Arrangement.spacedBy(18.dp),
                            contentPadding = PaddingValues(bottom = 24.dp)
                        ) {
                            if (searchingAvatars) {
                                item {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                                    ) {
                                        CircularProgressIndicator(modifier = Modifier.size(18.dp), color = ReflixRed)
                                        Text("Buscando avatares oficiais...", color = Color.White.copy(alpha = 0.7f))
                                    }
                                }
                            }

                            items(avatarSearchGroups, key = { it.id }) { group ->
                                Column {
                                    Text(group.title, style = MaterialTheme.typography.titleMedium, color = GoldAccent)
                                    Spacer(Modifier.height(8.dp))
                                    LazyRow(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                                        items(group.avatars, key = { it.id }) { charItem ->
                                            Column(
                                                horizontalAlignment = Alignment.CenterHorizontally,
                                                modifier = Modifier
                                                    .width(88.dp)
                                                    .clickable {
                                                        avatarUrl = charItem.imageUrl
                                                        showAvatarGallery = false
                                                    }
                                            ) {
                                                ReflixAsyncImage(
                                                    model = charItem.imageUrl,
                                                    contentDescription = charItem.name,
                                                    modifier = Modifier
                                                        .size(80.dp)
                                                        .clip(RoundedCornerShape(18.dp))
                                                        .border(1.dp, Color.White.copy(alpha = 0.25f), RoundedCornerShape(18.dp)),
                                                    contentScale = ContentScale.Crop
                                                )
                                                Spacer(Modifier.height(4.dp))
                                                Text(charItem.name, style = MaterialTheme.typography.bodySmall, color = Color.White, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                            }
                                        }
                                    }
                                }
                            }

                            item {
                                Text("Clássicos REFLIX", style = MaterialTheme.typography.titleMedium, color = Color.White)
                                Spacer(Modifier.height(8.dp))
                                LazyRow(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                                    items(ProfileAvatarsData.CLASSIC_AVATARS, key = { it.id }) { opt ->
                                        Column(
                                            horizontalAlignment = Alignment.CenterHorizontally,
                                            modifier = Modifier
                                                .width(88.dp)
                                                .clickable {
                                                    avatarId = opt.id
                                                    avatarUrl = null
                                                    showAvatarGallery = false
                                                }
                                        ) {
                                            ReflixAsyncImage(
                                                model = MediaUtils.resolveAssetModel(opt.imageSrc),
                                                contentDescription = opt.label,
                                                modifier = Modifier
                                                    .size(80.dp)
                                                    .clip(RoundedCornerShape(18.dp)),
                                                contentScale = ContentScale.Crop
                                            )
                                            Spacer(Modifier.height(4.dp))
                                            Text(opt.label, style = MaterialTheme.typography.bodySmall, color = Color.White, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                        }
                                    }
                                }
                            }

                            items(ProfileAvatarsData.FRANCHISE_AVATAR_GROUPS, key = { it.id }) { fg ->
                                Column {
                                    Text(fg.title, style = MaterialTheme.typography.titleMedium, color = Color.White)
                                    Spacer(Modifier.height(8.dp))
                                    LazyRow(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                                        items(fg.avatars, key = { it.id }) { opt ->
                                            Column(
                                                horizontalAlignment = Alignment.CenterHorizontally,
                                                modifier = Modifier
                                                    .width(88.dp)
                                                    .clickable {
                                                        avatarId = opt.id
                                                        avatarUrl = null
                                                        showAvatarGallery = false
                                                    }
                                            ) {
                                                ReflixAsyncImage(
                                                    model = MediaUtils.resolveAssetModel(opt.imageSrc),
                                                    contentDescription = opt.label,
                                                    modifier = Modifier
                                                        .size(80.dp)
                                                        .clip(RoundedCornerShape(18.dp)),
                                                    contentScale = ContentScale.Crop
                                                )
                                                Spacer(Modifier.height(4.dp))
                                                Text(opt.label, style = MaterialTheme.typography.bodySmall, color = Color.White, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                } else {
                    Column(
                        modifier = Modifier
                            .fillMaxSize()
                            .verticalScroll(rememberScrollState())
                            .padding(20.dp),
                        verticalArrangement = Arrangement.spacedBy(18.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(16.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .clickable { showAvatarGallery = true }
                                    .testTag("change_avatar_button")
                            ) {
                                ProfileAvatarVisual(
                                    avatarId = avatarId,
                                    avatarUrl = avatarUrl,
                                    isKids = isKids,
                                    size = 92.dp
                                )
                                Surface(
                                    shape = CircleShape,
                                    color = ReflixRed,
                                    modifier = Modifier
                                        .align(Alignment.BottomEnd)
                                        .size(30.dp)
                                ) {
                                    Box(contentAlignment = Alignment.Center) {
                                        Icon(Icons.Filled.Edit, contentDescription = null, tint = Color.White, modifier = Modifier.size(16.dp))
                                    }
                                }
                            }

                            OutlinedTextField(
                                value = name,
                                onValueChange = {
                                    validationError = null
                                    name = it.take(32)
                                },
                                label = { Text("Nome do perfil") },
                                singleLine = true,
                                modifier = Modifier
                                    .weight(1f)
                                    .testTag("profile_name_input")
                            )
                        }

                        if (!validationError.isNullOrBlank()) {
                            Text(validationError.orEmpty(), color = Color(0xFFFCA5A5), style = MaterialTheme.typography.bodySmall)
                        }

                        // Kids mode & Profile Lock
                        LiquidGlassSurface(shape = RoundedCornerShape(18.dp), backgroundColor = Color(0xFF141824)) {
                            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                                        Icon(Icons.Filled.ChildCare, null, tint = EmeraldVip)
                                        Column {
                                            Text("Perfil Infantil (Kids)", color = Color.White, style = MaterialTheme.typography.titleMedium)
                                            Text("Restringe catálogo para títulos livres e animações.", color = Color.White.copy(alpha = 0.6f), style = MaterialTheme.typography.bodySmall)
                                        }
                                    }
                                    Switch(checked = isKids, onCheckedChange = { isKids = it })
                                }

                                HorizontalDivider(color = Color.White.copy(alpha = 0.08f))

                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                                        Icon(Icons.Filled.Lock, null, tint = GoldAccent)
                                        Column {
                                            Text("Bloqueio por PIN", color = Color.White, style = MaterialTheme.typography.titleMedium)
                                            Text("Exige código de 4 dígitos para entrar neste perfil.", color = Color.White.copy(alpha = 0.6f), style = MaterialTheme.typography.bodySmall)
                                        }
                                    }
                                    Switch(checked = isLocked, onCheckedChange = { isLocked = it })
                                }

                                AnimatedVisibility(visible = isLocked) {
                                    OutlinedTextField(
                                        value = newPin,
                                        onValueChange = { raw -> newPin = raw.filter { it.isDigit() }.take(4) },
                                        label = {
                                            Text(if (existing?.pinHash.isNullOrBlank()) "Definir PIN (4 dígitos)" else "Alterar PIN (opcional, 4 dígitos)")
                                        },
                                        singleLine = true,
                                        visualTransformation = PasswordVisualTransformation(),
                                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                                        modifier = Modifier.fillMaxWidth()
                                    )
                                }
                            }
                        }

                        // Language & Playback preferences
                        LiquidGlassSurface(shape = RoundedCornerShape(18.dp), backgroundColor = Color(0xFF141824)) {
                            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                                Box {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clickable { langMenuOpen = true }
                                            .padding(vertical = 4.dp),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Text("Idioma do perfil", color = Color.White, style = MaterialTheme.typography.titleMedium)
                                        Text(
                                            TranslationsData.SUPPORTED_LANGUAGES.firstOrNull { it.code == displayLang }?.shortLabel ?: displayLang,
                                            color = ReflixRed,
                                            fontWeight = FontWeight.Bold
                                        )
                                    }
                                    DropdownMenu(expanded = langMenuOpen, onDismissRequest = { langMenuOpen = false }) {
                                        TranslationsData.SUPPORTED_LANGUAGES.forEach { l ->
                                            DropdownMenuItem(
                                                text = { Text(l.label) },
                                                onClick = {
                                                    displayLang = l.code
                                                    subLang = l.code
                                                    langMenuOpen = false
                                                }
                                            )
                                        }
                                    }
                                }

                                HorizontalDivider(color = Color.White.copy(alpha = 0.08f))

                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                    Text("Reprodução automática próximo ep.", color = Color.White, style = MaterialTheme.typography.bodyLarge)
                                    Switch(checked = autoplayNext, onCheckedChange = { autoplayNext = it })
                                }
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                    Text("Reprodução automática de trailers", color = Color.White, style = MaterialTheme.typography.bodyLarge)
                                    Switch(checked = autoplayPreviews, onCheckedChange = { autoplayPreviews = it })
                                }
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                    Text("Pular abertura automaticamente", color = Color.White, style = MaterialTheme.typography.bodyLarge)
                                    Switch(checked = autoSkipIntro, onCheckedChange = { autoSkipIntro = it })
                                }

                                HorizontalDivider(color = Color.White.copy(alpha = 0.08f))
                                Text("Uso de dados", color = Color.White, style = MaterialTheme.typography.titleMedium)
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    ProfileDataUsageTier.entries.forEach { tier ->
                                        val selected = dataTier == tier
                                        Surface(
                                            onClick = { dataTier = tier },
                                            shape = CircleShape,
                                            color = if (selected) ReflixRed else Color.White.copy(alpha = 0.08f)
                                        ) {
                                            Text(
                                                text = when (tier) {
                                                    ProfileDataUsageTier.low -> "Baixo"
                                                    ProfileDataUsageTier.medium -> "Médio"
                                                    ProfileDataUsageTier.high -> "Alto (4K)"
                                                },
                                                color = Color.White,
                                                style = MaterialTheme.typography.labelMedium,
                                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp)
                                            )
                                        }
                                    }
                                }
                            }
                        }

                        if (onDelete != null) {
                            OutlinedButton(
                                onClick = { confirmDelete = true },
                                border = BorderStroke(1.dp, Color(0xFFF87171)),
                                colors = ButtonDefaults.outlinedButtonColors(contentColor = Color(0xFFF87171)),
                                shape = CircleShape,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(50.dp)
                                    .testTag("delete_profile_button")
                            ) {
                                Icon(Icons.Filled.Delete, null, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(8.dp))
                                Text("Excluir Perfil")
                            }
                        }
                    }
                }
            }
        }
    }

    if (confirmDelete && onDelete != null) {
        AlertDialog(
            onDismissRequest = { confirmDelete = false },
            title = { Text("Excluir perfil?") },
            text = { Text("Esta ação remove o perfil permanentemente desta conta.") },
            confirmButton = {
                TextButton(onClick = {
                    confirmDelete = false
                    onDelete()
                }) { Text("Excluir", color = ReflixRed) }
            },
            dismissButton = {
                TextButton(onClick = { confirmDelete = false }) { Text("Cancelar") }
            }
        )
    }
}
