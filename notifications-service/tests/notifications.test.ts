import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createNotificationsServer } from '../src/http/server.js';
import { createNotificationService } from '../src/services/notificationService.js';
import { createAlertStore } from '../src/store/alertStore.js';
import { createLogger } from '../src/utils/logger.js';

describe('notifications-service', () => {
  const store = createAlertStore();
  const logger = createLogger('notifications-service-test');
  const notificationService = createNotificationService({ store, logger });
  const server = createNotificationsServer({ notificationService, logger });

  let baseUrl = '';

  beforeAll(async () => {
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const address = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${address.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  });

  beforeEach(() => {
    store.clear();
  });

  it('returns ok on GET /health', async () => {
    const res = await fetch(`${baseUrl}/health`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; service: string };
    expect(body).toEqual({ status: 'ok', service: 'notifications-service' });
  });

  it('evaluates transaction within budget without generating an alert', async () => {
    const res = await fetch(`${baseUrl}/events/transactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: 'user-1',
        category: 'alimentacion',
        amount: 45.5,
        currentSpent: 100,
        budgetLimit: 200,
        transactionId: 'tx-101',
      }),
    });

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      exceeded: boolean;
      newSpent: number;
      budgetLimit: number;
      remainingBudget: number;
      alert: unknown;
    };
    expect(body.exceeded).toBe(false);
    expect(body.newSpent).toBe(145.5);
    expect(body.remainingBudget).toBe(54.5);
    expect(body.alert).toBeNull();
  });

  it('generates an overspending alert when transaction exceeds category budget', async () => {
    const res = await fetch(`${baseUrl}/events/transactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: 'user-1',
        category: 'ocio',
        amount: 80,
        currentSpent: 150,
        budgetLimit: 200,
        transactionId: 'tx-202',
        currency: 'eur',
      }),
    });

    expect(res.status).toBe(201);
    const body = (await res.json()) as {
      exceeded: boolean;
      newSpent: number;
      remainingBudget: number;
      alert: {
        id: string;
        userId: string;
        category: string;
        transactionId: string;
        excessAmount: number;
        currency: string;
        severity: string;
      };
    };

    expect(body.exceeded).toBe(true);
    expect(body.newSpent).toBe(230);
    expect(body.remainingBudget).toBe(0);
    expect(body.alert.userId).toBe('user-1');
    expect(body.alert.category).toBe('ocio');
    expect(body.alert.transactionId).toBe('tx-202');
    expect(body.alert.excessAmount).toBe(30);
    expect(body.alert.currency).toBe('EUR');
    expect(body.alert.severity).toBe('warning');

    const listRes = await fetch(`${baseUrl}/alerts?userId=user-1`);
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as { alerts: unknown[] };
    expect(listBody.alerts).toHaveLength(1);
  });

  it('marks alert as critical when excess is at least 25% of budgetLimit', async () => {
    const res = await fetch(`${baseUrl}/events/transactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: 'user-2',
        category: 'transporte',
        amount: 130,
        budgetLimit: 100,
      }),
    });

    expect(res.status).toBe(201);
    const body = (await res.json()) as {
      alert: { severity: string; excessAmount: number };
    };
    expect(body.alert.excessAmount).toBe(30);
    expect(body.alert.severity).toBe('critical');
  });

  it('returns 400 for invalid transaction event payloads', async () => {
    const res = await fetch(`${baseUrl}/events/transactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: 'user-1',
        category: 'alimentacion',
        amount: -10,
        budgetLimit: 100,
      }),
    });

    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe('INVALID_AMOUNT');
  });

  it('returns 400 on GET /alerts without userId', async () => {
    const res = await fetch(`${baseUrl}/alerts`);
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe('INVALID_USER_ID');
  });
});
