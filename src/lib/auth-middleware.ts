import { NextRequest } from 'next/server';
import { verifyJwtToken } from './jwt';
import { verifyRequestSignature } from './request-signing';
import { getApiKeyRecord } from './api-key';
import { checkRateLimit, type RateLimitResult } from './rate-limit';
import type { JWTPayload } from './jwt-types';

export interface AuthContext {
  isAuthenticated: boolean;
  apiKey?: string;
  apiKeyRecord?: {
    id: string;
    platform: string;
    tier: string;
  };
  jwtPayload?: JWTPayload;
  tier: string;
  rateLimit: RateLimitResult;
}

export interface AuthOptions {
  requiredPermissions?: string[];
  requireSignature?: boolean;
  allowTokenAuth?: boolean;
}

export interface AuthResult {
  success: boolean;
  context?: AuthContext;
  response?: Response;
}

export async function authenticateRequest(
  request: NextRequest,
  options: AuthOptions = {}
): Promise<AuthResult> {
  const {
    requiredPermissions = [],
    requireSignature = false,
    allowTokenAuth = true,
  } = options;

  const url = new URL(request.url);
  const isPublicEndpoint = url.pathname === '/api/v1/track' && request.method === 'GET';

  // Get authorization header
  const authHeader = request.headers.get('authorization');
  const apiKey = request.headers.get('x-api-key');

  let context: Partial<AuthContext> = {
    isAuthenticated: false,
    tier: 'free',
  };

  // Try JWT token authentication first
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    const jwtResult = await verifyJwtToken(token);

    if (jwtResult.valid && jwtResult.payload) {
      context.isAuthenticated = true;
      context.jwtPayload = jwtResult.payload;
      context.apiKey = jwtResult.payload.apiKey;
      context.tier = jwtResult.payload.tier || 'basic';

      // Check permissions
      if (requiredPermissions.length > 0) {
        const hasPermission = requiredPermissions.every((perm) =>
          jwtResult.payload?.permissions?.includes(perm)
        );
        if (!hasPermission) {
          return {
            success: false,
            response: new Response(
              JSON.stringify({
                success: false,
                error: {
                  code: 'INSUFFICIENT_PERMISSIONS',
                  message: 'Missing required permissions',
                },
              }),
              { status: 403, headers: { 'Content-Type': 'application/json' } }
            ),
          };
        }
      }
    } else if (!allowTokenAuth && !isPublicEndpoint) {
      return {
        success: false,
        response: new Response(
          JSON.stringify({
            success: false,
            error: {
              code: 'INVALID_TOKEN',
              message: 'Invalid or expired token',
            },
          }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        ),
      };
    }
  }

  // Try API key authentication
  if (apiKey) {
    const apiKeyRecord = await getApiKeyRecord(apiKey);
    if (!apiKeyRecord) {
      return {
        success: false,
        response: new Response(
          JSON.stringify({
            success: false,
            error: {
              code: 'INVALID_API_KEY',
              message: 'Invalid API key',
            },
          }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        ),
      };
    }

    context.isAuthenticated = true;
    context.apiKey = apiKey;
    context.apiKeyRecord = apiKeyRecord;
    context.tier = apiKeyRecord.tier;

    // Verify request signature if required
    if (requireSignature) {
      const signatureValid = await verifyRequestSignature(request, apiKeyRecord.secret);
      if (!signatureValid) {
        return {
          success: false,
          response: new Response(
            JSON.stringify({
              success: false,
              error: {
                code: 'INVALID_SIGNATURE',
                message: 'Request signature verification failed',
              },
            }),
            { status: 401, headers: { 'Content-Type': 'application/json' } }
          ),
        };
      }
    }
  }

  // For public endpoints, allow unauthenticated access
  if (!context.isAuthenticated && isPublicEndpoint) {
    context.isAuthenticated = false;
    context.tier = 'free';
  }

  // Check rate limit
  const identifier = context.apiKey || request.headers.get('x-forwarded-for') || 'unknown';
  const rateLimit = await checkRateLimit(identifier, context.tier!);

  if (!rateLimit.allowed) {
    return {
      success: false,
      response: new Response(
        JSON.stringify({
          success: false,
          error: {
            code: 'RATE_LIMITED',
            message: 'Too many requests',
            retryAfter: rateLimit.retryAfter,
          },
        }),
        {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'X-RateLimit-Limit': rateLimit.limit.toString(),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': rateLimit.resetTime.toString(),
          },
        }
      ),
    };
  }

  context.rateLimit = rateLimit;

  return {
    success: true,
    context: context as AuthContext,
  };
}

export function addSecurityHeaders(response: Response): Response {
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set(
    'Strict-Transport-Security',
    'max-age=31536000; includeSubDomains'
  );
  response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');
  response.headers.set('Pragma', 'no-cache');
  return response;
}

export function addRateLimitHeaders(
  response: Response,
  rateLimit: RateLimitResult
): Response {
  response.headers.set('X-RateLimit-Limit', rateLimit.limit.toString());
  response.headers.set('X-RateLimit-Remaining', rateLimit.remaining.toString());
  response.headers.set('X-RateLimit-Reset', rateLimit.resetTime.toString());
  return response;
}
