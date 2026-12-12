package com.example.data.firebase

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.util.Log
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import androidx.credentials.exceptions.NoCredentialException
import com.example.R
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.GoogleAuthProvider
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext

tailrec fun Context?.findActivity(): Activity? = when (this) {
    null -> null
    is Activity -> this
    is ContextWrapper -> baseContext.findActivity()
    else -> null
}

class AuthManager(private val appContext: Context) {
    private val auth: FirebaseAuth = FirebaseAuth.getInstance()
    private val credentialManager: CredentialManager = CredentialManager.create(appContext)

    companion object {
        private const val TAG = "AuthManager"
    }

    val currentUser: FirebaseUser?
        get() = auth.currentUser

    fun authStateFlow(): Flow<FirebaseUser?> = callbackFlow {
        val listener = FirebaseAuth.AuthStateListener { firebaseAuth ->
            trySend(firebaseAuth.currentUser)
        }
        auth.addAuthStateListener(listener)
        trySend(auth.currentUser)
        awaitClose {
            auth.removeAuthStateListener(listener)
        }
    }

    suspend fun attemptSilentSignIn(activityContext: Context): Result<FirebaseUser?> {
        if (auth.currentUser != null) {
            return Result.success(auth.currentUser)
        }
        val activity = activityContext.findActivity()
            ?: return Result.success(null)
        val serverClientId = appContext.getString(R.string.default_web_client_id)
        val option = GetGoogleIdOption.Builder()
            .setFilterByAuthorizedAccounts(true)
            .setServerClientId(serverClientId)
            .setAutoSelectEnabled(true)
            .build()
        return executeCredentialRequest(activity, GetCredentialRequest.Builder().addCredentialOption(option).build(), silent = true)
    }

    suspend fun signInWithGoogle(activityContext: Context): Result<FirebaseUser> {
        val activity = activityContext.findActivity()
            ?: return Result.failure(IllegalStateException("Activity context required for Google Sign-In"))
        val serverClientId = appContext.getString(R.string.default_web_client_id)
        val option = GetSignInWithGoogleOption.Builder(serverClientId)
            .build()
        val request = GetCredentialRequest.Builder()
            .addCredentialOption(option)
            .build()
        return executeCredentialRequest(activity, request, silent = false)
            .mapCatching { user ->
                user ?: throw IllegalStateException("Google Sign-In did not return a Firebase user")
            }
    }

    private suspend fun executeCredentialRequest(
        activity: Activity,
        request: GetCredentialRequest,
        silent: Boolean
    ): Result<FirebaseUser?> {
        return try {
            val response = credentialManager.getCredential(
                context = activity,
                request = request
            )
            val credential = response.credential
            if (credential is CustomCredential &&
                credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
            ) {
                val googleCred = GoogleIdTokenCredential.createFrom(credential.data)
                val firebaseCred = GoogleAuthProvider.getCredential(googleCred.idToken, null)
                val authResult = auth.signInWithCredential(firebaseCred).await()
                Result.success(authResult.user)
            } else {
                Result.failure(IllegalStateException("Unsupported credential type: ${credential.type}"))
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: GetCredentialCancellationException) {
            Log.w(TAG, "User cancelled Google Sign-In", e)
            Result.failure(e)
        } catch (e: NoCredentialException) {
            if (silent) {
                Result.success(null)
            } else {
                Log.w(TAG, "No Google credentials found on device", e)
                Result.failure(e)
            }
        } catch (e: GetCredentialException) {
            Log.e(TAG, "Credential Manager failure: ${e.errorMessage}", e)
            Result.failure(e)
        } catch (e: Exception) {
            Log.e(TAG, "Firebase credential sign-in failed", e)
            Result.failure(e)
        }
    }

    suspend fun signOut() {
        withContext(NonCancellable) {
            try {
                credentialManager.clearCredentialState(ClearCredentialStateRequest())
            } catch (e: Exception) {
                Log.w(TAG, "Failed clearing credential state during signOut", e)
            }
            auth.signOut()
        }
    }
}
