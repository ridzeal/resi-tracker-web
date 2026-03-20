# Resi Tracker API Documentation

## Base URL

```
Development: http://localhost:3000/api/v1
Production: https://resitracker.zealhaven.net/api/v1
```

## Authentication

The API supports multiple authentication methods:

### 1. API Key + HMAC Signature (Recommended for Mobile)

```http
X-API-Key: rsk_android_xxx
X-Request-Signature: <hmac-sha256-signature>
X-Request-Timestamp: <unix-timestamp-ms>
X-Request-Nonce: <random-string>
```

### 2. JWT Bearer Token

```http
Authorization: Bearer <jwt-token>
```

## Rate Limits

| Tier | Requests/Min | Requests/Hour | Burst |
|------|-------------|---------------|-------|
| Free | 10 | 100 | 5 |
| Basic | 30 | 500 | 15 |
| Premium | 100 | 2,000 | 50 |
| Enterprise | 500 | 10,000 | 200 |

Rate limit headers are included in all responses:
```http
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1703123456
```

---

## Endpoints

### Authentication

#### POST /auth/token

Exchange API key for JWT tokens.

**Request:**
```json
{
  "grant_type": "api_key",
  "api_key": "rsk_android_xxx"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expires_in": 900,
    "token_type": "Bearer"
  },
  "meta": {
    "platform": "android",
    "tier": "basic"
  }
}
```

#### POST /auth/token (Refresh)

Refresh expired access token.

**Request:**
```json
{
  "grant_type": "refresh_token",
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expires_in": 900,
    "token_type": "Bearer"
  }
}
```

#### DELETE /auth/token

Revoke tokens (logout).

**Request:**
```json
{
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Response:**
```json
{
  "success": true,
  "message": "Tokens revoked successfully"
}
```

#### GET /auth/token/verify

Verify token validity.

**Headers:**
```http
Authorization: Bearer <jwt-token>
```

**Response:**
```json
{
  "success": true,
  "payload": {
    "apiKey": "rsk_android_xxx",
    "platform": "android",
    "tier": "basic",
    "permissions": ["track:read", "partners:read"]
  }
}
```

---

### Tracking

#### POST /track

Track a shipment.

**Authentication:** Required (API Key + Signature OR JWT)

**Request:**
```json
{
  "partner": "tiki",
  "resi": "660104047680"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "partner": "tiki",
    "resi": "660104047680",
    "status": "DELIVERED",
    "currentLocation": "TANGERANG",
    "deliveredAt": "2026-03-20T08:56:00Z",
    "recipient": "BPK REZA",
    "history": [
      {
        "timestamp": "2026-03-20T08:56:00Z",
        "status": "DELIVERED",
        "location": "PARIS SQUARE [TANGERANG]",
        "description": "Success / [M] RECEIVED BY : FANIA (OTHER)"
      },
      {
        "timestamp": "2026-03-20T07:54:00Z",
        "status": "OUT_FOR_DELIVERY",
        "location": "PARIS SQUARE [TANGERANG]",
        "description": "With Delivery Courier"
      }
    ]
  },
  "cached": false,
  "fetchedAt": "2026-03-20T10:00:00Z",
  "meta": {
    "requestId": "uuid-here",
    "authenticated": true,
    "platform": "android",
    "tier": "basic"
  }
}
```

**Error Responses:**

404 - Tracking not found:
```json
{
  "success": false,
  "error": {
    "code": "TRACKING_NOT_FOUND",
    "message": "Tracking number not found"
  }
}
```

429 - Rate limited:
```json
{
  "success": false,
  "error": {
    "code": "RATE_LIMITED",
    "message": "Too many requests",
    "retryAfter": 60
  }
}
```

#### GET /track

Get API status (public endpoint).

**Response:**
```json
{
  "success": true,
  "message": "Track API is running",
  "supportedPartners": ["tiki"],
  "version": "v1",
  "documentation": "https://resitracker.zealhaven.net/docs"
}
```

---

### Partners

#### GET /partners

Get list of supported logistic partners.

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "tiki",
      "name": "TIKI",
      "trackingUrl": "https://tiki.id/id/track",
      "active": true
    }
  ]
}
```

