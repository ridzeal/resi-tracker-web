# ResiTracker API Security Architecture

## Overview

This document describes the security architecture for the ResiTracker API, designed to securely expose tracking services to both web and mobile (Android/iOS) clients.

## Security Principles

1. **Defense in Depth**: Multiple layers of security controls
2. **Zero Trust**: Never trust, always verify
3. **Least Privilege**: Grant minimum necessary permissions
4. **Secure by Default**: Safe defaults, explicit opt-in for risky features

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLIENTS                                         │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐                  │
│  │   Android    │    │     iOS      │    │   Web App    │                  │
│  │     App      │    │     App      │    │  (Next.js)   │                  │
│  └──────┬───────┘    └──────┬───────┘    └──────┬───────┘                  │
│         │                   │                   │                           │
│         │  API Key + HMAC   │  API Key + HMAC   │  JWT (optional)          │
│         │  Request Signing  │  Request Signing  │                          │
│         └───────────────────┼───────────────────┘                           │
│                             │                                               │
│                    ┌────────▼────────┐                                      │
│                    │   API Gateway   │                                      │
│                    │   (Middleware)  │                                      │
│                    └────────┬────────┘                                      │
└─────────────────────────────┼───────────────────────────────────────────────┘
                              │
         ┌────────────────────┼────────────────────┐
         │                    │                    │
         ▼                    ▼                    ▼
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│ 1. CORS Check   │  │ 2. Auth Check   │  │ 3. Rate Limit   │
│ - Origin verify │  │ - API Key       │  │ - Sliding window│
│ - Preflight     │  │ - JWT Token     │  │ - Per-tier      │
│ - Headers       │  │ - Signature     │  │ - Burst control │
└────────┬────────┘  └────────┬────────┘  └────────┬────────┘
         │                    │                    │
         └────────────────────┼────────────────────┘
                              │
                              ▼
                    ┌─────────────────┐
                    │ 4. Validation   │
                    │ - Zod schema    │
                    │ - Input sanit.  │
                    │ - Type check    │
                    └────────┬────────┘
                             │
                             ▼
                    ┌─────────────────┐
                    │ 5. API Handler  │
                    │ - Business logic│
                    │ - Scraper pool  │
                    │ - Response      │
                    └────────┬────────┘
                             │
         ┌───────────────────┼───────────────────┐
         │                   │                   │
         ▼                   ▼                   ▼
┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐
│ Security Headers│ │ Rate Limit Hdrs │ │ CORS Headers    │
│ - HSTS          │ │ - Limit         │ │ - ACAO          │
│ - X-Frame       │ │ - Remaining     │ │ - ACAM          │
│ - XSS Protect   │ │ - Reset         │ │ - ACAH          │
└─────────────────┘ └─────────────────┘ └─────────────────┘
```

## Authentication Flow

### Mobile App Authentication

```
┌──────────┐                              ┌──────────┐
│  Mobile  │                              │   API    │
│   App    │                              │  Server  │
└────┬─────┘                              └────┬─────┘
     │                                        │
     │  1. Initialize with API Key            │
     │  (stored in Android Keystore)          │
     │───────────────────────────────────────>│
     │                                        │
     │  2. Validate API Key                   │
     │     Check permissions                  │
     │     Generate JWT pair                  │
     │<───────────────────────────────────────│
     │                                        │
     │  3. Store tokens securely              │
     │     (EncryptedSharedPreferences)        │
     │                                        │
     │  4. Subsequent requests with JWT       │
     │     + Request Signature                │
     │───────────────────────────────────────>│
     │                                        │
     │  5. Verify signature                   │
     │     Validate JWT                       │
     │     Check rate limit                   │
     │     Process request                    │
     │<───────────────────────────────────────│
     │                                        │
     │  6. Token near expiry                  │
     │     Auto-refresh with refresh token    │
     │───────────────────────────────────────>│
     │                                        │
