import { NextRequest, NextResponse } from 'next/server';

const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS?.split(',') || [
  'http://localhost:3000',
  'http://localhost:3001',
  'https://resitracker.zealhaven.net',
];

const MOBILE_APPS = ['android', 'ios'];

export function corsMiddleware(request: NextRequest): NextResponse | null {
  // Check if it's a CORS preflight request
  if (request.method === 'OPTIONS') {
    const response = new NextResponse(null, { status: 204 });
    addCorsHeaders(response, request);
    return response;
  }
  return null;
}

export function addCorsHeaders(response: Response, request?: NextRequest): Response {
  const origin = request?.headers.get('origin') || '';

  // Allow mobile apps (no origin header or custom scheme)
  if (!origin || origin.startsWith('http://localhost')) {
    response.headers.set('Access-Control-Allow-Origin', origin || '*');
  } else if (ALLOWED_ORIGINS.includes(origin)) {
    response.headers.set('Access-Control-Allow-Origin', origin);
  }

  response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-API-Key, X-Request-Signature, X-Request-Timestamp, X-Request-Nonce, X-App-Version, X-Platform');
  response.headers.set('Access-Control-Allow-Credentials', 'true');
  response.headers.set('Access-Control-Max-Age', '86400');

  return response;
}

export function getCorsHeaders(origin?: string): Record<string, string> {
  if (!origin || origin.startsWith('http://localhost')) {
    return {
      'Access-Control-Allow-Origin': origin || '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key, X-Request-Signature, X-Request-Timestamp, X-Request-Nonce, X-App-Version, X-Platform',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Max-Age': '86400',
    };
  }

  if (ALLOWED_ORIGINS.includes(origin)) {
    return {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key, X-Request-Signature, X-Request-Timestamp, X-Request-Nonce, X-App-Version, X-Platform',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Max-Age': '86400',
    };
  }

  return {};
}
