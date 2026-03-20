import { NextRequest, NextResponse } from 'next/server';
import { generateJwtToken, refreshJwtToken, revokeToken } from '@/lib/jwt';
import { getApiKeyRecord } from '@/lib/api-key';
import { addCorsHeaders, getCorsHeaders } from '@/lib/cors';
import { addSecurityHeaders } from '@/lib/auth-middleware';

/**
 * POST /api/v1/auth/token
 * 
 * Exchange API key for JWT tokens or refresh existing tokens
 * 
 * Request body:
 * - grant_type: 'api_key' | 'refresh_token'
 * - api_key: string (required for api_key grant)
 * - refresh_token: string (required for refresh_token grant)
 */
export async function POST(request: NextRequest) {
  // Handle CORS
  if (request.method === 'OPTIONS') {
    const response = new NextResponse(null, { status: 204 });
    return addCorsHeaders(response, request);
  }

  try {
    const body = await request.json();
    const { grant_type, api_key, refresh_token } = body;

    // Validate grant type
    if (!grant_type || !['api_key', 'refresh_token'].includes(grant_type)) {
      const response = NextResponse.json(
        {
          success: false,
          error: {
            code: 'INVALID_GRANT_TYPE',
            message: 'Invalid grant type. Must be "api_key" or "refresh_token"',
          },
        },
        { status: 400 }
      );
      addSecurityHeaders(response);
      addCorsHeaders(response, request);
      return response;
    }

    // Handle API key grant
    if (grant_type === 'api_key') {
      if (!api_key) {
        const response = NextResponse.json(
          {
            success: false,
            error: {
              code: 'MISSING_API_KEY',
              message: 'API key is required',
            },
          },
          { status: 400 }
        );
        addSecurityHeaders(response);
        addCorsHeaders(response, request);
        return response;
      }

      // Validate API key
      const apiKeyRecord = await getApiKeyRecord(api_key);
      if (!apiKeyRecord) {
        const response = NextResponse.json(
          {
            success: false,
            error: {
              code: 'INVALID_API_KEY',
              message: 'Invalid API key',
            },
          },
          { status: 401 }
        );
        addSecurityHeaders(response);
        addCorsHeaders(response, request);
        return response;
      }

      // Generate JWT tokens
      const tokens = await generateJwtToken({
        apiKey: api_key,
        platform: apiKeyRecord.platform,
        tier: apiKeyRecord.tier,
        permissions: ['track:read', 'partners:read'],
      });

      const response = NextResponse.json({
        success: true,
        data: {
          access_token: tokens.accessToken,
          refresh_token: tokens.refreshToken,
          expires_in: tokens.expiresIn,
          token_type: 'Bearer',
        },
        meta: {
          platform: apiKeyRecord.platform,
          tier: apiKeyRecord.tier,
        },
      });

      addSecurityHeaders(response);
      addCorsHeaders(response, request);
      return response;
    }

    // Handle refresh token grant
    if (grant_type === 'refresh_token') {
      if (!refresh_token) {
        const response = NextResponse.json(
          {
            success: false,
            error: {
              code: 'MISSING_REFRESH_TOKEN',
              message: 'Refresh token is required',
            },
          },
          { status: 400 }
        );
        addSecurityHeaders(response);
        addCorsHeaders(response, request);
        return response;
      }

      const result = await refreshJwtToken(refresh_token);

      if (!result.success) {
        const response = NextResponse.json(
          {
            success: false,
            error: {
              code: 'INVALID_REFRESH_TOKEN',
              message: result.error || 'Invalid refresh token',
            },
          },
          { status: 401 }
        );
        addSecurityHeaders(response);
        addCorsHeaders(response, request);
        return response;
      }

      const response = NextResponse.json({
        success: true,
        data: {
          access_token: result.tokens!.accessToken,
          refresh_token: result.tokens!.refreshToken,
          expires_in: result.tokens!.expiresIn,
          token_type: 'Bearer',
        },
      });

      addSecurityHeaders(response);
      addCorsHeaders(response, request);
      return response;
    }

    // Should never reach here
    const response = NextResponse.json(
      {
        success: false,
        error: {
          code: 'INVALID_REQUEST',
          message: 'Invalid request',
        },
      },
      { status: 400 }
    );
    addSecurityHeaders(response);
    addCorsHeaders(response, request);
    return response;
  } catch (error: any) {
    console.error('Token API error:', error);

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

/**
 * DELETE /api/v1/auth/token
 * 
 * Revoke tokens (logout)
 */
export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json();
    const { refresh_token } = body;

    if (refresh_token) {
      await revokeToken(refresh_token);
    }

    const response = NextResponse.json({
      success: true,
      message: 'Tokens revoked successfully',
    });

    addSecurityHeaders(response);
    addCorsHeaders(response, request);
    return response;
  } catch (error: any) {
    console.error('Token revoke error:', error);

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

/**
 * GET /api/v1/auth/token/verify
 * 
 * Verify token validity
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization');

  if (!authHeader?.startsWith('Bearer ')) {
    const response = NextResponse.json(
      {
        success: false,
        error: {
          code: 'MISSING_TOKEN',
          message: 'Authorization token is required',
        },
      },
      { status: 401 }
    );
    addSecurityHeaders(response);
    addCorsHeaders(response, request);
    return response;
  }

  const token = authHeader.substring(7);

  // Import verify function
  const { verifyJwtToken } = await import('@/lib/jwt');
  const result = await verifyJwtToken(token);

  const response = NextResponse.json({
    success: result.valid,
    payload: result.valid ? result.payload : null,
    error: result.error,
  });

  addSecurityHeaders(response);
  addCorsHeaders(response, request);
  return response;
}
