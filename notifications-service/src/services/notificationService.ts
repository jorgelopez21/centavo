import { randomUUID } from 'node:crypto';
import type { AlertStore } from '../store/alertStore.js';
import type {
  OverspendingAlert,
  Result,
  TransactionEvaluationResult,
  TransactionEventInput,
} from '../types.js';
import type { Logger } from '../utils/logger.js';

export interface NotificationService {
  processTransactionEvent: (
    input: Partial<TransactionEventInput>,
  ) => Result<TransactionEvaluationResult>;
  listAlerts: (userId: string) => Result<OverspendingAlert[]>;
}

export interface NotificationServiceDeps {
  store: AlertStore;
  logger: Logger;
}

const roundCurrency = (value: number): number => Math.round(value * 100) / 100;

const isPositiveFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0;

const isNonNegativeFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

/**
 * Creates the notification service responsible for evaluating transaction
 * events against category budgets and generating overspending alerts.
 */
export const createNotificationService = ({
  store,
  logger,
}: NotificationServiceDeps): NotificationService => {
  const processTransactionEvent = (
    input: Partial<TransactionEventInput>,
  ): Result<TransactionEvaluationResult> => {
    const userId = typeof input.userId === 'string' ? input.userId.trim() : '';
    const category =
      typeof input.category === 'string' ? input.category.trim() : '';

    if (!userId) {
      return {
        ok: false,
        error: {
          code: 'INVALID_USER_ID',
          message: 'userId is required',
          statusCode: 400,
        },
      };
    }

    if (!category) {
      return {
        ok: false,
        error: {
          code: 'INVALID_CATEGORY',
          message: 'category is required',
          statusCode: 400,
        },
      };
    }

    if (!isPositiveFiniteNumber(input.amount)) {
      return {
        ok: false,
        error: {
          code: 'INVALID_AMOUNT',
          message: 'amount must be a positive finite number',
          statusCode: 400,
        },
      };
    }

    if (!isPositiveFiniteNumber(input.budgetLimit)) {
      return {
        ok: false,
        error: {
          code: 'INVALID_BUDGET_LIMIT',
          message: 'budgetLimit must be a positive finite number',
          statusCode: 400,
        },
      };
    }

    const previousSpent =
      input.currentSpent === undefined ? 0 : input.currentSpent;
    if (!isNonNegativeFiniteNumber(previousSpent)) {
      return {
        ok: false,
        error: {
          code: 'INVALID_CURRENT_SPENT',
          message: 'currentSpent must be a non-negative finite number',
          statusCode: 400,
        },
      };
    }

    const newSpent = roundCurrency(previousSpent + input.amount);
    const budgetLimit = roundCurrency(input.budgetLimit);
    const exceeded = newSpent > budgetLimit;

    if (!exceeded) {
      return {
        ok: true,
        data: {
          exceeded: false,
          newSpent,
          budgetLimit,
          remainingBudget: roundCurrency(budgetLimit - newSpent),
          alert: null,
        },
      };
    }

    const excessAmount = roundCurrency(newSpent - budgetLimit);
    const currency =
      typeof input.currency === 'string' && input.currency.trim()
        ? input.currency.trim().toUpperCase()
        : 'USD';
    const severity = excessAmount >= budgetLimit * 0.25 ? 'critical' : 'warning';

    const alert: OverspendingAlert = {
      id: randomUUID(),
      userId,
      category,
      ...(typeof input.transactionId === 'string' && input.transactionId.trim()
        ? { transactionId: input.transactionId.trim() }
        : {}),
      amount: roundCurrency(input.amount),
      previousSpent: roundCurrency(previousSpent),
      newSpent,
      budgetLimit,
      excessAmount,
      currency,
      severity,
      message: `Overspending alert in "${category}": spent ${newSpent} ${currency} (limit ${budgetLimit} ${currency}, exceeded by ${excessAmount} ${currency})`,
      createdAt: new Date().toISOString(),
    };

    store.saveAlert(alert);
    logger.warn('overspending_alert_generated', {
      alertId: alert.id,
      userId,
      category,
      excessAmount,
      severity,
    });

    return {
      ok: true,
      data: {
        exceeded: true,
        newSpent,
        budgetLimit,
        remainingBudget: 0,
        alert,
      },
    };
  };

  const listAlerts = (userId: string): Result<OverspendingAlert[]> => {
    const trimmed = userId.trim();
    if (!trimmed) {
      return {
        ok: false,
        error: {
          code: 'INVALID_USER_ID',
          message: 'userId query parameter is required',
          statusCode: 400,
        },
      };
    }
    return { ok: true, data: store.listAlertsByUser(trimmed) };
  };

  return {
    processTransactionEvent,
    listAlerts,
  };
};
