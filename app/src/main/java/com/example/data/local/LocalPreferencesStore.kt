package com.example.data.local

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.example.data.firebase.AccessControl
import com.example.data.model.ContinueWatchingItem
import com.example.data.model.PlayerPreferences
import com.example.data.model.StremioAddon
import com.example.data.model.TasteProfile
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

private val Context.reflixDataStore: DataStore<Preferences> by preferencesDataStore(name = "reflix_prefs")

class LocalPreferencesStore(private val context: Context) {
    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    companion object {
        private val DARK_THEME_KEY = booleanPreferencesKey("dark_theme")
        private val LANGUAGE_KEY = stringPreferencesKey("ui_language")
        private val CUSTOM_ADDONS_KEY = stringPreferencesKey("stremio_addons_v1")
        private val DISMISSED_ADDONS_KEY = stringPreferencesKey("stremio_dismissed_v1")
    }

    private fun activeProfileKey(uid: String) = stringPreferencesKey("active_profile_$uid")
    private fun watchlistKey(uid: String, profileId: String) = stringPreferencesKey("watchlist_${uid}_$profileId")
    private fun continueKey(uid: String, profileId: String) = stringPreferencesKey("continue_${uid}_$profileId")
    private fun tasteKey(uid: String, profileId: String) = stringPreferencesKey("taste_${uid}_$profileId")
    private fun playerPrefsKey(uid: String, profileId: String) = stringPreferencesKey("player_prefs_${uid}_$profileId")

    val isDarkThemeFlow: Flow<Boolean> = context.reflixDataStore.data.map { prefs ->
        prefs[DARK_THEME_KEY] ?: true
    }

    val languageFlow: Flow<String> = context.reflixDataStore.data.map { prefs ->
        prefs[LANGUAGE_KEY] ?: "pt-BR"
    }

    suspend fun setDarkTheme(isDark: Boolean) {
        context.reflixDataStore.edit { it[DARK_THEME_KEY] = isDark }
    }

    suspend fun setLanguage(code: String) {
        context.reflixDataStore.edit { it[LANGUAGE_KEY] = code }
    }

    suspend fun getActiveProfileId(uid: String): String =
        context.reflixDataStore.data.first()[activeProfileKey(uid)] ?: AccessControl.DEFAULT_PROFILE_ID

    suspend fun setActiveProfileId(uid: String, profileId: String) {
        context.reflixDataStore.edit { it[activeProfileKey(uid)] = profileId }
    }

    suspend fun loadWatchlistKeys(uid: String, profileId: String): Set<String> {
        val raw = context.reflixDataStore.data.first()[watchlistKey(uid, profileId)] ?: return emptySet()
        return runCatching { json.decodeFromString<List<String>>(raw).toSet() }.getOrDefault(emptySet())
    }

    suspend fun saveWatchlistKeys(uid: String, profileId: String, keys: Set<String>) {
        context.reflixDataStore.edit {
            it[watchlistKey(uid, profileId)] = json.encodeToString(keys.toList())
        }
    }

    suspend fun loadContinueWatching(uid: String, profileId: String): List<ContinueWatchingItem> {
        val raw = context.reflixDataStore.data.first()[continueKey(uid, profileId)] ?: return emptyList()
        return runCatching { json.decodeFromString<List<ContinueWatchingItem>>(raw) }.getOrDefault(emptyList())
    }

    suspend fun saveContinueWatching(uid: String, profileId: String, list: List<ContinueWatchingItem>) {
        context.reflixDataStore.edit {
            it[continueKey(uid, profileId)] = json.encodeToString(list)
        }
    }

    suspend fun loadTasteProfile(uid: String, profileId: String): TasteProfile {
        val raw = context.reflixDataStore.data.first()[tasteKey(uid, profileId)] ?: return TasteProfile()
        return runCatching { json.decodeFromString<TasteProfile>(raw) }.getOrDefault(TasteProfile())
    }

    suspend fun saveTasteProfile(uid: String, profileId: String, profile: TasteProfile) {
        context.reflixDataStore.edit {
            it[tasteKey(uid, profileId)] = json.encodeToString(profile)
        }
    }

    suspend fun loadPlayerPreferences(uid: String, profileId: String): PlayerPreferences {
        val raw = context.reflixDataStore.data.first()[playerPrefsKey(uid, profileId)] ?: return PlayerPreferences()
        return runCatching { json.decodeFromString<PlayerPreferences>(raw) }.getOrDefault(PlayerPreferences())
    }

    suspend fun savePlayerPreferences(uid: String, profileId: String, prefs: PlayerPreferences) {
        context.reflixDataStore.edit {
            it[playerPrefsKey(uid, profileId)] = json.encodeToString(prefs)
        }
    }

    suspend fun loadCustomAddons(): List<StremioAddon> {
        val raw = context.reflixDataStore.data.first()[CUSTOM_ADDONS_KEY] ?: return emptyList()
        return runCatching { json.decodeFromString<List<StremioAddon>>(raw) }.getOrDefault(emptyList())
    }

    suspend fun saveCustomAddons(addons: List<StremioAddon>) {
        context.reflixDataStore.edit {
            it[CUSTOM_ADDONS_KEY] = json.encodeToString(addons)
        }
    }

    suspend fun loadDismissedAddonIds(): Set<String> {
        val raw = context.reflixDataStore.data.first()[DISMISSED_ADDONS_KEY] ?: return emptySet()
        return runCatching { json.decodeFromString<List<String>>(raw).toSet() }.getOrDefault(emptySet())
    }

    suspend fun saveDismissedAddonIds(ids: Set<String>) {
        context.reflixDataStore.edit {
            it[DISMISSED_ADDONS_KEY] = json.encodeToString(ids.toList())
        }
    }
}