---

## Request Signing (HMAC)

To prevent tampering and replay attacks, mobile app requests should be signed.

### Signature Generation

```
signature = HMAC-SHA256(
  method:path:timestamp:nonce:bodyHash,
  secret
)
```

Where:
- `method`: HTTP method (GET, POST, etc.)
- `path`: Request path (/api/v1/track)
- `timestamp`: Unix timestamp in milliseconds
- `nonce`: Random string (UUID recommended)
- `bodyHash`: SHA256 hash of request body
- `secret`: API secret key

### Example (Kotlin)

```kotlin
fun generateSignature(
    method: String,
    path: String,
    body: String,
    secret: String
): String {
    val timestamp = System.currentTimeMillis().toString()
    val nonce = UUID.randomUUID().toString()
    val bodyHash = sha256(body)
    
    val signatureString = "$method:$path:$timestamp:$nonce:$bodyHash"
    return hmacSHA256(signatureString, secret)
}
```

### Headers Required

```http
X-API-Key: rsk_android_xxx
X-Request-Signature: <generated-signature>
X-Request-Timestamp: <current-timestamp-ms>
X-Request-Nonce: <unique-nonce>
```

---

## Status Codes

| Code | Status | Description |
|------|--------|-------------|
| 200 | OK | Success |
| 400 | Bad Request | Invalid input |
| 401 | Unauthorized | Invalid API key or token |
| 403 | Forbidden | Insufficient permissions |
| 404 | Not Found | Tracking not found |
| 429 | Too Many Requests | Rate limit exceeded |
| 500 | Internal Server Error | Server error |

---

## Error Codes

| Code | Description |
|------|-------------|
| `INVALID_API_KEY` | API key is invalid or revoked |
| `INVALID_TOKEN` | JWT token is invalid or expired |
| `INVALID_SIGNATURE` | Request signature verification failed |
| `INVALID_GRANT_TYPE` | Invalid OAuth grant type |
| `TRACKING_NOT_FOUND` | Tracking number not found |
| `RATE_LIMITED` | Too many requests |
| `INSUFFICIENT_PERMISSIONS` | Missing required permissions |
| `VALIDATION_ERROR` | Request validation failed |
| `INTERNAL_ERROR` | Unexpected server error |

---

## Security Best Practices

1. **Never expose API secrets in client code** - Store secrets securely (Android Keystore, iOS Keychain)
2. **Use HTTPS in production** - All requests must be encrypted
3. **Implement token refresh** - Don't wait for tokens to expire
4. **Validate certificates** - Implement certificate pinning for mobile apps
5. **Monitor rate limits** - Handle 429 responses gracefully
6. **Log out on app uninstall** - Revoke tokens when app is removed

---

## Sample cURL Commands

### Get Token
```bash
curl -X POST http://localhost:3000/api/v1/auth/token \
  -H "Content-Type: application/json" \
  -d '{"grant_type":"api_key","api_key":"rsk_android_dev"}'
```

### Track Shipment (with JWT)
```bash
curl -X POST http://localhost:3000/api/v1/track \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"partner":"tiki","resi":"660104047680"}'
```

### Track Shipment (with API Key + Signature)
```bash
curl -X POST http://localhost:3000/api/v1/track \
  -H "Content-Type: application/json" \
  -H "X-API-Key: rsk_android_dev" \
  -H "X-Request-Signature: <signature>" \
  -H "X-Request-Timestamp: <timestamp>" \
  -H "X-Request-Nonce: <nonce>" \
  -d '{"partner":"tiki","resi":"660104047680"}'
```

---

## Support

For API support, contact: api-support@resitracker.com
