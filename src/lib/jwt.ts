import { SignJWT, jwtVerify } from 'jose';
import type { JWTPayload } from './jwt-types';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret';

const secretKey = new TextEncoder().encode(JWT_SECRET);
const refreshSecretKey = new TextEncoder().encode(JWT_REFRESH_SECRET);

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export async function generateJwtToken(payload: {
  apiKey: string;
  platform: string;
  tier?: string;
  permissions?: string[];
}): Promise<TokenPair> {
  const now = Math.floor(Date.now() / 1000);

  // Access token (15 minutes)
  const accessToken = await new SignJWT({
    apiKey: payload.apiKey,
    platform: payload.platform,
    tier: payload.tier,
    permissions: payload.permissions,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt(now)
    .setExpirationTime(now + 900) // 15 minutes
    .setJti(crypto.randomUUID())
    .sign(secretKey);

  // Refresh token (7 days)
  const refreshToken = await new SignJWT({
    apiKey: payload.apiKey,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt(now)
    .setExpirationTime(now + 604800) // 7 days
    .setJti(crypto.randomUUID())
    .sign(refreshSecretKey);

  return {
    accessToken,
    refreshToken,
    expiresIn: 900,
  };
}

export async function verifyJwtToken(token: string): Promise<{
  valid: boolean;
  payload?: JWTPayload;
  error?: string;
}> {
  try {
    const { payload } = await jwtVerify(token, secretKey);
    return {
      valid: true,
      payload: payload as unknown as JWTPayload,
    };
  } catch (error: any) {
    if (error.code === 'ERR_JWT_EXPIRED') {
      return { valid: false, error: 'Token expired' };
    }
    return { valid: false, error: 'Invalid token' };
  }
}

export async function refreshJwtToken(refreshToken: string): Promise<{
  success: boolean;
  tokens?: TokenPair;
  error?: string;
}> {
  try {
    const { payload } = await jwtVerify(refreshToken, refreshSecretKey);
    const apiKey = (payload as any).apiKey as string;

    if (!apiKey) {
      return { success: false, error: 'Invalid refresh token' };
    }

    // Generate new token pair
    const tokens = await generateJwtToken({
      apiKey,
      platform: 'mobile',
    });

    return {
      success: true,
      tokens,
    };
  } catch (error: any) {
    if (error.code === 'ERR_JWT_EXPIRED') {
      return { success: false, error: 'Refresh token expired' };
    }
    return { success: false, error: 'Invalid refresh token' };
  }
}

export async function revokeToken(token: string): Promise<boolean> {
  // In production, add token to a blacklist in Redis
  // For now, just return true (client should delete token)
  return true;
}
