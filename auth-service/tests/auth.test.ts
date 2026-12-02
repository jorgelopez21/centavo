import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hashPassword, verifyPassword } from '../src/auth/password.js';
import {
  createSessionToken,
  extractBearerToken,
  validateSessionToken,
  type SessionConfig,
} from '../src/auth/session.js';
import { createAuthServer } from '../src/http/server.js';
import { createAuthService } from '../src/services/authService.js';
import { createUserStore } from '../src/store/userStore.js';
import { createLogger } from '../src/utils/logger.js';

const TEST_SESSION_CONFIG: SessionConfig = {
  secret: 'test-secret-key-with-at-least-32-characters-long',
  ttlSeconds: 3600,
};

describe('password hashing', () => {
  it('hashes with unique salts and verifies matching password', async () => {
    const hashA = await hashPassword('SuperSecure123!');
    const hashB = await hashPassword('SuperSecure123!');

    expect(hashA).not.toBe(hashB);
    expect(await verifyPassword('SuperSecure123!', hashA)).toBe(true);
    expect(await verifyPassword('WrongPassword!', hashA)).toBe(false);
    expect(await verifyPassword('SuperSecure123!', 'malformed')).toBe(false);
  });
});

describe('central session module', () => {
  it('creates and validates session tokens', () => {
    const now = 1_700_000_000;
    const token = createSessionToken(
      { id: 'user-1', email: 'ana@centavo.app' },
      TEST_SESSION_CONFIG,
      now,
    );

    const validResult = validateSessionToken(token, TEST_SESSION_CONFIG, now + 60);
    expect(validResult.valid).toBe(true);
    if (validResult.valid) {
      expect(validResult.payload.sub).toBe('user-1');
      expect(validResult.payload.email).toBe('ana@centavo.app');
    }

    const expiredResult = validateSessionToken(
      token,
      TEST_SESSION_CONFIG,
      now + TEST_SESSION_CONFIG.ttlSeconds + 1,
    );
    expect(expiredResult).toEqual({ valid: false, reason: 'TOKEN_EXPIRED' });

    const tampered = `${token.slice(0, -1)}x`;
    const tamperedResult = validateSessionToken(tampered, TEST_SESSION_CONFIG, now);
    expect(tamperedResult).toEqual({ valid: false, reason: 'INVALID_SIGNATURE' });
  });

  it('extracts bearer tokens safely', () => {
    expect(extractBearerToken('Bearer abc.def.ghi')).toBe('abc.def.ghi');
    expect(extractBearerToken('bearer abc.def.ghi')).toBe('abc.def.ghi');
    expect(extractBearerToken('Basic abc')).toBeNull();
    expect(extractBearerToken(undefined)).toBeNull();
  });
});

describe('logger redaction', () => {
  it('redacts sensitive credential and token fields', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const logger = createLogger('auth-service');

    logger.info('auth_event', {
      userId: 'u1',
      password: 'plain-password',
      token: 'secret-jwt-token',
      nested: { authorization: 'Bearer xyz' },
    });

    expect(spy).toHaveBeenCalledTimes(1);
    const logged = spy.mock.calls[0]?.[0] as string;
    expect(logged).not.toContain('plain-password');
    expect(logged).not.toContain('secret-jwt-token');
    expect(logged).not.toContain('Bearer xyz');
    expect(logged).toContain('[REDACTED]');
    spy.mockRestore();
  });
});

describe('auth HTTP endpoints', () => {
  let baseUrl = '';
  let closeServer: (() => Promise<void>) | null = null;

  beforeEach(async () => {
    const userStore = createUserStore();
    const logger = createLogger('auth-service-test');
    const authService = createAuthService({
      userStore,
      sessionConfig: TEST_SESSION_CONFIG,
      logger,
    });
    const server = createAuthServer({ authService, logger });

    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    closeServer = () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
  });

  afterEach(async () => {
    if (closeServer) {
      await closeServer();
      closeServer = null;
    }
  });

  it('supports register, login, and session verification flow', async () => {
    const healthRes = await fetch(`${baseUrl}/health`);
    expect(healthRes.status).toBe(200);

    const registerRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'Jorge@Centavo.app ',
        name: 'Jorge Lopez',
        password: 'Password123!',
      }),
    });
    expect(registerRes.status).toBe(201);
    const registerBody = (await registerRes.json()) as {
      user: { id: string; email: string; name: string; passwordHash?: string };
      token: string;
      expiresInSeconds: number;
    };
    expect(registerBody.user.email).toBe('jorge@centavo.app');
    expect(registerBody.user.passwordHash).toBeUndefined();
    expect(registerBody.token.split('.')).toHaveLength(3);

    const duplicateRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'jorge@centavo.app',
        name: 'Jorge Lopez',
        password: 'Password123!',
      }),
    });
    expect(duplicateRes.status).toBe(409);

    const badLoginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'jorge@centavo.app',
        password: 'WrongPassword123!',
      }),
    });
    expect(badLoginRes.status).toBe(401);

    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'jorge@centavo.app',
        password: 'Password123!',
      }),
    });
    expect(loginRes.status).toBe(200);
    const loginBody = (await loginRes.json()) as { token: string };

    const sessionRes = await fetch(`${baseUrl}/auth/session`, {
      headers: { Authorization: `Bearer ${loginBody.token}` },
    });
    expect(sessionRes.status).toBe(200);
    const sessionBody = (await sessionRes.json()) as {
      valid: boolean;
      user: { email: string };
    };
    expect(sessionBody.valid).toBe(true);
    expect(sessionBody.user.email).toBe('jorge@centavo.app');

    const unauthRes = await fetch(`${baseUrl}/auth/session`);
    expect(unauthRes.status).toBe(401);

    const invalidTokenRes = await fetch(`${baseUrl}/auth/session`, {
      headers: { Authorization: 'Bearer invalid.token.value' },
    });
    expect(invalidTokenRes.status).toBe(401);
  });
});
