package com.example.data.firebase

import android.util.Log
import com.google.firebase.auth.FirebaseAuth
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

enum class OperationType {
    CREATE,
    UPDATE,
    DELETE,
    LIST,
    GET,
    WRITE
}

@Serializable
data class FirestoreErrorInfo(
    val error: String,
    val operationType: String,
    val path: String?,
    val userId: String? = null,
    val email: String? = null
)

object FirestoreErrorHandler {
    private const val TAG = "FirestoreError"
    private val json = Json { encodeDefaults = true }

    fun logError(
        error: Throwable,
        operationType: OperationType,
        path: String?
    ): String {
        val user = runCatching { FirebaseAuth.getInstance().currentUser }.getOrNull()
        val info = FirestoreErrorInfo(
            error = error.message ?: error.javaClass.simpleName,
            operationType = operationType.name.lowercase(),
            path = path,
            userId = user?.uid,
            email = user?.email
        )
        val serialized = runCatching { json.encodeToString(info) }
            .getOrDefault("{\"error\":\"${info.error}\",\"operationType\":\"${info.operationType}\"}")
        Log.e(TAG, "Firestore Error: $serialized", error)
        return info.error
    }
}
