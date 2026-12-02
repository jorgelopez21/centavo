import { randomUUID } from 'node:crypto';
import type { TransactionStore } from '../store/transactionStore.js';
import {
  CATEGORIES,
  type Category,
  type CreateTransactionInput,
  type Failure,
  type ListFilter,
  type Result,
  type Transaction,
} from '../types.js';
import type { Logger } from '../utils/logger.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const invalid = (message: string): Failure => ({
  ok: false,
  error: { code: 'INVALID_INPUT', statusCode: 400, message },
});

const isValidDate = (value: string): boolean =>
  DATE_RE.test(value) &&
  new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

const isCategory = (value: unknown): value is Category =>
  typeof value === 'string' && (CATEGORIES as readonly string[]).includes(value);

export interface TransactionService {
  create: (input: CreateTransactionInput) => Promise<Result<Transaction>>;
  list: (filter?: ListFilter) => Promise<Result<Transaction[]>>;
}

export interface TransactionServiceDeps {
  store: TransactionStore;
  logger: Logger;
}

export const createTransactionService = ({
  store,
  logger,
}: TransactionServiceDeps): TransactionService => ({
  create: async (input) => {
    const { amount, category, date, description } = input;
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
      return invalid('El monto debe ser un número mayor a 0');
    }
    if (!isCategory(category)) {
      return invalid(`Categoría inválida. Permitidas: ${CATEGORIES.join(', ')}`);
    }
    if (typeof date !== 'string' || !isValidDate(date)) {
      return invalid('La fecha debe tener formato YYYY-MM-DD válido');
    }
    if (
      description !== undefined &&
      (typeof description !== 'string' || description.length > 200)
    ) {
      return invalid('La descripción debe ser texto de máximo 200 caracteres');
    }

    const tx: Transaction = {
      id: randomUUID(),
      amount: Math.round(amount * 100) / 100,
      category,
      date,
      ...(description ? { description: description.trim() } : {}),
      createdAt: new Date().toISOString(),
    };
    await store.create(tx);
    logger.info('transaction_created', { id: tx.id, category: tx.category });
    return { ok: true, data: tx };
  },

  list: async (filter = {}) => {
    const { category, from, to } = filter;
    if (category !== undefined && !isCategory(category)) {
      return invalid('Categoría inválida');
    }
    if ((from !== undefined && !isValidDate(from)) || (to !== undefined && !isValidDate(to))) {
      return invalid('Los filtros from/to deben tener formato YYYY-MM-DD');
    }
    const all = await store.list();
    const data = all
      .filter((t) => (category ? t.category === category : true))
      .filter((t) => (from ? t.date >= from : true))
      .filter((t) => (to ? t.date <= to : true))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
    return { ok: true, data };
  },
});
