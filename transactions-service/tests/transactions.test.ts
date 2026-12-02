import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTransactionsServer } from '../src/http/server.js';
import { createTransactionService } from '../src/services/transactionService.js';
import { createTransactionStore } from '../src/store/transactionStore.js';

const setup = async () => {
  const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  const transactionService = createTransactionService({
    store: createTransactionStore(),
    logger,
  });
  const server = createTransactionsServer({ transactionService, logger });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { server, base };
};

let current: Awaited<ReturnType<typeof setup>> | undefined;
afterEach(() => {
  current?.server.close();
});

const post = (base: string, body: unknown) =>
  fetch(`${base}/transactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

describe('transactions-service', () => {
  it('creates and lists transactions with filters', async () => {
    current = await setup();
    const { base } = current;
    expect((await post(base, { amount: 12.5, category: 'ocio', date: '2026-11-30' })).status).toBe(201);
    await post(base, { amount: 40, category: 'transporte', date: '2026-12-01' });

    const all = (await (await fetch(`${base}/transactions`)).json()) as unknown[];
    expect(all).toHaveLength(2);
    const filtered = (await (await fetch(`${base}/transactions?category=ocio`)).json()) as unknown[];
    expect(filtered).toHaveLength(1);
  });

  it('rejects invalid input', async () => {
    current = await setup();
    const { base } = current;
    expect((await post(base, { amount: -1, category: 'ocio', date: '2026-11-30' })).status).toBe(400);
    expect((await post(base, { amount: 1, category: 'x', date: '2026-11-30' })).status).toBe(400);
    expect((await post(base, { amount: 1, category: 'ocio', date: '2026-02-31' })).status).toBe(400);
    expect((await fetch(`${base}/transactions?from=bad`)).status).toBe(400);
  });

  it('serves health', async () => {
    current = await setup();
    expect((await fetch(`${current.base}/health`)).status).toBe(200);
  });
});
