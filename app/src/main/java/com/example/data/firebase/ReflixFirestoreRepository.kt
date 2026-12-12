package com.example.data.firebase

import android.content.Context
import android.util.Log
import com.example.R
import com.example.data.model.AllowedUserRecord
import com.example.data.model.ProfileDataUsageTier
import com.example.data.model.UiState
import com.example.data.model.UserProfile
import com.example.data.model.VipUserRecord
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.tasks.await

data class AuthorizationSummary(
    val authorized: Boolean,
    val isOwner: Boolean,
    val isVip: Boolean,
    val vipPlanLabel: String? = null
)

class ReflixFirestoreRepository(context: Context) {
    private val db: FirebaseFirestore =
        FirebaseFirestore.getInstance(context.getString(R.string.firestore_database_id))

    private val auth: FirebaseAuth = FirebaseAuth.getInstance()

    companion object {
        private const val TAG = "ReflixFirestoreRepo"
    }

    suspend fun checkAuthorization(uid: String, email: String?): AuthorizationSummary {
        val emailLower = AccessControl.normalizeEmail(email)
        val bootstrapOwner = AccessControl.isOwnerEmail(emailLower)
        var isAdminDoc = false
        if (!bootstrapOwner) {
            isAdminDoc = try {
                val snap = db.collection("admins").document(uid).get().await()
                snap.exists()
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                FirestoreErrorHandler.logError(e, OperationType.GET, "admins/$uid")
                false
            }
        }

        val isOwner = bootstrapOwner || isAdminDoc
        val isAllowedDoc = if (isOwner || !AccessControl.isValidEmail(emailLower)) {
            isOwner
        } else {
            try {
                val snap = db.collection("allowed_users").document(emailLower).get().await()
                snap.exists() && (snap.getBoolean("active") == true)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                FirestoreErrorHandler.logError(e, OperationType.GET, "allowed_users/$emailLower")
                false
            }
        }

        var isVip = false
        var vipPlan: String? = null
        if (AccessControl.isValidEmail(emailLower)) {
            try {
                val vipSnap = db.collection("vip_users").document(emailLower).get().await()
                if (vipSnap.exists() && vipSnap.getBoolean("active") == true) {
                    isVip = true
                    vipPlan = vipSnap.getString("planLabel")?.takeIf { it.isNotBlank() } ?: "VIP"
                }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                FirestoreErrorHandler.logError(e, OperationType.GET, "vip_users/$emailLower")
            }
        }

        return AuthorizationSummary(
            authorized = isOwner || isAllowedDoc,
            isOwner = isOwner,
            isVip = isVip,
            vipPlanLabel = vipPlan
        )
    }

