import type { Transaction } from '../types/finance'
import { validateSession } from '../auth/session'

/**
 * Fetches user transactions from transactions-service.
 * Scaffold implementation returns an empty list after verifying an active session.
 */
export async function fetchTransactions(): Promise<Transaction[]> {
  const session = validateSession()
  if (!session) {
    throw new Error('Sesión no válida o expirada.')
  }

  return []
}
