export interface UserRecord {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  createdAt: string;
}

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

export interface SessionPayload {
  sub: string;
  email: string;
  iat: number;
  exp: number;
}

export interface RegisterInput {
  email: string;
  name: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthResponse {
  user: PublicUser;
  token: string;
  expiresInSeconds: number;
}

export interface SessionVerificationResult {
  valid: boolean;
  user?: PublicUser;
  session?: SessionPayload;
  reason?: string;
}

export type AuthErrorCode =
  | 'INVALID_INPUT'
  | 'EMAIL_ALREADY_EXISTS'
  | 'INVALID_CREDENTIALS'
  | 'UNAUTHORIZED'
  | 'INTERNAL_ERROR';

export interface AuthFailure {
  ok: false;
  error: {
    code: AuthErrorCode;
    statusCode: number;
    message: string;
  };
}

export interface AuthSuccess<T> {
  ok: true;
  data: T;
}

export type AuthResult<T> = AuthSuccess<T> | AuthFailure;
