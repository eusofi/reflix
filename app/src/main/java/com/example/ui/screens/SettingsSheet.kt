package com.example.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AdminPanelSettings
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.DarkMode
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Extension
import androidx.compose.material.icons.filled.Language
import androidx.compose.material.icons.filled.LightMode
import androidx.compose.material.icons.filled.RestartAlt
import androidx.compose.material.icons.filled.WorkspacePremium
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
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.example.R
import com.example.data.firebase.AccessControl
import com.example.data.model.AllowedUserRecord
import com.example.data.model.PlayerPreferences
import com.example.data.model.StremioAddon
import com.example.data.model.TasteProfile
import com.example.data.model.UiState
import com.example.data.model.VipUserRecord
import com.example.data.seed.TranslationsData
import com.example.domain.util.TasteProfileManager
import com.example.ui.components.LiquidGlassSurface
import com.example.ui.theme.EmeraldVip
import com.example.ui.theme.GoldAccent
import com.example.ui.theme.JetBrainsMonoFamily
import com.example.ui.theme.LocalReflixColors
import com.example.ui.theme.ReflixRed
import kotlinx.coroutines.launch

@Composable
fun SettingsSheet(
    isOwner: Boolean,
    userEmail: String,
    isDarkTheme: Boolean,
    language: String,
    playerPrefs: PlayerPreferences,
    addons: List<StremioAddon>,
    tasteProfile: TasteProfile,
    allowedUsersState: UiState<List<AllowedUserRecord>>,
    vipUsersState: UiState<List<VipUserRecord>>,
    initialTabIndex: Int = 0,
    onDismiss: () -> Unit,
    onToggleTheme: (Boolean) -> Unit,
    onSelectLanguage: (String) -> Unit,
    onUpdatePlayerPrefs: ((PlayerPreferences) -> PlayerPreferences) -> Unit,
    onResetPlayerPrefs: () -> Unit,
    onInstallAddon: suspend (String) -> Result<StremioAddon>,
    onRemoveAddon: (String) -> Unit,
    onRestoreDefaultAddon: () -> Unit,
    onResetTasteProfile: () -> Unit,
    onUpsertAllowedUser: suspend (email: String, displayName: String?, role: String, active: Boolean) -> Result<Unit>,
    onDeleteAllowedUser: suspend (String) -> Result<Unit>,
    onUpsertVipUser: suspend (email: String, displayName: String?, planLabel: String?, active: Boolean) -> Result<Unit>,
    onDeleteVipUser: suspend (String) -> Result<Unit>,
    onSignOut: () -> Unit
) {
    val colors = LocalReflixColors.current
    val t = remember(language) { TranslationsData.getTranslations(language) }
    val scope = rememberCoroutineScope()
    var activeTab by remember(initialTabIndex, isOwner) {
        mutableIntStateOf(if (isOwner) initialTabIndex else 0)
    }

    var addonUrlInput by remember { mutableStateOf("") }
    var installingAddon by remember { mutableStateOf(false) }
    var addonMessage by remember { mutableStateOf<String?>(null) }
    var langMenuOpen by remember { mutableStateOf(false) }

    // Owner member inputs
    var memberEmail by remember { mutableStateOf("") }
    var memberName by remember { mutableStateOf("") }
    var memberAdminRole by remember { mutableStateOf(false) }
    var ownerActionFeedback by remember { mutableStateOf<String?>(null) }

    // Owner VIP inputs
    var vipEmail by remember { mutableStateOf("") }
    var vipName by remember { mutableStateOf("") }
    var vipPlan by remember { mutableStateOf("VIP Downloads") }

    BackHandler(onBack = onDismiss)

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            modifier = Modifier
                .fillMaxSize()
                .safeDrawingPadding()
                .testTag("settings_sheet"),
            color = colors.background
        ) {
            Column(modifier = Modifier.fillMaxSize()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 20.dp, vertical = 14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(t.settingsTitle, style = MaterialTheme.typography.headlineMedium, color = colors.textPrimary)
                        Text(
                            text = if (activeTab == 0) t.settingsSubtitleAddons else t.settingsSubtitleAccess,
                            style = MaterialTheme.typography.bodySmall,
                            color = colors.textSecondary
                        )
                    }
                    IconButton(onClick = onDismiss, modifier = Modifier.testTag("settings_close_button")) {
                        Icon(Icons.Filled.Close, t.closeSearch, tint = colors.textPrimary)
                    }
                }

                if (isOwner) {
                    TabRow(
                        selectedTabIndex = activeTab,
                        containerColor = colors.surface,
                        contentColor = ReflixRed
                    ) {
                        Tab(
                            selected = activeTab == 0,
                            onClick = { activeTab = 0 },
                            text = { Text(t.settingsTabGeneral) }
                        )
                        Tab(
                            selected = activeTab == 1,
                            onClick = { activeTab = 1 },
                            text = { Text(t.settingsTabAccess) }
                        )
                    }
                }

                if (activeTab == 0) {
                    LazyColumn(
                        modifier = Modifier.weight(1f),
                        contentPadding = PaddingValues(16.dp),
                        verticalArrangement = Arrangement.spacedBy(16.dp)
                    ) {
                        // Theme & Language
                        item {
                            LiquidGlassSurface(shape = RoundedCornerShape(18.dp)) {
                                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                                            Icon(if (isDarkTheme) Icons.Filled.DarkMode else Icons.Filled.LightMode, null, tint = GoldAccent)
                                            Column {
                                                Text(t.settingsThemeLabel, color = colors.textPrimary, style = MaterialTheme.typography.titleMedium)
                                                Text(if (isDarkTheme) t.settingsThemeDark else t.settingsThemeLight, color = colors.textSecondary, style = MaterialTheme.typography.bodySmall)
                                            }
                                        }
                                        Switch(checked = isDarkTheme, onCheckedChange = onToggleTheme)
                                    }

                                    HorizontalDivider(color = colors.glassBorder)

                                    Box {
                                        Row(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .clickable { langMenuOpen = true }
                                                .padding(vertical = 4.dp),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                                                Icon(Icons.Filled.Language, null, tint = ReflixRed)
                                                Column {
                                                    Text(t.settingsLanguageTitle, color = colors.textPrimary, style = MaterialTheme.typography.titleMedium)
                                                    Text(t.settingsLanguageDesc, color = colors.textSecondary, style = MaterialTheme.typography.bodySmall)
                                                }
                                            }
                                            Text(
                                                TranslationsData.SUPPORTED_LANGUAGES.firstOrNull { it.code == language }?.shortLabel ?: language,
                                                color = ReflixRed,
                                                fontWeight = FontWeight.Bold
                                            )
                                        }
                                        DropdownMenu(expanded = langMenuOpen, onDismissRequest = { langMenuOpen = false }) {
                                            TranslationsData.SUPPORTED_LANGUAGES.forEach { l ->
                                                DropdownMenuItem(
                                                    text = { Text("${l.country} · ${l.label}") },
                                                    onClick = {
                                                        langMenuOpen = false
                                                        onSelectLanguage(l.code)
                                                    }
                                                )
                                            }
                                        }
                                    }
                                }
                            }
                        }

                        // Permanent Player Defaults
                        item {
                            LiquidGlassSurface(shape = RoundedCornerShape(18.dp)) {
                                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                                    Text(t.settingsPlayerDefaultsTitle, style = MaterialTheme.typography.titleMedium, color = colors.textPrimary)
                                    Text(t.settingsPlayerDefaultsDesc, style = MaterialTheme.typography.bodySmall, color = colors.textSecondary)

                                    Text(t.settingsScreenModeLabel, style = MaterialTheme.typography.labelMedium, color = colors.textPrimary)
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
                                                Text(lbl, style = MaterialTheme.typography.labelSmall, color = if (sel) Color.White else colors.textSecondary, modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp))
                                            }
                                        }
                                    }

                                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                        Text(t.settingsBrightnessLabel, style = MaterialTheme.typography.labelMedium, color = colors.textPrimary)
                                        Text("${(playerPrefs.brightness * 100).toInt()}%", fontFamily = JetBrainsMonoFamily, color = colors.textSecondary)
                                    }
                                    Slider(
                                        value = playerPrefs.brightness,
                                        onValueChange = { b -> onUpdatePlayerPrefs { it.copy(brightness = b) } },
                                        valueRange = 0.15f..1.0f
                                    )

                                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                        Text(t.settingsAudioBoostLabel, style = MaterialTheme.typography.labelMedium, color = colors.textPrimary)
                                        Text("${(playerPrefs.volumeBoost * 100).toInt()}%", fontFamily = JetBrainsMonoFamily, color = GoldAccent)
                                    }
                                    Slider(
                                        value = playerPrefs.volumeBoost,
                                        onValueChange = { v -> onUpdatePlayerPrefs { it.copy(volumeBoost = v) } },
                                        valueRange = 1f..5f
                                    )

                                    Text(
                                        text = t.settingsResetPlayerDefaults,
                                        color = ReflixRed,
                                        style = MaterialTheme.typography.labelMedium,
                                        modifier = Modifier.clickable(onClick = onResetPlayerPrefs)
                                    )
                                }
                            }
                        }

                        // Stremio Addons Manager
                        item {
                            LiquidGlassSurface(shape = RoundedCornerShape(18.dp)) {
                                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                                    Text(t.settingsInstallAddonTitle, style = MaterialTheme.typography.titleMedium, color = colors.textPrimary)
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                        OutlinedTextField(
                                            value = addonUrlInput,
                                            onValueChange = { addonUrlInput = it },
                                            placeholder = { Text("https://.../manifest.json") },
                                            singleLine = true,
                                            modifier = Modifier.weight(1f).testTag("install_addon_input")
                                        )
                                        Button(
                                            onClick = {
                                                scope.launch {
                                                    installingAddon = true
                                                    val res = onInstallAddon(addonUrlInput)
                                                    installingAddon = false
                                                    addonMessage = res.fold(
                                                        onSuccess = {
                                                            addonUrlInput = ""
                                                            "Addon ${it.name} instalado!"
                                                        },
                                                        onFailure = { it.message ?: "Falha ao instalar addon." }
                                                    )
                                                }
                                            },
                                            enabled = !installingAddon && addonUrlInput.isNotBlank(),
                                            colors = ButtonDefaults.buttonColors(containerColor = ReflixRed),
                                            modifier = Modifier.height(52.dp).testTag("install_addon_button")
                                        ) {
                                            if (installingAddon) CircularProgressIndicator(modifier = Modifier.size(16.dp), color = Color.White, strokeWidth = 2.dp)
                                            else Icon(Icons.Filled.Add, contentDescription = "Instalar")
                                        }
                                    }

                                    if (!addonMessage.isNullOrBlank()) {
                                        Text(addonMessage.orEmpty(), style = MaterialTheme.typography.bodySmall, color = GoldAccent)
                                    }

                                    HorizontalDivider(color = colors.glassBorder)
                                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                        Text(t.settingsInstalledAddonsTitle, style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                                        Text("Restaurar padrão", style = MaterialTheme.typography.labelSmall, color = ReflixRed, modifier = Modifier.clickable(onClick = onRestoreDefaultAddon))
                                    }

                                    if (addons.isEmpty()) {
                                        Text(t.settingsNoAddonsTitle, style = MaterialTheme.typography.bodySmall, color = colors.textSecondary)
                                    } else {
                                        addons.forEach { addon ->
                                            Row(
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .padding(vertical = 4.dp),
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Row(modifier = Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                                                    Icon(Icons.Filled.Extension, null, tint = ReflixRed, modifier = Modifier.size(20.dp))
                                                    Column {
                                                        Text("${addon.name} v${addon.version}", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                                                        Text(addon.manifestUrl, style = MaterialTheme.typography.bodySmall, color = colors.textMuted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                                    }
                                                }
                                                IconButton(onClick = { onRemoveAddon(addon.id) }) {
                                                    Icon(Icons.Filled.Delete, contentDescription = "Remover addon", tint = colors.textSecondary)
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }

                        // Taste Profile + Account
                        item {
                            LiquidGlassSurface(shape = RoundedCornerShape(18.dp)) {
                                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                    val favGenre = TasteProfileManager.getTopFavoriteGenre(tasteProfile)
                                    Text(
                                        text = if (favGenre != null) "${t.tasteProfileDetected} $favGenre" else t.tasteProfileEmpty,
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = colors.textPrimary
                                    )
                                    OutlinedButton(
                                        onClick = onResetTasteProfile,
                                        shape = CircleShape
                                    ) {
                                        Icon(Icons.Filled.RestartAlt, null, modifier = Modifier.size(16.dp))
                                        Spacer(Modifier.width(6.dp))
                                        Text(t.tasteResetLabel)
                                    }

                                    HorizontalDivider(color = colors.glassBorder)
                                    Text(userEmail, fontFamily = JetBrainsMonoFamily, style = MaterialTheme.typography.bodySmall, color = colors.textSecondary)
                                    OutlinedButton(
                                        onClick = onSignOut,
                                        shape = CircleShape,
                                        border = BorderStroke(1.dp, Color(0xFFF87171)),
                                        colors = ButtonDefaults.outlinedButtonColors(contentColor = Color(0xFFF87171)),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Icon(Icons.AutoMirrored.Filled.Logout, null, modifier = Modifier.size(16.dp))
                                        Spacer(Modifier.width(8.dp))
                                        Text(stringResource(R.string.login_sign_out))
                                    }
                                }
                            }
                        }
                    }
                } else {
                    // Owner Admin Tab (allowed_users + vip_users)
                    LazyColumn(
                        modifier = Modifier.weight(1f),
                        contentPadding = PaddingValues(16.dp),
                        verticalArrangement = Arrangement.spacedBy(16.dp)
                    ) {
                        if (!ownerActionFeedback.isNullOrBlank()) {
                            item {
                                Surface(shape = RoundedCornerShape(12.dp), color = GoldAccent.copy(alpha = 0.16f)) {
                                    Text(ownerActionFeedback.orEmpty(), color = GoldAccent, modifier = Modifier.padding(12.dp), style = MaterialTheme.typography.bodySmall)
                                }
                            }
                        }

                        // Authorized Members Section
                        item {
                            LiquidGlassSurface(shape = RoundedCornerShape(18.dp)) {
                                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                        Icon(Icons.Filled.AdminPanelSettings, null, tint = GoldAccent)
                                        Text("Adicionar membro autorizado", style = MaterialTheme.typography.titleMedium, color = colors.textPrimary)
                                    }
                                    OutlinedTextField(
                                        value = memberEmail,
                                        onValueChange = { memberEmail = it },
                                        label = { Text("E-mail Google") },
                                        singleLine = true,
                                        modifier = Modifier.fillMaxWidth().testTag("allowed_email_input")
                                    )
                                    OutlinedTextField(
                                        value = memberName,
                                        onValueChange = { memberName = it },
                                        label = { Text("Nome (opcional)") },
                                        singleLine = true,
                                        modifier = Modifier.fillMaxWidth()
                                    )
                                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                        Text("Papel Admin", style = MaterialTheme.typography.bodyMedium, color = colors.textPrimary)
                                        Switch(checked = memberAdminRole, onCheckedChange = { memberAdminRole = it })
                                    }
                                    Button(
                                        onClick = {
                                            scope.launch {
                                                val res = onUpsertAllowedUser(
                                                    memberEmail,
                                                    memberName.ifBlank { null },
                                                    if (memberAdminRole) "admin" else "member",
                                                    true
                                                )
                                                ownerActionFeedback = res.fold(
                                                    onSuccess = {
                                                        memberEmail = ""
                                                        memberName = ""
                                                        "Membro autorizado salvo!"
                                                    },
                                                    onFailure = { it.message ?: "Erro ao salvar membro." }
                                                )
                                            }
                                        },
                                        colors = ButtonDefaults.buttonColors(containerColor = ReflixRed),
                                        shape = CircleShape,
                                        modifier = Modifier.fillMaxWidth().testTag("add_allowed_user_button")
                                    ) {
                                        Text("Autorizar conta")
                                    }
                                }
                            }
                        }

                        when (allowedUsersState) {
                            is UiState.Success -> {
                                items(allowedUsersState.data, key = { "allowed_${it.emailLower}" }) { rec ->
                                    LiquidGlassSurface(shape = RoundedCornerShape(14.dp)) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth().padding(12.dp),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(rec.displayName?.takeIf { it.isNotBlank() } ?: rec.emailLower, style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                                                Text("${rec.emailLower} · ${rec.role} · ${if (rec.active) "Ativo" else "Inativo"}", style = MaterialTheme.typography.bodySmall, color = colors.textSecondary)
                                            }
                                            if (!AccessControl.isOwnerEmail(rec.emailLower)) {
                                                IconButton(onClick = {
                                                    scope.launch { onDeleteAllowedUser(rec.emailLower) }
                                                }) {
                                                    Icon(Icons.Filled.Delete, contentDescription = "Remover", tint = Color(0xFFF87171))
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                            is UiState.Loading -> item { CircularProgressIndicator(color = ReflixRed) }
                            is UiState.Error -> item { Text(allowedUsersState.message, color = Color(0xFFFCA5A5)) }
                        }

                        // VIP Users Section
                        item {
                            LiquidGlassSurface(shape = RoundedCornerShape(18.dp)) {
                                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                        Icon(Icons.Filled.WorkspacePremium, null, tint = EmeraldVip)
                                        Text("Gerenciar membros VIP", style = MaterialTheme.typography.titleMedium, color = colors.textPrimary)
                                    }
                                    OutlinedTextField(
                                        value = vipEmail,
                                        onValueChange = { vipEmail = it },
                                        label = { Text("E-mail VIP") },
                                        singleLine = true,
                                        modifier = Modifier.fillMaxWidth().testTag("vip_email_input")
                                    )
                                    OutlinedTextField(
                                        value = vipName,
                                        onValueChange = { vipName = it },
                                        label = { Text("Nome (opcional)") },
                                        singleLine = true,
                                        modifier = Modifier.fillMaxWidth()
                                    )
                                    OutlinedTextField(
                                        value = vipPlan,
                                        onValueChange = { vipPlan = it },
                                        label = { Text("Rótulo do plano") },
                                        singleLine = true,
                                        modifier = Modifier.fillMaxWidth()
                                    )
                                    Button(
                                        onClick = {
                                            scope.launch {
                                                val res = onUpsertVipUser(vipEmail, vipName.ifBlank { null }, vipPlan, true)
                                                ownerActionFeedback = res.fold(
                                                    onSuccess = {
                                                        vipEmail = ""
                                                        vipName = ""
                                                        "VIP atualizado!"
                                                    },
                                                    onFailure = { it.message ?: "Erro ao salvar VIP." }
                                                )
                                            }
                                        },
                                        colors = ButtonDefaults.buttonColors(containerColor = EmeraldVip),
                                        shape = CircleShape,
                                        modifier = Modifier.fillMaxWidth().testTag("add_vip_user_button")
                                    ) {
                                        Text("Conceder VIP", color = Color.Black, fontWeight = FontWeight.Bold)
                                    }
                                }
                            }
                        }

                        if (vipUsersState is UiState.Success) {
                            items(vipUsersState.data, key = { "vip_${it.emailLower}" }) { rec ->
                                LiquidGlassSurface(shape = RoundedCornerShape(14.dp)) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth().padding(12.dp),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(rec.displayName?.takeIf { it.isNotBlank() } ?: rec.emailLower, style = MaterialTheme.typography.titleSmall, color = EmeraldVip)
                                            Text("${rec.emailLower} · ${rec.planLabel ?: "VIP"}", style = MaterialTheme.typography.bodySmall, color = colors.textSecondary)
                                        }
                                        if (!AccessControl.isOwnerEmail(rec.emailLower)) {
                                            IconButton(onClick = {
                                                scope.launch { onDeleteVipUser(rec.emailLower) }
                                            }) {
                                                Icon(Icons.Filled.Delete, contentDescription = "Remover VIP", tint = Color(0xFFF87171))
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
