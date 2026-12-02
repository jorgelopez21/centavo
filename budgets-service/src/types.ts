export const CATEGORIES = [
  'alimentacion',
  'transporte',
  'servicios',
  'ocio',
  'otros',
] as const;

export type Category = (typeof CATEGORIES)[number];

export const PERIODS = ['weekly', 'monthly', 'yearly'] as const;

export type Period = (typeof PERIODS)[number];

export interface Budget {
  id: string;
  category: Category;
  limitAmount: number;
  period: Period;
  createdAt: string;
}

export interface CreateBudgetInput {
  category: unknown;
  limitAmount: unknown;
  period: unknown;
}

export interface ListFilter {
  category?: string;
  period?: string;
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
