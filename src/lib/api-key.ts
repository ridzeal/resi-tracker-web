import { NextRequest } from 'next/server';
import { createHmac, randomBytes, timingSafeEqual } from 'crypto';

const API_SECRET = process.env.API_SECRET || 'dev-api-secret-change-in-production';

// API Key database (in production, use Redis/Database)
const API_KEYS: Record<string, { id: string; platform: string; tier: string; secret: string }> = {
  // Development keys
  'rsk_android_dev': {
    id: 'android_dev',
    platform: 'android',
    tier: 'basic',
    secret: API_SECRET,
  },
  'rsk_ios_dev': {
    id: 'ios_dev',
    platform: 'ios',
    tier: 'basic',
    secret: API_SECRET,
  },
  'rsk_web_dev': {
    id: 'web_dev',
    platform: 'web',
    tier: 'basic',
    secret: API_SECRET,
  },
};

export interface ApiKeyRecord {
  id: string;
  platform: string;
  tier: string;
  secret: string;
}

export async function getApiKeyRecord(apiKey: string): Promise<ApiKeyRecord | null> {
  // Check in-memory cache first
  const cached = API_KEYS[apiKey];
  if (cached) {
    return cached;
  }

  // In production, query database/Redis here
  // const record = await db.apiKeys.findUnique({ where: { key: apiKey } });
  // if (record && record.active) {
  //   API_KEYS[apiKey] = {
  //     id: record.id,
  //     platform: record.platform,
  //     tier: record.tier,
  //     secret: record.secret,
  //   };
  //   return API_KEYS[apiKey];
  // }

  return null;
}

export async function generateApiKey(
  platform: string,
  tier: string = 'basic'
): Promise<{ key: string; secret: string }> {
  const keyId = crypto.randomUUID();
  const key = `rsk_${platform}_${keyId.substring(0, 8)}`;
  const secret = randomBytes(32).toString('hex');

  // In production, save to database
  // await db.apiKeys.create({
  //   data: {
  //     key,
  //     secret,
  //     platform,
  //     tier,
  //   },
  // });

  return { key, secret };
}

export async function verifyRequestSignature(
  request: NextRequest,
  secret: string
): Promise<boolean> {
  const signature = request.headers.get('x-request-signature');
  const timestamp = request.headers.get('x-request-timestamp');
  const nonce = request.headers.get('x-request-nonce');

  if (!signature || !timestamp || !nonce) {
    return false;
  }

  // Check timestamp validity (prevent replay attacks)
  const now = Date.now();
  const requestTime = parseInt(timestamp);
  const timeDiff = Math.abs(now - requestTime);

  // Reject requests older than 5 minutes
  if (timeDiff > 5 * 60 * 1000) {
    return false;
  }

  // Get body for signature verification
  const body = await request.text();

  // Create signature string
  const method = request.method;
  const path = new URL(request.url).pathname;
  const bodyHash = createHmac('sha256', secret).update(body).digest('hex');

  const signatureString = `${method}:${path}:${timestamp}:${nonce}:${bodyHash}`;

  // Create expected signature
  const expectedSignature = createHmac('sha256', secret)
    .update(signatureString)
    .digest('hex');

  // Constant-time comparison to prevent timing attacks
  try {
    return timingSafeEqual(
      Buffer.from(signature, 'hex'),
      Buffer.from(expectedSignature, 'hex')
    );
  } catch {
    return false;
  }
}

export function generateSignature(
  method: string,
  path: string,
  timestamp: number,
  nonce: string,
  body: string,
  secret: string
): string {
  const bodyHash = createHmac('sha256', secret).update(body).digest('hex');
  const signatureString = `${method}:${path}:${timestamp}:${nonce}:${bodyHash}`;
  return createHmac('sha256', secret).update(signatureString).digest('hex');
}
