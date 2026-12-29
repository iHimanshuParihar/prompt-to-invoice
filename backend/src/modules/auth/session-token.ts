import * as crypto from 'crypto';

const DEFAULT_SECRET = 'prompt-to-invoice-demo-session-secret-v1';
const TOKEN_PREFIX = 'pti.';

function getSecret(): string {
  return process.env.SESSION_SECRET || DEFAULT_SECRET;
}

export function createSessionToken(userId: string, sessionId: string, expiresAtIso?: string): string {
  const exp = expiresAtIso ? Date.parse(expiresAtIso) : Date.now() + 7 * 24 * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ uid: userId, sid: sessionId, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', getSecret()).update(payload).digest('base64url');
  return `${TOKEN_PREFIX}${payload}.${sig}`;
}

export function verifySessionToken(token: string): { userId: string; sessionId: string } | null {
  if (!token || !token.startsWith(TOKEN_PREFIX)) return null;
  const parts = token.slice(TOKEN_PREFIX.length).split('.');
  if (parts.length !== 2) return null;

  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', getSecret()).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8'));
    if (!parsed.uid || !parsed.exp || Date.now() > parsed.exp) return null;
    return { userId: parsed.uid, sessionId: parsed.sid || token };
  } catch {
    return null;
  }
}
