import { randomUUID } from 'node:crypto';
import type { BudgetStore } from '../store/budgetStore.js';
import {
  CATEGORIES,
  PERIODS,
  type Budget,
  type Category,
  type CreateBudgetInput,
  type ListFilter,
  type Period,
  type Result,
} from '../types.js';
import type { Logger } from '../utils/logger.js';

export interface BudgetService {
  create: (input: CreateBudgetInput) => Promise<Result<Budget>>;
  list: (filter?: ListFilter) => Promise<Result<Budget[]>>;
}

export interface BudgetServiceDeps {
  store: BudgetStore;
  logger: Logger;
}

const isValidCategory = (value: unknown): value is Category =>
  typeof value === 'string' && (CATEGORIES as readonly string[]).includes(value);

const isValidPeriod = (value: unknown): value is Period =>
  typeof value === 'string' && (PERIODS as readonly string[]).includes(value);

const isPositiveFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0;

/**
 * Creates the budget domain service with input validation.
 */
export const createBudgetService = ({
  store,
  logger,
}: BudgetServiceDeps): BudgetService => ({
  create: async (input: CreateBudgetInput): Promise<Result<Budget>> => {
    if (!isValidCategory(input.category)) {
      return {
        ok: false,
        error: {
          code: 'INVALID_INPUT',
          statusCode: 400,
          message: `Invalid category. Must be one of: ${CATEGORIES.join(', ')}`,
        },
      };
    }

    if (!isPositiveFiniteNumber(input.limitAmount)) {
      return {
        ok: false,
        error: {
          code: 'INVALID_INPUT',
          statusCode: 400,
          message: 'limitAmount must be a positive finite number',
        },
      };
    }

    if (!isValidPeriod(input.period)) {
      return {
        ok: false,
        error: {
          code: 'INVALID_INPUT',
          statusCode: 400,
          message: `Invalid period. Must be one of: ${PERIODS.join(', ')}`,
        },
      };
    }

    const budget: Budget = {
      id: randomUUID(),
      category: input.category,
      limitAmount: input.limitAmount,
      period: input.period,
      createdAt: new Date().toISOString(),
    };

    const created = await store.create(budget);
    logger.info('budget_created', {
      id: created.id,
      category: created.category,
      period: created.period,
    });

    return { ok: true, data: created };
  },

  list: async (filter?: ListFilter): Promise<Result<Budget[]>> => {
    if (filter?.category !== undefined && !isValidCategory(filter.category)) {
      return {
        ok: false,
        error: {
          code: 'INVALID_INPUT',
          statusCode: 400,
          message: `Invalid category filter. Must be one of: ${CATEGORIES.join(', ')}`,
        },
      };
    }

    if (filter?.period !== undefined && !isValidPeriod(filter.period)) {
      return {
        ok: false,
        error: {
          code: 'INVALID_INPUT',
          statusCode: 400,
          message: `Invalid period filter. Must be one of: ${PERIODS.join(', ')}`,
        },
      };
    }

    const budgets = await store.list(filter);
    return { ok: true, data: budgets };
  },
});