```

### Web App Authentication

```
┌──────────┐                              ┌──────────┐
│   Web    │                              │   API    │
│  Client  │                              │  Server  │
└────┬─────┘                              └────┬─────┘
     │                                        │
     │  1. Optional: JWT from session         │
     │───────────────────────────────────────>│
     │                                        │
     │  2. Validate JWT or                    │
     │     Apply IP rate limiting             │
     │<───────────────────────────────────────│
     │                                        │
```

## Security Layers

### Layer 1: Network Security

- **HTTPS Only**: All traffic encrypted with TLS 1.3
- **HSTS**: Strict-Transport-Security header enforced
- **Certificate Pinning**: Recommended for mobile apps (production)

### Layer 2: Authentication

#### API Key Management

```typescript
// API Key format: rsk_{platform}_{32-char-hex}
// Example: rsk_android_a1b2c3d4e5f6...

interface ApiKeyRecord {
  id: string;           // UUID
  key: string;          // Hashed (SHA-256)
  appId: string;        // e.g., "com.resitracker.android"
  platform: 'android' | 'ios' | 'web';
  permissions: ApiPermission[];
  rateLimitTier: RateLimitTier;
  expiresAt?: Date;
  isActive: boolean;
}
```

#### JWT Token Structure

```typescript
interface JwtPayload {
  sub: string;          // API key ID (subject)
  appId: string;        // Application identifier
  platform: string;     // Client platform
  tier: string;         // Rate limit tier
  permissions: string[];// Granted permissions
  iat: number;          // Issued at (timestamp)
  exp: number;          // Expiration (timestamp)
  jti: string;          // JWT ID (for revocation)
}
```

### Layer 3: Request Signing

Prevents request tampering and replay attacks:

```
Signature = HMAC-SHA256(
  method:path:timestamp:nonce:bodyHash,
  apiSecret
)
```

**Security Properties:**
- **Integrity**: Any modification invalidates signature
- **Authenticity**: Only parties with secret can generate valid signature
- **Replay Protection**: Timestamp + Nonce prevent replay

### Layer 4: Rate Limiting

Sliding window rate limiting with burst control:

```typescript
const RATE_LIMIT_CONFIG = {
  free:      { perMinute: 10,   perHour: 100,    perDay: 500,    burstLimit: 5 },
  basic:     { perMinute: 30,   perHour: 500,    perDay: 5000,   burstLimit: 15 },
  premium:   { perMinute: 100,  perHour: 2000,   perDay: 20000,  burstLimit: 50 },
  enterprise:{ perMinute: 500,  perHour: 10000,  perDay: 100000, burstLimit: 200 },
};
```

**Implementation:**
- Redis-based counters (production)
- In-memory fallback (development)
- Per-key and per-IP limiting

### Layer 5: Input Validation

Zod schema validation for all inputs:

```typescript
const trackingSchema = z.object({
  partner: z.string().min(1, 'Partner is required'),
  resi: z.string()
    .min(1, 'Resi number is required')
    .regex(/^[\w-]+$/, 'Invalid resi format'),
  cached: z.boolean().optional().default(true),
});
```

### Layer 6: Response Security

Security headers on all responses:

```http
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
X-XSS-Protection: 1; mode=block
Strict-Transport-Security: max-age=31536000; includeSubDomains
Content-Security-Policy: default-src 'none'
```

## Threat Model

### Threats Mitigated

| Threat | Mitigation |
|--------|------------|
| API Key Theft | Keys hashed, stored in Android Keystore/iOS Keychain |
| Request Tampering | HMAC signature verification |
| Replay Attacks | Timestamp + Nonce validation |
| DDoS | Rate limiting with burst control |
| Man-in-the-Middle | HTTPS, certificate pinning |
| Credential Stuffing | Rate limiting, API key rotation |
| Privilege Escalation | Permission checks on every request |
| Data Leakage | CORS, security headers |

### Threats Requiring Additional Measures

| Threat | Recommended Mitigation |
|--------|----------------------|
| App Reverse Engineering | Code obfuscation, root/jailbreak detection |
| API Key Extraction | Backend proxy, dynamic key provisioning |
| Automated Scraping | CAPTCHA, behavioral analysis |
| Account Takeover | 2FA, device fingerprinting |

## Mobile Security Best Practices

### Android

1. **Secure Storage**
   ```kotlin
   // Use EncryptedSharedPreferences
   val masterKey = MasterKey.Builder(context)
       .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
       .build()
   
   val securePrefs = EncryptedSharedPreferences.create(
       context, "secure_prefs", masterKey,
       PrefKeyEncryptionScheme.AES256_SIV,
       PrefValueEncryptionScheme.AES256_GCM
   )
   ```

2. **Network Security**
   ```xml
   <!-- network_security_config.xml -->
   <network-security-config>
       <base-config cleartextTrafficPermitted="false" />
       <domain-config>
           <domain includeSubdomains="true">resitracker.zealhaven.net</domain>
           <pin-set expiration="2025-01-01">
               <pin digest="SHA-256">BASE64_HASH</pin>
           </pin-set>
       </domain-config>
   </network-security-config>
   ```

3. **ProGuard Rules**
   ```proguard
   # Keep API client classes
   -keep class com.resitracker.android.data.api.** { *; }
   -keepclassmembers class com.resitracker.android.data.api.** { *; }
   ```

### iOS

1. **Secure Storage**
   ```swift
   // Use Keychain
   let query: [String: Any] = [
       kSecClass as String: kSecClassGenericPassword,
       kSecAttrAccount as String: "api_token",
       kSecValueData as String: tokenData
   ]
   SecItemAdd(query as CFDictionary, nil)
   ```

2. **App Transport Security**
   ```xml
   <!-- Info.plist -->
   <key>NSAppTransportSecurity</key>
   <dict>
       <key>NSAllowsArbitraryLoads</key>
       <false/>
   </dict>
   ```

## Production Checklist

### Before Deployment

- [ ] Generate secure random secrets (JWT, API)
- [ ] Configure Redis for rate limiting
- [ ] Set up CORS for production domains
- [ ] Enable HTTPS with valid certificate
- [ ] Configure HSTS headers
- [ ] Set up monitoring and alerting
- [ ] Create API keys for mobile apps
- [ ] Document API endpoints and rate limits

### Ongoing Operations

- [ ] Monitor rate limit violations
- [ ] Review authentication failures
- [ ] Rotate API keys periodically
- [ ] Update certificate pins before expiry
- [ ] Audit API key usage and permissions
- [ ] Review and update security headers

## Incident Response

### API Key Compromise

1. Identify compromised key
2. Revoke key immediately (`revokeTokens()`)
3. Issue new key to legitimate app
4. Investigate breach vector
5. Update app with new key (OTA or app update)

### Rate Limit Abuse

1. Identify abuse pattern
2. Temporarily lower rate limits for offender
3. Block IP if necessary
4. Contact app developer if legitimate traffic

### Signature Verification Failures

1. Check for clock skew issues
2. Verify API secret hasn't changed
3. Check for MITM attack indicators
4. Review app version for bugs

## Compliance Considerations

- **GDPR**: No PII stored in API keys or tokens
- **OWASP Mobile Top 10**: Addressed M1-M10
- **PCI DSS**: Not applicable (no payment data)

## Future Enhancements

1. **OAuth 2.0**: For user-level authentication
2. **API Gateway**: Dedicated gateway service (Kong, AWS API Gateway)
3. **WAF**: Web Application Firewall integration
4. **Device Attestation**: Play Integrity API / App Attest
5. **Behavioral Analysis**: Anomaly detection for abuse

## References

- [OWASP API Security Top 10](https://owasp.org/www-project-api-security/)
- [OWASP Mobile Security Testing Guide](https://owasp.org/www-project-mobile-security-testing-guide/)
- [RFC 7519 - JSON Web Token (JWT)](https://tools.ietf.org/html/rfc7519)
- [Android Security Best Practices](https://developer.android.com/topic/security/best-practices)
