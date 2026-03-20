# Android Integration Guide

## Setup

### 1. Add Dependencies

Add these to your app's `build.gradle`:

```gradle
dependencies {
    // OkHttp for HTTP client
    implementation 'com.squareup.okhttp3:okhttp:4.12.0'
    
    // Kotlin coroutines
    implementation 'org.jetbrains.kotlinx:kotlinx-coroutines-android:1.7.3'
    
    // AndroidX Security (for EncryptedSharedPreferences)
    implementation 'androidx.security:security-crypto:1.1.0-alpha06'
    
    // JSON parsing (optional, already in Android)
    implementation 'org.json:json:20231013'
}
```

### 2. Add Permissions

In `AndroidManifest.xml`:

```xml
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
```

### 3. Configure ProGuard (if using)

In `proguard-rules.pro`:

```proguard
# Keep API client classes
-keep class com.resitracker.api.** { *; }

# Keep OkHttp
-dontwarn okhttp3.**
-keep class okhttp3.** { *; }
```

### 4. Store API Credentials Securely

**Option A: Build Config (Recommended for development)**

In `build.gradle`:

```gradle
android {
    defaultConfig {
        buildConfigField "String", "API_KEY", "\"rsk_android_dev\""
        buildConfigField "String", "API_SECRET", "\"your-secret-key\""
    }
}
```

**Option B: Environment Variables (Recommended for production)**

Use Android Keystore or environment-specific configuration files.

---

## Usage

### 1. Initialize API Client

In your Application class or MainActivity:

```kotlin
class MyApplication : Application() {
    lateinit var apiClient: ResiTrackerApiClient
        private set

    override fun onCreate() {
        super.onCreate()
        
        apiClient = ResiTrackerApiClient(
            context = this,
            apiKey = BuildConfig.API_KEY,
            apiSecret = BuildConfig.API_SECRET,
            baseUrl = if (BuildConfig.DEBUG) 
                "http://localhost:3000/api/v1" 
            else 
                "https://resitracker.zealhaven.net/api/v1",
            appVersion = BuildConfig.VERSION_NAME
        )
        
        // Initialize tokens on first launch
        lifecycleScope.launch {
            apiClient.initialize()
        }
    }
}
```

### 2. Track a Shipment

```kotlin
class TrackingViewModel : ViewModel() {
    private val apiClient = (application as MyApplication).apiClient
    
    private val _trackingResult = MutableLiveData<Result<TrackingResponse>>()
    val trackingResult: LiveData<Result<TrackingResponse>> = _trackingResult
    
    fun trackShipment(partner: String, resi: String) {
        viewModelScope.launch {
            val result = apiClient.trackShipment(partner, resi)
            _trackingResult.value = result
        }
    }
}

// In your Activity/Fragment
viewModel.trackShipment("tiki", "660104047680")

viewModel.trackingResult.observe(this) { result ->
    result.onSuccess { response ->
        // Display tracking info
        println("Status: ${response.status}")
        println("History: ${response.history.size} events")
        
        response.history.forEach { event ->
            println("${event.timestamp}: ${event.description}")
        }
    }
    
    result.onFailure { error ->
        // Show error
        Toast.makeText(this, error.message, Toast.LENGTH_SHORT).show()
    }
}
```

### 3. Get Available Partners

```kotlin
viewModelScope.launch {
    val result = apiClient.getPartners()
    result.onSuccess { partners ->
        // Populate dropdown
        partnerDropdown.setItems(partners.map { it.name })
    }
}
```

### 4. Logout

```kotlin
viewModelScope.launch {
    apiClient.logout()
    // Navigate to login screen
}
```

---

## Error Handling

### Network Errors

```kotlin
when {
    error is ApiException -> {
        // API-specific error
        showError(error.message)
    }
    error is java.net.UnknownHostException -> {
        // No internet connection
        showError("No internet connection")
    }
    error is java.net.SocketTimeoutException -> {
        // Request timeout
        showError("Request timed out")
    }
    else -> {
        // Generic error
        showError("Something went wrong")
    }
}
```

### Rate Limiting

```kotlin
result.onFailure { error ->
    if (error is ApiException && error.message?.contains("Too many requests") == true) {
        // Wait and retry
        lifecycleScope.launch {
            delay(60000) // Wait 1 minute
            trackShipment(partner, resi)
        }
    }
}
```

