import { NextRequest, NextResponse } from 'next/server';
import { BrowserPool, TikiScraper } from '@/scraper';
import { trackingSchema } from '@/lib/validators';
import { getPartnerById } from '@/lib/constants';
import { authenticateRequest, addRateLimitHeaders, addSecurityHeaders } from '@/lib/auth-middleware';
import { addCorsHeaders } from '@/lib/cors';

// Singleton browser pool
let browserPool: BrowserPool | null = null;

function getBrowserPool(): BrowserPool {
  if (!browserPool) {
    browserPool = new BrowserPool();
  }
  return browserPool;
}

export async function POST(request: NextRequest) {
  // Handle CORS preflight
  if (request.method === 'OPTIONS') {
    const response = new NextResponse(null, { status: 204 });
    return addCorsHeaders(response, request);
  }

  // Authenticate request
  const authResult = await authenticateRequest(request, {
    requiredPermissions: ['track:read'],
    requireSignature: true, // Require signature for mobile apps
    allowTokenAuth: true,
  });

  if (!authResult.success) {
    return authResult.response!;
  }

  const context = authResult.context!;

  try {
    const body = await request.json();

    // Validate request
    const validated = trackingSchema.parse(body);
    const { partner, resi } = validated;

    // Check if partner exists
    const partnerInfo = getPartnerById(partner);
    if (!partnerInfo) {
      const response = NextResponse.json(
        {
          success: false,
          error: {
            code: 'INVALID_PARTNER',
            message: `Partner '${partner}' is not supported`,
          },
        },
        { status: 400 }
      );
      addSecurityHeaders(response);
      addCorsHeaders(response, request);
      return response;
    }

    // Track based on partner
    let result;
    if (partner === 'tiki') {
      const pool = getBrowserPool();
      const scraper = new TikiScraper(pool);
      result = await scraper.track(resi);
    } else {
      const response = NextResponse.json(
        {
          success: false,
          error: {
            code: 'PARTNER_NOT_IMPLEMENTED',
            message: `Tracking for '${partner}' is not implemented yet`,
          },
        },
        { status: 501 }
      );
      addSecurityHeaders(response);
      addCorsHeaders(response, request);
      return response;
    }

    const response = NextResponse.json({
      success: true,
      data: result,
      cached: false,
      fetchedAt: new Date().toISOString(),
      meta: {
        requestId: crypto.randomUUID(),
        authenticated: context.isAuthenticated,
        platform: context.apiKeyRecord?.platform || 'unknown',
        tier: context.tier,
      },
    });

    addRateLimitHeaders(response, context.rateLimit);
    addSecurityHeaders(response);
    addCorsHeaders(response, request);
    return response;
  } catch (error: any) {
    console.error('Track API error:', error);

    if (error.code === 'TRACKING_NOT_FOUND') {
      const response = NextResponse.json(
        {
          success: false,
          error: {
            code: 'TRACKING_NOT_FOUND',
            message: error.message || 'Tracking number not found',
          },
        },
        { status: 404 }
      );
      addSecurityHeaders(response);
      addCorsHeaders(response, request);
      return response;
    }

    if (error.code === 'RATE_LIMITED') {
      const response = NextResponse.json(
        {
          success: false,
          error: {
            code: 'RATE_LIMITED',
            message: error.message || 'Too many requests',
            retryAfter: 60,
          },
        },
        { status: 429 }
      );
      addSecurityHeaders(response);
      addCorsHeaders(response, request);
      return response;
    }

    // Zod validation error
    if (error.errors) {
      const response = NextResponse.json(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid input',
            details: error.errors,
          },
        },
        { status: 400 }
      );
      addSecurityHeaders(response);
      addCorsHeaders(response, request);
      return response;
    }

    const response = NextResponse.json(
      {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error.message || 'An unexpected error occurred',
        },
      },
      { status: 500 }
    );
    addSecurityHeaders(response);
    addCorsHeaders(response, request);
    return response;
  }
}

export async function GET(request: NextRequest) {
  // Handle CORS preflight
  if (request.method === 'OPTIONS') {
    const response = new NextResponse(null, { status: 204 });
    return addCorsHeaders(response, request);
  }

  // Optional authentication for GET
  const authResult = await authenticateRequest(request, {
    requiredPermissions: [],
    requireSignature: false,
    allowTokenAuth: true,
  });

  if (!authResult.success) {
    return authResult.response!;
  }

  const response = NextResponse.json({
    success: true,
    message: 'Track API is running',
    supportedPartners: ['tiki'],
    version: 'v1',
    documentation: 'https://resitracker.zealhaven.net/docs',
  });

  if (authResult.context) {
    addRateLimitHeaders(response, authResult.context.rateLimit);
  }
  addSecurityHeaders(response);
  addCorsHeaders(response, request);
  return response;
}
