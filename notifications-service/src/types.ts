export interface AppError {
  code: string;
  message: string;
  statusCode: number;
}

export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; error: AppError };

export interface TransactionEventInput {
  userId: string;
  category: string;
  amount: number;
  budgetLimit: number;
  currentSpent?: number;
  transactionId?: string;
  currency?: string;
  occurredAt?: string;
}

export type AlertSeverity = 'warning' | 'critical';

export interface OverspendingAlert {
  id: string;
  userId: string;
  category: string;
  transactionId?: string;
  amount: number;
  previousSpent: number;
  newSpent: number;
  budgetLimit: number;
  excessAmount: number;
  currency: string;
  severity: AlertSeverity;
  message: string;
  createdAt: string;
}

export interface TransactionEvaluationResult {
  exceeded: boolean;
  newSpent: number;
  budgetLimit: number;
  remainingBudget: number;
  alert: OverspendingAlert | null;
}