---

## Best Practices

### 1. Token Management

The API client automatically handles token refresh. Tokens are stored securely in EncryptedSharedPreferences.

```kotlin
// Tokens are automatically refreshed when expired
// Just call trackShipment and it will handle authentication
val result = apiClient.trackShipment("tiki", "1234567890")
```

### 2. Coroutines

Always use coroutines for API calls:

```kotlin
// Good
viewModelScope.launch {
    val result = apiClient.trackShipment(partner, resi)
}

// Bad - Don't block main thread
val result = runBlocking { 
    apiClient.trackShipment(partner, resi) 
}
```

### 3. Error Messages

Show user-friendly error messages:

```kotlin
fun getErrorMessage(error: Throwable): String {
    return when {
        error is ApiException -> when {
            error.message?.contains("not found") == true -> 
                "Tracking number not found"
            error.message?.contains("Too many requests") == true -> 
                "Please wait a moment before trying again"
            else -> error.message ?: "Unknown error"
        }
        error is java.net.UnknownHostException -> 
            "Please check your internet connection"
        else -> "Unable to connect. Please try again."
    }
}
```

### 4. Loading States

Show loading indicators during API calls:

```kotlin
val isLoading = MutableLiveData<Boolean>()

fun trackShipment(partner: String, resi: String) {
    isLoading.value = true
    
    viewModelScope.launch {
        try {
            val result = apiClient.trackShipment(partner, resi)
            _trackingResult.value = result
        } finally {
            isLoading.value = false
        }
    }
}
```

---

## Sample UI Implementation

### Compose Example

```kotlin
@Composable
fun TrackingScreen(viewModel: TrackingViewModel = viewModel()) {
    var resi by remember { mutableStateOf("") }
    var selectedPartner by remember { mutableStateOf("tiki") }
    
    viewModel.trackingResult.observeAsState().value?.let { result ->
        result.onSuccess { response ->
            TrackingResultDisplay(response)
        }
        result.onFailure { error ->
            ErrorDisplay(error.message)
        }
    }
    
    Column {
        // Partner dropdown
        ExposedDropdownMenuBox(
            expanded = expanded,
            onExpandedChange = { expanded = !expanded }
        ) {
            // Partner options
        }
        
        // Resi input
        OutlinedTextField(
            value = resi,
            onValueChange = { resi = it },
            label = { Text("Tracking Number") }
        )
        
        // Track button
        Button(
            onClick = { viewModel.trackShipment(selectedPartner, resi) },
            enabled = resi.isNotBlank()
        ) {
            Text("Track Package")
        }
    }
}
```

---

## Testing

### Unit Test Example

```kotlin
@Test
fun trackShipment_success() = runTest {
    val apiClient = ResiTrackerApiClient(
        context = testContext,
        apiKey = "test_key",
        apiSecret = "test_secret"
    )
    
    val result = apiClient.trackShipment("tiki", "660104047680")
    
    assertTrue(result.isSuccess)
    assertEquals("DELIVERED", result.getOrNull()?.status)
}
```

---

## Troubleshooting

### Issue: "Invalid API Key"

**Solution:**
- Check that API key is correct
- Ensure API key is activated
- Check for extra whitespace in the key

### Issue: "Token Expired"

**Solution:**
- Call `apiClient.initialize()` on app startup
- The client automatically refreshes tokens, but initial token might be expired

### Issue: "Network Error"

**Solution:**
- Check internet permission in manifest
- Verify base URL is correct
- Check for SSL/TLS issues in production

---

## Security Checklist

- [ ] Store API credentials securely (not in plain text)
- [ ] Use HTTPS in production
- [ ] Implement certificate pinning (recommended)
- [ ] Clear tokens on logout
- [ ] Handle token expiration gracefully
- [ ] Don't log sensitive information
- [ ] Validate all user inputs
- [ ] Implement proper error handling

---

## Next Steps

1. **Implement Certificate Pinning** - Prevent man-in-the-middle attacks
2. **Add Offline Support** - Cache tracking results locally
3. **Push Notifications** - Notify users of status changes
4. **Deep Linking** - Open tracking from notifications
5. **Analytics** - Track API usage and errors

For more information, see the [API Documentation](../API_DOCUMENTATION.md).
