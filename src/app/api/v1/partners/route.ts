import { NextRequest, NextResponse } from 'next/server';
import { getActivePartners } from '@/lib/constants';
import { authenticateRequest, addRateLimitHeaders, addSecurityHeaders } from '@/lib/auth-middleware';
import { addCorsHeaders } from '@/lib/cors';

export async function GET(request: NextRequest) {
  // Handle CORS preflight
  if (request.method === 'OPTIONS') {
    const response = new NextResponse(null, { status: 204 });
    return addCorsHeaders(response, request);
  }

  // Optional authentication for partners endpoint
  const authResult = await authenticateRequest(request, {
    requiredPermissions: [],
    requireSignature: false,
    allowTokenAuth: true,
  });

  if (!authResult.success) {
    return authResult.response!;
  }

  try {
    const partners = getActivePartners();

    const response = NextResponse.json({
      success: true,
      data: partners.map((p) => ({
        id: p.id,
        name: p.name,
        logo: p.logo,
        trackingUrl: p.trackingUrl,
        active: p.active,
      })),
      meta: {
        count: partners.length,
        authenticated: authResult.context?.isAuthenticated || false,
      },
    });

    if (authResult.context) {
      addRateLimitHeaders(response, authResult.context.rateLimit);
    }
    addSecurityHeaders(response);
    addCorsHeaders(response, request);
    return response;
  } catch (error) {
    console.error('Partners API error:', error);
    const response = NextResponse.json(
      {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to fetch partners',
        },
      },
      { status: 500 }
    );
    addSecurityHeaders(response);
    addCorsHeaders(response, request);
    return response;
  }
}
