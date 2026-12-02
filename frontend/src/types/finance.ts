export interface UserSession {
  email: string
  displayName: string
  expiresAt: number
}

export interface Transaction {
  id: string
  description: string
  category: string
  amount: number
  date: string
  type: 'expense' | 'income'
}
