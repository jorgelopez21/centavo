import { createHmac, timingSafeEqual } from 'node:crypto';
import type { SessionPayload } from '../types.js';

export interface SessionConfig {
  secret: string;
  ttlSeconds: number;
}

const DEFAULT_DEV_SECRET = 'centavo-dev-secret-change-in-production';
const DEFAULT_TTL_SECONDS = 60 * 60 * 24; // 24 hours

const toBase64Url = (input: string | Buffer): string =>
  Buffer.from(input).toString('base64url');

const fromBase64Url = (input: string): string =>
  Buffer.from(input, 'base64url').toString('utf8');

const signInput = (data: string, secret: string): string =>
  createHmac('sha256', secret).update(data).digest('base64url');

/**
 * Resolves session configuration from environment variables.
 * In production, AUTH_SECRET must be explicitly configured.
 */
export const resolveSessionConfig = (
  overrides?: Partial<SessionConfig>,
): SessionConfig => {
  const envSecret = process.env.AUTH_SECRET;
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd && !overrides?.secret && (!envSecret || envSecret.length < 32)) {
    throw new Error(
      'AUTH_SECRET must be set to at least 32 characters in production',
    );
  }

  return {
    secret: overrides?.secret ?? envSecret ?? DEFAULT_DEV_SECRET,
    ttlSeconds: overrides?.ttlSeconds ?? DEFAULT_TTL_SECONDS,
  };
};

/**
 * Central session module: issues HMAC-SHA256 signed session tokens.
 */
export const createSessionToken = (
  user: { id: string; email: string },
  config: SessionConfig,
  nowSeconds = Math.floor(Date.now() / 1000),
): string => {
  const header = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload: SessionPayload = {
    sub: user.id,
    email: user.email,
    iat: nowSeconds,
    exp: nowSeconds + config.ttlSeconds,
  };
  const encodedPayload = toBase64Url(JSON.stringify(payload));
  const signingInput = `${header}.${encodedPayload}`;
  const signature = signInput(signingInput, config.secret);
  return `${signingInput}.${signature}`;
};

/**
 * Extracts a Bearer token from an Authorization header value.
 */
export const extractBearerToken = (
  authorizationHeader: string | undefined,
): string | null => {
  if (!authorizationHeader) {
    return null;
  }
  const [scheme, token, ...rest] = authorizationHeader.trim().split(/\s+/);
  if (
    !scheme ||
    !token ||
    rest.length > 0 ||
    scheme.toLowerCase() !== 'bearer'
  ) {
    return null;
  }
  return token;
};

export type TokenValidationResult =
  | { valid: true; payload: SessionPayload }
  | { valid: false; reason: string };

/**
 * Central session validation function.
 * All session verification in auth-service must go through this function.
 */
export const validateSessionToken = (
  token: string,
  config: SessionConfig,
  nowSeconds = Math.floor(Date.now() / 1000),
): TokenValidationResult => {
  const parts = token.split('.');
  if (parts.length !== 3) {
    return { valid: false, reason: 'INVALID_TOKEN_FORMAT' };
  }

  const [header, encodedPayload, signature] = parts;
  if (!header || !encodedPayload || !signature) {
    return { valid: false, reason: 'INVALID_TOKEN_FORMAT' };
  }

  const signingInput = `${header}.${encodedPayload}`;
  const expectedSignature = signInput(signingInput, config.secret);

  const actualBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSignature);
  if (
    actualBuf.length !== expectedBuf.length ||
    !timingSafeEqual(actualBuf, expectedBuf)
  ) {
    return { valid: false, reason: 'INVALID_SIGNATURE' };
  }

  try {
    const parsedHeader = JSON.parse(fromBase64Url(header)) as {
      alg?: string;
      typ?: string;
    };
    if (parsedHeader.alg !== 'HS256' || parsedHeader.typ !== 'JWT') {
      return { valid: false, reason: 'UNSUPPORTED_TOKEN_HEADER' };
    }

    const payload = JSON.parse(fromBase64Url(encodedPayload)) as Partial<SessionPayload>;
    if (
      typeof payload.sub !== 'string' ||
      typeof payload.email !== 'string' ||
      typeof payload.iat !== 'number' ||
      typeof payload.exp !== 'number'
    ) {
      return { valid: false, reason: 'INVALID_PAYLOAD' };
    }

    if (payload.exp <= nowSeconds) {
      return { valid: false, reason: 'TOKEN_EXPIRED' };
    }

    return {
      valid: true,
      payload: {
        sub: payload.sub,
        email: payload.email,
        iat: payload.iat,
        exp: payload.exp,
      },
    };
  } catch {
    return { valid: false, reason: 'MALFORMED_TOKEN' };
  }
};
