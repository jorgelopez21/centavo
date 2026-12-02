export const CATEGORIES = [
  'alimentacion',
  'transporte',
  'servicios',
  'ocio',
  'otros',
] as const;

export type Category = (typeof CATEGORIES)[number];

export interface Transaction {
  id: string;
  amount: number;
  category: Category;
  date: string; // YYYY-MM-DD
  description?: string;
  createdAt: string;
}

export interface CreateTransactionInput {
  amount: unknown;
  category: unknown;
  date: unknown;
  description?: unknown;
}

export interface ListFilter {
  category?: string;
  from?: string;
  to?: string;
}

export type ErrorCode = 'INVALID_INPUT' | 'INTERNAL_ERROR';

export interface Failure {
  ok: false;
  error: { code: ErrorCode; statusCode: number; message: string };
}

export interface Success<T> {
  ok: true;
  data: T;
}

export type Result<T> = Success<T> | Failure;
