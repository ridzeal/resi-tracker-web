/**
 * Health Check API
 * 
 * Endpoints for monitoring and health checks
 */

import { NextRequest, NextResponse } from 'next/server';
import { addCorsHeaders } from '@/lib/cors';

/**
 * GET /api/health
 * 
 * Basic health check - no authentication required
 */
export async function GET(request: NextRequest) {
  // Handle CORS preflight
  if (request.method === 'OPTIONS') {
    const response = new NextResponse(null, { status: 204 });
    return addCorsHeaders(response, request);
  }

  const health = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: process.env.npm_package_version || '1.0.0',
    environment: process.env.NODE_ENV || 'development',
  };

  const response = NextResponse.json({
    success: true,
    data: health,
  });

  addCorsHeaders(response, request);
  return response;
}
