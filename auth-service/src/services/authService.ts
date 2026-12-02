import { randomUUID } from 'node:crypto';
import { hashPassword, verifyPassword } from '../auth/password.js';
import {
  createSessionToken,
  validateSessionToken,
  type SessionConfig,
} from '../auth/session.js';
import type { UserStore } from '../store/userStore.js';
import type {
  AuthResponse,
  AuthResult,
  LoginInput,
  PublicUser,
  RegisterInput,
  SessionVerificationResult,
  UserRecord,
} from '../types.js';
import type { Logger } from '../utils/logger.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

const toPublicUser = (user: UserRecord): PublicUser => ({
  id: user.id,
  email: user.email,
  name: user.name,
  createdAt: user.createdAt,
});

const normalizeEmail = (email: string): string => email.trim().toLowerCase();

const validatePasswordPolicy = (password: string): string | null => {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`;
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return `La contraseña no debe superar ${MAX_PASSWORD_LENGTH} caracteres`;
  }
  return null;
};

export interface AuthService {
  register: (input: RegisterInput) => Promise<AuthResult<AuthResponse>>;
  login: (input: LoginInput) => Promise<AuthResult<AuthResponse>>;
  verifySession: (token: string) => Promise<AuthResult<SessionVerificationResult>>;
}

export interface AuthServiceDeps {
  userStore: UserStore;
  sessionConfig: SessionConfig;
  logger: Logger;
}

/**
 * Creates the functional authentication service for register, login, and session verification.
 */
export const createAuthService = ({
  userStore,
  sessionConfig,
  logger,
}: AuthServiceDeps): AuthService => {
  const register = async (
    input: RegisterInput,
  ): Promise<AuthResult<AuthResponse>> => {
    const email = typeof input.email === 'string' ? normalizeEmail(input.email) : '';
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    const password = typeof input.password === 'string' ? input.password : '';

    if (!EMAIL_REGEX.test(email) || name.length < 2 || name.length > 80) {
      return {
        ok: false,
        error: {
          code: 'INVALID_INPUT',
          statusCode: 400,
          message: 'Email o nombre inválido',
        },
      };
    }

    const passwordError = validatePasswordPolicy(password);
    if (passwordError) {
      return {
        ok: false,
        error: {
          code: 'INVALID_INPUT',
          statusCode: 400,
          message: passwordError,
        },
      };
    }

    const existing = await userStore.findByEmail(email);
    if (existing) {
      return {
        ok: false,
        error: {
          code: 'EMAIL_ALREADY_EXISTS',
          statusCode: 409,
          message: 'El correo ya está registrado',
        },
      };
    }

    const passwordHash = await hashPassword(password);
    const created = await userStore.createUser({
      id: randomUUID(),
      email,
      name,
      passwordHash,
      createdAt: new Date().toISOString(),
    });

    const token = createSessionToken(
      { id: created.id, email: created.email },
      sessionConfig,
    );

    logger.info('user_registered', { userId: created.id });

    return {
      ok: true,
      data: {
        user: toPublicUser(created),
        token,
        expiresInSeconds: sessionConfig.ttlSeconds,
      },
    };
  };

  const login = async (input: LoginInput): Promise<AuthResult<AuthResponse>> => {
    const email = typeof input.email === 'string' ? normalizeEmail(input.email) : '';
    const password = typeof input.password === 'string' ? input.password : '';

    if (!EMAIL_REGEX.test(email) || password.length === 0) {
      return {
        ok: false,
        error: {
          code: 'INVALID_INPUT',
          statusCode: 400,
          message: 'Email y contraseña requeridos',
        },
      };
    }

    const user = await userStore.findByEmail(email);
    if (!user) {
      logger.warn('login_failed', { reason: 'unknown_user' });
      return {
        ok: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          statusCode: 401,
          message: 'Credenciales inválidas',
        },
      };
    }

    const passwordMatches = await verifyPassword(password, user.passwordHash);
    if (!passwordMatches) {
      logger.warn('login_failed', { userId: user.id, reason: 'wrong_password' });
      return {
        ok: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          statusCode: 401,
          message: 'Credenciales inválidas',
        },
      };
    }

    const token = createSessionToken(
      { id: user.id, email: user.email },
      sessionConfig,
    );

    logger.info('user_logged_in', { userId: user.id });

    return {
      ok: true,
      data: {
        user: toPublicUser(user),
        token,
        expiresInSeconds: sessionConfig.ttlSeconds,
      },
    };
  };

  const verifySession = async (
    token: string,
  ): Promise<AuthResult<SessionVerificationResult>> => {
    const validation = validateSessionToken(token, sessionConfig);
    if (!validation.valid) {
      return {
        ok: false,
        error: {
          code: 'UNAUTHORIZED',
          statusCode: 401,
          message: 'Sesión inválida o expirada',
        },
      };
    }

    const user = await userStore.findById(validation.payload.sub);
    if (!user) {
      return {
        ok: false,
        error: {
          code: 'UNAUTHORIZED',
          statusCode: 401,
          message: 'Sesión inválida o expirada',
        },
      };
    }

    return {
      ok: true,
      data: {
        valid: true,
        user: toPublicUser(user),
        session: validation.payload,
      },
    };
  };

  return {
    register,
    login,
    verifySession,
  };
};
