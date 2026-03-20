# Quick Reference - Mobile API Integration

## 🔑 API Keys (Development)

```
Android: rsk_android_dev
iOS: rsk_ios_dev  
Web: rsk_web_dev
Secret: dev-api-secret-change-in-production
```

## 🚀 Quick Start

### 1. Get JWT Token
```bash
curl -X POST http://localhost:3000/api/v1/auth/token \
  -H "Content-Type: application/json" \
  -d '{"grant_type":"api_key","api_key":"rsk_android_dev"}'
```

### 2. Track Package
```bash
curl -X POST http://localhost:3000/api/v1/track \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{"partner":"tiki","resi":"660104047680"}'
```

## 📱 Android Code Snippet

```kotlin
// Initialize
val apiClient = ResiTrackerApiClient(
    context = this,
    apiKey = BuildConfig.API_KEY,
    apiSecret = BuildConfig.API_SECRET
)
apiClient.initialize()

// Track
val result = apiClient.trackShipment("tiki", "660104047680")
```

## 🔐 Request Signing

```
Signature = HMAC-SHA256(method:path:timestamp:nonce:bodyHash, secret)
```

Headers:
```http
X-API-Key: rsk_android_dev
X-Request-Signature: <signature>
X-Request-Timestamp: 1703123456789
X-Request-Nonce: uuid-here
```

## 📊 Rate Limits

| Tier | Req/Min | Req/Hour |
|------|---------|----------|
| Free | 10 | 100 |
| Basic | 30 | 500 |
| Premium | 100 | 2,000 |

## ⚠️ Error Codes

- `INVALID_API_KEY` - Bad API key
- `INVALID_TOKEN` - JWT expired/invalid
- `INVALID_SIGNATURE` - HMAC verification failed
- `TRACKING_NOT_FOUND` - Resi not found
- `RATE_LIMITED` - Too many requests

## 📚 Documentation

- Full API Docs: `docs/API_DOCUMENTATION.md`
- Android Guide: `docs/android-client/INTEGRATION_GUIDE.md`
- Security: `docs/IMPLEMENTATION_SUMMARY.md`
