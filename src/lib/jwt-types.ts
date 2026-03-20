export interface JWTPayload {
  apiKey: string;
  platform: string;
  tier?: string;
  permissions?: string[];
  iat?: number;
  exp?: number;
  jti?: string;
}
