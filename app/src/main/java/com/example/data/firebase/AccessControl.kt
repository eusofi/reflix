package com.example.data.firebase

import java.security.MessageDigest

object AccessControl {
    val OWNER_EMAILS: Set<String> = setOf(
        "pedrogabrielsoarez88@gmail.com",
        "sofiasorteios1@gmail.com",
        "sofiasorteios14@gmail.com"
    )

    const val DEFAULT_PROFILE_ID = "default"
    const val MAX_PROFILES_PER_ACCOUNT = 5
    private const val PIN_SALT = "reflix-pin-v1:"

    private val EMAIL_REGEX = Regex("^[a-z0-9._%+\\-]+@[a-z0-9.\\-]+\\.[a-z]{2,}$")
    private val AVATAR_URL_REGEX = Regex(
        "^https://(image\\.tmdb\\.org/t/p/(w185|w300|w500|original)/|static\\.tvmaze\\.com/uploads/images/|static\\.wikia\\.nocookie\\.net/[a-zA-Z0-9_\\-]+/images/|s4\\.anilist\\.co/file/anilistcdn/character/)[a-zA-Z0-9_./%\\-?=&~]+$"
    )
    private val AVATAR_ID_REGEX = Regex("^[a-zA-Z0-9_\\-]+$")

    fun normalizeEmail(email: String?): String = email?.trim()?.lowercase().orEmpty()

    fun isValidEmail(email: String?): Boolean {
        val norm = normalizeEmail(email)
        return norm.length in 5..160 && EMAIL_REGEX.matches(norm)
    }

    fun isOwnerEmail(email: String?): Boolean {
        val norm = normalizeEmail(email)
        return norm.isNotEmpty() && OWNER_EMAILS.contains(norm)
    }

    fun isValidAvatarId(avatarId: String): Boolean =
        avatarId.length in 1..64 && AVATAR_ID_REGEX.matches(avatarId)

    fun isValidCharacterAvatarUrl(url: String?): Boolean {
        if (url.isNullOrBlank()) return false
        return url.length in 30..500 && AVATAR_URL_REGEX.matches(url)
    }

    fun hashProfilePin(pin: String): String {
        val clean = pin.trim()
        val digest = MessageDigest.getInstance("SHA-256")
            .digest((PIN_SALT + clean).toByteArray(Charsets.UTF_8))
        return digest.joinToString("") { "%02x".format(it) }
    }

    fun verifyProfilePin(pin: String, pinHash: String?): Boolean {
        if (pinHash.isNullOrBlank()) return true
        return hashProfilePin(pin) == pinHash
    }
}