    fun observeProfiles(uid: String): Flow<UiState<List<UserProfile>>> = callbackFlow {
        trySend(UiState.Loading)
        val query = db.collection("users")
            .document(uid)
            .collection("profiles")
            .whereEqualTo("ownerUid", uid)

        val registration = query.addSnapshotListener { snapshot, error ->
            if (error != null) {
                val msg = FirestoreErrorHandler.logError(error, OperationType.LIST, "users/$uid/profiles")
                trySend(UiState.Error(msg))
                return@addSnapshotListener
            }
            val list = snapshot?.documents.orEmpty().mapNotNull { doc ->
                runCatching {
                    doc.toObject(UserProfile::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }.getOrNull()
            }.sortedWith(
                compareBy<UserProfile> { it.id != AccessControl.DEFAULT_PROFILE_ID }
                    .thenBy { it.createdAt?.seconds ?: Long.MAX_VALUE }
            )
            trySend(UiState.Success(list))
        }
        awaitClose { registration.remove() }
    }.catch { error ->
        val firestoreError = generateSequence(error) { it.cause }
            .filterIsInstance<FirebaseFirestoreException>()
            .firstOrNull()
        if (firestoreError != null) {
            emit(UiState.Error(firestoreError.message ?: "Firestore error"))
        } else if (error is CancellationException) {
            throw error
        } else {
            emit(UiState.Error(error.message ?: "Unexpected profile stream error"))
        }
    }

    suspend fun ensureDefaultProfile(uid: String): Result<Unit> {
        val currentUser = auth.currentUser
        if (currentUser == null || currentUser.uid != uid) {
            return Result.failure(IllegalStateException("User not authenticated"))
        }
        return try {
            val defaultRef = db.collection("users").document(uid)
                .collection("profiles").document(AccessControl.DEFAULT_PROFILE_ID)
            val snap = defaultRef.get().await()
            if (!snap.exists()) {
                val payload = mapOf(
                    "ownerUid" to uid,
                    "name" to "Principal",
                    "avatarId" to "cl_furry_red",
                    "isKids" to false,
                    "isLocked" to false,
                    "displayLanguage" to "pt-BR",
                    "subtitleLanguage" to "pt",
                    "autoplayNextEpisode" to true,
                    "autoplayPreviews" to true,
                    "autoSkipIntro" to false,
                    "dataUsage" to ProfileDataUsageTier.high.raw,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                defaultRef.set(payload).await()
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            FirestoreErrorHandler.logError(e, OperationType.CREATE, "users/$uid/profiles/${AccessControl.DEFAULT_PROFILE_ID}")
            Result.failure(e)
        }
    }

    suspend fun createProfile(
        uid: String,
        name: String,
        avatarId: String,
        avatarUrl: String?,
        isKids: Boolean,
        pin: String?,
        displayLanguage: String?,
        subtitleLanguage: String?,
        autoplayNextEpisode: Boolean,
        autoplayPreviews: Boolean,
        autoSkipIntro: Boolean,
        dataUsage: ProfileDataUsageTier
    ): Result<String> {
        val cleanName = name.trim().take(32)
        if (cleanName.isEmpty()) {
            return Result.failure(IllegalArgumentException("Profile name is required"))
        }
        val safeAvatarId = if (AccessControl.isValidAvatarId(avatarId)) avatarId else "cl_furry_red"
        val cleanPin = pin?.trim().orEmpty()
        val locked = cleanPin.isNotEmpty()
        if (locked && cleanPin.length != 4) {
            return Result.failure(IllegalArgumentException("PIN must be 4 digits"))
        }
        val profileId = "prof_${System.currentTimeMillis()}"
        val path = "users/$uid/profiles/$profileId"

        return try {
            val existing = db.collection("users").document(uid)
                .collection("profiles")
                .whereEqualTo("ownerUid", uid)
                .get()
                .await()
            if (existing.size() >= AccessControl.MAX_PROFILES_PER_ACCOUNT) {
                return Result.failure(IllegalStateException("Maximum of ${AccessControl.MAX_PROFILES_PER_ACCOUNT} profiles reached"))
            }

            val payload = buildMap<String, Any> {
                put("ownerUid", uid)
                put("name", cleanName)
                put("avatarId", safeAvatarId)
                if (AccessControl.isValidCharacterAvatarUrl(avatarUrl)) {
                    put("avatarUrl", avatarUrl!!)
                }
                put("isKids", isKids)
                put("isLocked", locked)
                if (locked) {
                    put("pinHash", AccessControl.hashProfilePin(cleanPin))
                }
                if (!displayLanguage.isNullOrBlank()) {
                    put("displayLanguage", displayLanguage)
                }
                if (!subtitleLanguage.isNullOrBlank()) {
                    put("subtitleLanguage", subtitleLanguage)
                }
                put("autoplayNextEpisode", autoplayNextEpisode)
                put("autoplayPreviews", autoplayPreviews)
                put("autoSkipIntro", autoSkipIntro)
                put("dataUsage", dataUsage.raw)
                put("createdAt", FieldValue.serverTimestamp())
                put("updatedAt", FieldValue.serverTimestamp())
            }
            db.collection("users").document(uid)
                .collection("profiles").document(profileId)
                .set(payload)
                .await()
            Result.success(profileId)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            FirestoreErrorHandler.logError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    suspend fun updateProfile(
        uid: String,
        profileId: String,
        name: String,
        avatarId: String,
        avatarUrl: String?,
        isKids: Boolean,
        isLocked: Boolean,
        newPin: String?,
        existingPinHash: String?,
        displayLanguage: String?,
        subtitleLanguage: String?,
        autoplayNextEpisode: Boolean,
        autoplayPreviews: Boolean,
        autoSkipIntro: Boolean,
        dataUsage: ProfileDataUsageTier
    ): Result<Unit> {
        val cleanName = name.trim().take(32)
        if (cleanName.isEmpty()) {
            return Result.failure(IllegalArgumentException("Profile name is required"))
        }
        val safeAvatarId = if (AccessControl.isValidAvatarId(avatarId)) avatarId else "cl_furry_red"
        val cleanNewPin = newPin?.trim().orEmpty()
        val resolvedPinHash: String? = when {
            !isLocked -> null
            cleanNewPin.isNotEmpty() -> {
                if (cleanNewPin.length != 4) {
                    return Result.failure(IllegalArgumentException("PIN must be 4 digits"))
                }
                AccessControl.hashProfilePin(cleanNewPin)
            }
            !existingPinHash.isNullOrBlank() -> existingPinHash
            else -> return Result.failure(IllegalArgumentException("PIN is required to lock profile"))
        }

        val path = "users/$uid/profiles/$profileId"
        return try {
            val updates = mutableMapOf<String, Any?>(
                "name" to cleanName,
                "avatarId" to safeAvatarId,
                "avatarUrl" to if (AccessControl.isValidCharacterAvatarUrl(avatarUrl)) avatarUrl else null,
                "isKids" to isKids,
                "isLocked" to isLocked,
                "pinHash" to resolvedPinHash,
                "autoplayNextEpisode" to autoplayNextEpisode,
                "autoplayPreviews" to autoplayPreviews,
                "autoSkipIntro" to autoSkipIntro,
                "dataUsage" to dataUsage.raw,
                "updatedAt" to FieldValue.serverTimestamp()
            )
            if (!displayLanguage.isNullOrBlank()) {
                updates["displayLanguage"] = displayLanguage
            }
            if (!subtitleLanguage.isNullOrBlank()) {
                updates["subtitleLanguage"] = subtitleLanguage
            }

            db.collection("users").document(uid)
                .collection("profiles").document(profileId)
                .update(updates)
                .await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            FirestoreErrorHandler.logError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun deleteProfile(uid: String, profileId: String): Result<Unit> {
        if (profileId == AccessControl.DEFAULT_PROFILE_ID) {
            return Result.failure(IllegalArgumentException("Default profile cannot be deleted"))
        }
        val path = "users/$uid/profiles/$profileId"
        return try {
            db.collection("users").document(uid)
                .collection("profiles").document(profileId)
                .delete()
                .await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            FirestoreErrorHandler.logError(e, OperationType.DELETE, path)
            Result.failure(e)
        }
    }

    fun observeAllowedUsers(ownerEmail: String): Flow<UiState<List<AllowedUserRecord>>> = callbackFlow {
        val ownerLower = AccessControl.normalizeEmail(ownerEmail)
        if (!AccessControl.isOwnerEmail(ownerLower)) {
            trySend(UiState.Success(emptyList()))
            awaitClose { }
            return@callbackFlow
        }
        trySend(UiState.Loading)
        val registration = db.collection("allowed_users")
            .whereEqualTo("addedByEmail", ownerLower)
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    val msg = FirestoreErrorHandler.logError(error, OperationType.LIST, "allowed_users")
                    trySend(UiState.Error(msg))
                    return@addSnapshotListener
                }
                val items = snapshot?.documents.orEmpty().mapNotNull { doc ->
                    runCatching {
                        doc.toObject(AllowedUserRecord::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                    }.getOrNull()
                }.sortedByDescending { it.updatedAt?.seconds ?: 0L }
                trySend(UiState.Success(items))
            }
        awaitClose { registration.remove() }
    }.catch { error ->
        val firestoreError = generateSequence(error) { it.cause }
            .filterIsInstance<FirebaseFirestoreException>()
            .firstOrNull()
        if (firestoreError != null) {
            emit(UiState.Error(firestoreError.message ?: "Firestore error"))
        } else if (error is CancellationException) {
            throw error
        } else {
            emit(UiState.Error(error.message ?: "Unexpected allowed_users stream error"))
        }
    }

    suspend fun upsertAllowedUser(
        email: String,
        displayName: String?,
        role: String,
        active: Boolean
    ): Result<Unit> {
        val user = auth.currentUser ?: return Result.failure(IllegalStateException("Not signed in"))
        val actorEmail = AccessControl.normalizeEmail(user.email)
        val targetLower = AccessControl.normalizeEmail(email)
        if (!AccessControl.isValidEmail(targetLower)) {
            return Result.failure(IllegalArgumentException("Invalid email address"))
        }
        val safeRole = if (role == "admin") "admin" else "member"
        val cleanName = displayName?.trim()?.take(80).orEmpty()
        val docRef = db.collection("allowed_users").document(targetLower)

        return try {
            val snap = docRef.get().await()
            if (snap.exists()) {
                val updates = mutableMapOf<String, Any>(
                    "role" to safeRole,
                    "active" to active,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                if (cleanName.isNotEmpty() || snap.contains("displayName")) {
                    updates["displayName"] = cleanName
                }
                docRef.update(updates).await()
            } else {
                val createMap = buildMap<String, Any> {
                    put("emailLower", targetLower)
                    if (cleanName.isNotEmpty()) put("displayName", cleanName)
                    put("role", safeRole)
                    put("active", active)
                    put("addedByUid", user.uid)
                    put("addedByEmail", actorEmail)
                    put("createdAt", FieldValue.serverTimestamp())
                    put("updatedAt", FieldValue.serverTimestamp())
                }
                docRef.set(createMap).await()
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            FirestoreErrorHandler.logError(e, OperationType.WRITE, "allowed_users/$targetLower")
            Result.failure(e)
        }
    }

    suspend fun deleteAllowedUser(emailLower: String): Result<Unit> {
        val norm = AccessControl.normalizeEmail(emailLower)
        if (!AccessControl.isValidEmail(norm) || AccessControl.isOwnerEmail(norm)) {
            return Result.failure(IllegalArgumentException("Cannot remove bootstrap owner or invalid email"))
        }
        return try {
            db.collection("allowed_users").document(norm).delete().await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            FirestoreErrorHandler.logError(e, OperationType.DELETE, "allowed_users/$norm")
            Result.failure(e)
        }
    }

    fun observeVipUsers(ownerEmail: String): Flow<UiState<List<VipUserRecord>>> = callbackFlow {
        val ownerLower = AccessControl.normalizeEmail(ownerEmail)
        if (!AccessControl.isOwnerEmail(ownerLower)) {
            trySend(UiState.Success(emptyList()))
            awaitClose { }
            return@callbackFlow
        }
        trySend(UiState.Loading)
        val registration = db.collection("vip_users")
            .whereEqualTo("addedByEmail", ownerLower)
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    val msg = FirestoreErrorHandler.logError(error, OperationType.LIST, "vip_users")
                    trySend(UiState.Error(msg))
                    return@addSnapshotListener
                }
                val items = snapshot?.documents.orEmpty().mapNotNull { doc ->
                    runCatching {
                        doc.toObject(VipUserRecord::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                    }.getOrNull()
                }.sortedByDescending { it.updatedAt?.seconds ?: 0L }
                trySend(UiState.Success(items))
            }
        awaitClose { registration.remove() }
    }.catch { error ->
        val firestoreError = generateSequence(error) { it.cause }
            .filterIsInstance<FirebaseFirestoreException>()
            .firstOrNull()
        if (firestoreError != null) {
            emit(UiState.Error(firestoreError.message ?: "Firestore error"))
        } else if (error is CancellationException) {
            throw error
        } else {
            emit(UiState.Error(error.message ?: "Unexpected vip_users stream error"))
        }
    }

    suspend fun upsertVipUser(
        email: String,
        displayName: String?,
        planLabel: String?,
        active: Boolean
    ): Result<Unit> {
        val user = auth.currentUser ?: return Result.failure(IllegalStateException("Not signed in"))
        val actorEmail = AccessControl.normalizeEmail(user.email)
        val targetLower = AccessControl.normalizeEmail(email)
        if (!AccessControl.isValidEmail(targetLower)) {
            return Result.failure(IllegalArgumentException("Invalid email address"))
        }
        val cleanName = displayName?.trim()?.take(80).orEmpty()
        val cleanPlan = planLabel?.trim()?.take(60).orEmpty().ifEmpty { "VIP Downloads" }
        val docRef = db.collection("vip_users").document(targetLower)

        return try {
            val snap = docRef.get().await()
            if (snap.exists()) {
                val updates = mutableMapOf<String, Any>(
                    "planLabel" to cleanPlan,
                    "active" to active,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                if (cleanName.isNotEmpty() || snap.contains("displayName")) {
                    updates["displayName"] = cleanName
                }
                docRef.update(updates).await()
            } else {
                val createMap = buildMap<String, Any> {
                    put("emailLower", targetLower)
                    if (cleanName.isNotEmpty()) put("displayName", cleanName)
                    put("planLabel", cleanPlan)
                    put("active", active)
                    put("addedByUid", user.uid)
                    put("addedByEmail", actorEmail)
                    put("createdAt", FieldValue.serverTimestamp())
                    put("updatedAt", FieldValue.serverTimestamp())
                }
                docRef.set(createMap).await()
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            FirestoreErrorHandler.logError(e, OperationType.WRITE, "vip_users/$targetLower")
            Result.failure(e)
        }
    }

    suspend fun deleteVipUser(emailLower: String): Result<Unit> {
        val norm = AccessControl.normalizeEmail(emailLower)
        if (!AccessControl.isValidEmail(norm) || AccessControl.isOwnerEmail(norm)) {
            return Result.failure(IllegalArgumentException("Cannot remove bootstrap owner or invalid email"))
        }
        return try {
            db.collection("vip_users").document(norm).delete().await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            FirestoreErrorHandler.logError(e, OperationType.DELETE, "vip_users/$norm")
            Result.failure(e)
        }
    }
}
