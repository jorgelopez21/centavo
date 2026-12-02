import type { UserSession } from '../types/finance'

const SESSION_STORAGE_KEY = 'centavo.session'
const SESSION_TTL_MS = 1000 * 60 * 60 * 8 // 8 hours

interface StoredSession {
  email: string
  displayName: string
  token: string
  expiresAt: number
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
}

function createScaffoldToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `session-${Date.now()}`
}

/**
 * Central session validation module.
 * All session checks must go through this function.
 * Never logs credentials or tokens.
 */
export function validateSession(): UserSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY)
    if (!raw) {
      return null
    }

    const parsed = JSON.parse(raw) as Partial<StoredSession>
    if (
      typeof parsed.email !== 'string' ||
      typeof parsed.displayName !== 'string' ||
      typeof parsed.token !== 'string' ||
      parsed.token.length === 0 ||
      typeof parsed.expiresAt !== 'number'
    ) {
      sessionStorage.removeItem(SESSION_STORAGE_KEY)
      return null
    }

    if (parsed.expiresAt <= Date.now()) {
      sessionStorage.removeItem(SESSION_STORAGE_KEY)
      return null
    }

    return {
      email: parsed.email,
      displayName: parsed.displayName,
      expiresAt: parsed.expiresAt,
    }
  } catch {
    sessionStorage.removeItem(SESSION_STORAGE_KEY)
    return null
  }
}

/**
 * Authenticates the user against the auth boundary (scaffold) and persists
 * an active session without logging credentials or tokens.
 */
export async function loginWithCredentials(
  email: string,
  password: string,
): Promise<UserSession> {
  const normalizedEmail = email.trim().toLowerCase()

  if (!isValidEmail(normalizedEmail)) {
    throw new Error('Ingresa un correo electrónico válido.')
  }

  if (password.length < 6) {
    throw new Error('La contraseña debe tener al menos 6 caracteres.')
  }

  const localPart = normalizedEmail.split('@')[0] || 'Usuario'
  const displayName = localPart.charAt(0).toUpperCase() + localPart.slice(1)
  const expiresAt = Date.now() + SESSION_TTL_MS

  const stored: StoredSession = {
    email: normalizedEmail,
    displayName,
    token: createScaffoldToken(),
    expiresAt,
  }

  sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(stored))

  return {
    email: stored.email,
    displayName: stored.displayName,
    expiresAt: stored.expiresAt,
  }
}

export function logout(): void {
  sessionStorage.removeItem(SESSION_STORAGE_KEY)
}
