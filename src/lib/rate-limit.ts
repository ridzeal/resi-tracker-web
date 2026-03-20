export interface RateLimitTier {
  requestsPerMinute: number;
  requestsPerHour: number;
  burst: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetTime: number;
  retryAfter?: number;
}

const RATE_LIMIT_TIERS: Record<string, RateLimitTier> = {
  free: {
    requestsPerMinute: 10,
    requestsPerHour: 100,
    burst: 5,
  },
  basic: {
    requestsPerMinute: 30,
    requestsPerHour: 500,
    burst: 15,
  },
  premium: {
    requestsPerMinute: 100,
    requestsPerHour: 2000,
    burst: 50,
  },
  enterprise: {
    requestsPerMinute: 500,
    requestsPerHour: 10000,
    burst: 200,
  },
};

// In-memory rate limit store (use Redis in production)
const rateLimitStore = new Map<string, { count: number; resetTime: number; burst: number }>();

export async function checkRateLimit(
  identifier: string,
  tier: string = 'free'
): Promise<RateLimitResult> {
  const tierLimits = RATE_LIMIT_TIERS[tier] || RATE_LIMIT_TIERS.free;
  const now = Date.now();
  const windowMs = 60 * 1000; // 1 minute window
  const resetTime = Math.ceil(now / windowMs) * windowMs;

  const key = `rate_limit:${identifier}`;
  const stored = rateLimitStore.get(key);

  if (!stored || now >= stored.resetTime) {
    // New window
    rateLimitStore.set(key, {
      count: 1,
      resetTime,
      burst: tierLimits.burst,
    });

    return {
      allowed: true,
      limit: tierLimits.requestsPerMinute,
      remaining: tierLimits.requestsPerMinute - 1,
      resetTime: Math.floor(resetTime / 1000),
    };
  }

  // Check burst limit
  if (stored.count >= tierLimits.burst) {
    const retryAfter = Math.ceil((stored.resetTime - now) / 1000);
    return {
      allowed: false,
      limit: tierLimits.requestsPerMinute,
      remaining: 0,
      resetTime: Math.floor(stored.resetTime / 1000),
      retryAfter,
    };
  }

  // Increment counter
  stored.count++;
  rateLimitStore.set(key, stored);

  return {
    allowed: true,
    limit: tierLimits.requestsPerMinute,
    remaining: Math.max(0, tierLimits.requestsPerMinute - stored.count),
    resetTime: Math.floor(stored.resetTime / 1000),
  };
}

export function getRateLimitTier(tier: string): RateLimitTier {
  return RATE_LIMIT_TIERS[tier] || RATE_LIMIT_TIERS.free;
}

// Cleanup old entries (run periodically)
export function cleanupRateLimitStore() {
  const now = Date.now();
  rateLimitStore.forEach((value, key) => {
    if (now >= value.resetTime) {
      rateLimitStore.delete(key);
    }
  });
}

// Cleanup every 5 minutes
setInterval(cleanupRateLimitStore, 5 * 60 * 1000);
