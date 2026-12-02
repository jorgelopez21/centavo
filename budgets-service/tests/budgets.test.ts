import { afterEach, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import { createBudgetsServer } from '../src/http/server.js';
import { createBudgetService } from '../src/services/budgetService.js';
import { createBudgetStore } from '../src/store/budgetStore.js';
import type { Logger } from '../src/utils/logger.js';

const noopLogger: Logger = {
  info: () => {},
  warn: () => {},
  error: () => {},
};

const startTestServer = async (): Promise<{ server: Server; baseUrl: string }> => {
  const store = createBudgetStore();
  const budgetService = createBudgetService({ store, logger: noopLogger });
  const server = createBudgetsServer({ budgetService, logger: noopLogger });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });

  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Failed to bind test server');
  }

  return { server, baseUrl: `http://127.0.0.1:${address.port}` };
};

describe('budgets-service HTTP API', () => {
  let activeServer: Server | undefined;

  afterEach(async () => {
    if (activeServer) {
      await new Promise<void>((resolve, reject) => {
        activeServer?.close((err) => (err ? reject(err) : resolve()));
      });
      activeServer = undefined;
    }
  });

  it('responds to GET /health', async () => {
    const { server, baseUrl } = await startTestServer();
    activeServer = server;

    const res = await fetch(`${baseUrl}/health`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok', service: 'budgets-service' });
  });

  it('creates a budget via POST /budgets and lists it via GET /budgets', async () => {
    const { server, baseUrl } = await startTestServer();
    activeServer = server;

    const createRes = await fetch(`${baseUrl}/budgets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category: 'alimentacion',
        limitAmount: 500,
        period: 'monthly',
      }),
    });

    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as {
      id: string;
      category: string;
      limitAmount: number;
      period: string;
      createdAt: string;
    };
    expect(created.id).toBeTruthy();
    expect(created.category).toBe('alimentacion');
    expect(created.limitAmount).toBe(500);
    expect(created.period).toBe('monthly');
    expect(created.createdAt).toBeTruthy();

    const listRes = await fetch(`${baseUrl}/budgets`);
    expect(listRes.status).toBe(200);
    const listed = (await listRes.json()) as { budgets: unknown[] };
    expect(listed.budgets).toHaveLength(1);
    expect(listed.budgets[0]).toEqual(created);
  });

  it('filters budgets by category and period', async () => {
    const { server, baseUrl } = await startTestServer();
    activeServer = server;

    await fetch(`${baseUrl}/budgets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category: 'alimentacion', limitAmount: 500, period: 'monthly' }),
    });
    await fetch(`${baseUrl}/budgets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category: 'ocio', limitAmount: 100, period: 'weekly' }),
    });

    const byCategory = await fetch(`${baseUrl}/budgets?category=ocio`);
    expect(byCategory.status).toBe(200);
    const byCategoryData = (await byCategory.json()) as { budgets: Array<{ category: string }> };
    expect(byCategoryData.budgets).toHaveLength(1);
    expect(byCategoryData.budgets[0]?.category).toBe('ocio');

    const byPeriod = await fetch(`${baseUrl}/budgets?period=monthly`);
    expect(byPeriod.status).toBe(200);
    const byPeriodData = (await byPeriod.json()) as { budgets: Array<{ period: string }> };
    expect(byPeriodData.budgets).toHaveLength(1);
    expect(byPeriodData.budgets[0]?.period).toBe('monthly');
  });

  it('rejects invalid budget inputs with 400', async () => {
    const { server, baseUrl } = await startTestServer();
    activeServer = server;

    const badCategory = await fetch(`${baseUrl}/budgets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category: 'invalid', limitAmount: 100, period: 'monthly' }),
    });
    expect(badCategory.status).toBe(400);

    const badAmount = await fetch(`${baseUrl}/budgets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category: 'ocio', limitAmount: -10, period: 'monthly' }),
    });
    expect(badAmount.status).toBe(400);

    const badPeriod = await fetch(`${baseUrl}/budgets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category: 'ocio', limitAmount: 100, period: 'daily' }),
    });
    expect(badPeriod.status).toBe(400);
  });

  it('returns 404 for unknown routes', async () => {
    const { server, baseUrl } = await startTestServer();
    activeServer = server;

    const res = await fetch(`${baseUrl}/unknown`);
    expect(res.status).toBe(404);
  });
});
