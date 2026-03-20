import { NextRequest } from 'next/server';
import { createHmac } from 'crypto';

const API_SECRET = process.env.API_SECRET || 'dev-api-secret-change-in-production';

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

  // Constant-time comparison
  try {
    const sigBuffer = Buffer.from(signature, 'hex');
    const expectedBuffer = Buffer.from(expectedSignature, 'hex');
    
    if (sigBuffer.length !== expectedBuffer.length) {
      return false;
    }
    
    let result = 0;
    for (let i = 0; i < sigBuffer.length; i++) {
      result |= sigBuffer[i] ^ expectedBuffer[i];
    }
    return result === 0;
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
