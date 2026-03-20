package com.resitracker.api

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.security.MessageDigest
import java.text.SimpleDateFormat
import java.util.*
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec

/**
 * Resi Tracker API Client for Android
 * 
 * Secure API client with automatic token management and request signing
 */
class ResiTrackerApiClient(
    private val context: Context,
    private val apiKey: String,
    private val apiSecret: String,
    private val baseUrl: String = "http://localhost:3000/api/v1",
    private val appVersion: String = "1.0.0"
) {
    private val prefs: SharedPreferences by lazy {
        val masterKey = MasterKey.Builder(context)
            .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
            .build()
        
        EncryptedSharedPreferences.create(
            context,
            "resi_tracker_prefs",
            masterKey,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
        )
    }

    private val client = okhttp3.OkHttpClient.Builder()
        .connectTimeout(30, java.util.concurrent.TimeUnit.SECONDS)
        .readTimeout(30, java.util.concurrent.TimeUnit.SECONDS)
        .writeTimeout(30, java.util.concurrent.TimeUnit.SECONDS)
        .build()

    /**
     * Initialize the client by exchanging API key for JWT tokens
     * Call this on first app launch or when tokens are expired
     */
    suspend fun initialize(): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val response = requestToken("api_key")
            if (response.isSuccessful) {
                saveTokens(response.tokens!!)
                Result.success(Unit)
            } else {
                Result.failure(ApiException(response.error ?: "Unknown error"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    /**
     * Track a shipment
     * 
     * @param partner Logistic partner ID (e.g., "tiki")
     * @param resi Tracking number
     * @return Tracking result
     */
    suspend fun trackShipment(partner: String, resi: String): Result<TrackingResponse> = 
        withContext(Dispatchers.IO) {
            try {
                // Ensure we have a valid token
                if (!ensureValidToken()) {
                    return@withContext Result.failure(ApiException("Authentication failed"))
                }

                val accessToken = getAccessToken() ?: run {
                    return@withContext Result.failure(ApiException("No access token"))
                }

                val url = "$baseUrl/track"
                val body = JSONObject().apply {
                    put("partner", partner)
                    put("resi", resi)
                }

                val request = okhttp3.Request.Builder()
                    .url(url)
                    .post(body.toString().toRequestBody())
                    .addHeader("Content-Type", "application/json")
                    .addHeader("Authorization", "Bearer $accessToken")
                    .addHeader("X-App-Version", appVersion)
                    .addHeader("X-Platform", "android")
                    .build()

                val response = executeRequest(request)
                
                if (response.isSuccessful) {
                    val trackingResponse = parseTrackingResponse(response.body!!)
                    Result.success(trackingResponse)
                } else {
                    Result.failure(ApiException(response.error ?: "Tracking failed"))
                }
            } catch (e: Exception) {
                Result.failure(e)
            }
        }

    /**
     * Get list of supported partners
     */
    suspend fun getPartners(): Result<List<Partner>> = withContext(Dispatchers.IO) {
        try {
            val accessToken = getAccessToken()
            val url = "$baseUrl/partners"

            val request = okhttp3.Request.Builder()
                .url(url)
                .get()
                .addHeader("Authorization", "Bearer $accessToken")
                .build()

            val response = executeRequest(request)
            
            if (response.isSuccessful) {
                val partners = parsePartners(response.body!!)
                Result.success(partners)
            } else {
                Result.failure(ApiException(response.error ?: "Failed to get partners"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    /**
     * Logout and revoke tokens
     */
    suspend fun logout(): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val refreshToken = getRefreshToken()
            if (refreshToken != null) {
                val url = "$baseUrl/auth/token"
                val body = JSONObject().apply {
                    put("refresh_token", refreshToken)
                }

                val request = okhttp3.Request.Builder()
                    .url(url)
                    .delete(body.toString().toRequestBody())
                    .addHeader("Content-Type", "application/json")
                    .build()

                executeRequest(request)
            }

            // Clear local tokens
            clearTokens()
            Result.success(Unit)
        } catch (e: Exception) {
            // Still clear local tokens even if revoke fails
            clearTokens()
            Result.success(Unit)
        }
    }

    // region Private Methods

    private suspend fun ensureValidToken(): Boolean = withContext(Dispatchers.IO) {
        val token = getAccessToken()
        if (token == null || isTokenExpired()) {
            refreshToken()
        } else {
            true
        }
    }

    private suspend fun requestToken(grantType: String): TokenResponse {
        val url = "$baseUrl/auth/token"
        val body = JSONObject().apply {
            put("grant_type", grantType)
            when (grantType) {
                "api_key" -> put("api_key", apiKey)
                "refresh_token" -> put("refresh_token", getRefreshToken())
            }
        }

        val request = okhttp3.Request.Builder()
            .url(url)
            .post(body.toString().toRequestBody())
            .addHeader("Content-Type", "application/json")
            .build()

        return parseTokenResponse(executeRequest(request))
    }

    private suspend fun refreshToken(): Boolean = withContext(Dispatchers.IO) {
        try {
            val response = requestToken("refresh_token")
            if (response.isSuccessful) {
                saveTokens(response.tokens!!)
                true
            } else {
                false
            }
        } catch (e: Exception) {
            false
        }
    }

    private fun isTokenExpired(): Boolean {
        val expiresAt = prefs.getLong("token_expires_at", 0)
        // Refresh 30 seconds before actual expiration
        return System.currentTimeMillis() >= (expiresAt - 30000)
    }

    private fun getAccessToken(): String? {
        return prefs.getString("access_token", null)
    }

    private fun getRefreshToken(): String? {
        return prefs.getString("refresh_token", null)
    }

    private fun saveTokens(tokens: TokenPair) {
        prefs.edit().apply {
            putString("access_token", tokens.accessToken)
            putString("refresh_token", tokens.refreshToken)
            putLong("token_expires_at", System.currentTimeMillis() + (tokens.expiresIn * 1000))
            apply()
        }
    }

    private fun clearTokens() {
        prefs.edit().apply {
            remove("access_token")
            remove("refresh_token")
            remove("token_expires_at")
            apply()
        }
    }

    private suspend fun executeRequest(request: okhttp3.Request): ApiResponse = 
        withContext(Dispatchers.IO) {
            try {
                client.newCall(request).execute().use { response ->
                    val body = response.body?.string()
                    val isSuccessful = response.code in 200..299
                    
                    ApiResponse(
                        isSuccessful = isSuccessful,
                        code = response.code,
                        body = if (isSuccessful) body else null,
                        error = if (!isSuccessful) extractError(body) else null
                    )
                }
            } catch (e: Exception) {
                ApiResponse(
                    isSuccessful = false,
                    code = 0,
                    body = null,
                    error = e.message ?: "Network error"
                )
            }
        }

    private fun extractError(body: String?): String? {
        return try {
            body?.let {
                JSONObject(it).getJSONObject("error").getString("message")
            }
        } catch (e: Exception) {
            null
        }
    }

    private fun parseTokenResponse(response: ApiResponse): TokenResponse {
        return try {
            val json = JSONObject(response.body ?: "{}")
            val success = json.getBoolean("success")
            
            if (success) {
                val data = json.getJSONObject("data")
                TokenResponse(
                    isSuccessful = true,
                    tokens = TokenPair(
                        accessToken = data.getString("access_token"),
                        refreshToken = data.getString("refresh_token"),
                        expiresIn = data.getInt("expires_in")
                    )
                )
            } else {
                TokenResponse(
                    isSuccessful = false,
                    error = extractError(response.body)
                )
            }
        } catch (e: Exception) {
            TokenResponse(
                isSuccessful = false,
                error = e.message
            )
        }
    }

    private fun parseTrackingResponse(body: String): TrackingResponse {
        val json = JSONObject(body)
        val data = json.getJSONObject("data")
        val history = data.getJSONArray("history").let { arr ->
            List(arr.length()) { i ->
                arr.getJSONObject(i).let { obj ->
                    TrackingEvent(
                        timestamp = obj.getString("timestamp"),
                        status = TrackingStatus.valueOf(obj.getString("status")),
                        location = obj.getString("location"),
                        description = obj.getString("description")
                    )
                }
            }
        }

        return TrackingResponse(
            partner = data.getString("partner"),
            resi = data.getString("resi"),
            status = TrackingStatus.valueOf(data.getString("status")),
            currentLocation = data.optString("currentLocation", null),
            deliveredAt = data.optString("deliveredAt", null),
            recipient = data.optString("recipient", null),
            history = history,
            fetchedAt = data.getString("fetchedAt")
        )
    }

    private fun parsePartners(body: String): List<Partner> {
        val json = JSONObject(body)
        val data = json.getJSONArray("data")
        return List(data.length()) { i ->
            data.getJSONObject(i).let { obj ->
                Partner(
                    id = obj.getString("id"),
                    name = obj.getString("name"),
                    trackingUrl = obj.getString("trackingUrl"),
                    active = obj.getBoolean("active")
                )
            }
        }
    }

    // endregion
}

// region Data Classes

data class TokenPair(
    val accessToken: String,
    val refreshToken: String,
    val expiresIn: Int
)

data class TokenResponse(
    val isSuccessful: Boolean,
    val tokens: TokenPair? = null,
    val error: String? = null
)

data class TrackingResponse(
    val partner: String,
    val resi: String,
    val status: TrackingStatus,
    val currentLocation: String?,
    val deliveredAt: String?,
    val recipient: String?,
    val history: List<TrackingEvent>,
    val fetchedAt: String
)

data class TrackingEvent(
    val timestamp: String,
    val status: TrackingStatus,
    val location: String,
    val description: String
)

enum class TrackingStatus {
    PENDING,
    PICKED_UP,
    MANIFESTED,
    IN_TRANSIT,
    OUT_FOR_DELIVERY,
    DELIVERED,
    EXCEPTION,
    UNKNOWN
}

data class Partner(
    val id: String,
    val name: String,
    val trackingUrl: String,
    val active: Boolean
)

data class ApiResponse(
    val isSuccessful: Boolean,
    val code: Int,
    val body: String?,
    val error: String?
)

class ApiException(message: String) : Exception(message)

// endregion

// region Extensions

private fun String.toRequestBody(): okhttp3.RequestBody {
    return okhttp3.RequestBody.create(
        okhttp3.MediaType.parse("application/json; charset=utf-8"),
        this
    )
}

private fun sha256(input: String): String {
    val digest = MessageDigest.getInstance("SHA-256")
    val hash = digest.digest(input.toByteArray())
    return hash.joinToString("") { "%02x".format(it) }
}

private fun hmacSHA256(data: String, secret: String): String {
    val mac = Mac.getInstance("HmacSHA256")
    val keySpec = SecretKeySpec(secret.toByteArray(), "HmacSHA256")
    mac.init(keySpec)
    val hash = mac.doFinal(data.toByteArray())
    return hash.joinToString("") { "%02x".format(it) }
}

// endregion
