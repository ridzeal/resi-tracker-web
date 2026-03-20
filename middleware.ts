/**
 * Next.js Middleware
 * 
 * Global request handling:
 * - CORS preflight
 * - Request logging
 * - Security headers
 */

import { NextRequest, NextResponse } from 'next/server';
import { corsMiddleware } from '@/lib/cors';

export function middleware(request: NextRequest) {
  // Handle CORS preflight for API routes
  const corsResponse = corsMiddleware(request);
  if (corsResponse) {
    return corsResponse;
  }

  // Add request ID for tracing
  const requestId = crypto.randomUUID();
  
  // Clone request to add headers
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('X-Request-ID', requestId);
  
  // Create response with modified headers
  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
  
  // Add request ID to response
  response.headers.set('X-Request-ID', requestId);
  
  // Add security headers to all responses
  if (request.nextUrl.pathname.startsWith('/api')) {
    response.headers.set('X-Content-Type-Options', 'nosniff');
    response.headers.set('X-Frame-Options', 'DENY');
    response.headers.set('X-XSS-Protection', '1; mode=block');
    
    // HSTS in production
    if (process.env.NODE_ENV === 'production') {
      response.headers.set(
        'Strict-Transport-Security',
        'max-age=31536000; includeSubDomains'
      );
    }
  }
  
  return response;
}

export const config = {
  matcher: [
    /*
     * Match all API routes
     */
    '/api/:path*',
  ],
};
