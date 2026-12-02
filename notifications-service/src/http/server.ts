import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { NotificationService } from '../services/notificationService.js';
import type { Result, TransactionEventInput } from '../types.js';
import type { Logger } from '../utils/logger.js';

const MAX_BODY_BYTES = 16 * 1024;

const sendJson = (
  res: ServerResponse,
  statusCode: number,
  body: unknown,
): void => {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(body));
};

const sendResult = <T>(
  res: ServerResponse,
  successStatus: number,
  result: Result<T>,
): void => {
  if (!result.ok) {
    sendJson(res, result.error.statusCode, {
      error: { code: result.error.code, message: result.error.message },
    });
    return;
  }
  sendJson(res, successStatus, result.data);
};

const readJsonBody = (req: IncomingMessage): Promise<Record<string, unknown>> =>
  new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;

    req.on('data', (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8').trim();
        if (!raw) {
          resolve({});
          return;
        }
        const parsed: unknown = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(new Error('INVALID_JSON'));
          return;
        }
        resolve(parsed as Record<string, unknown>);
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });

    req.on('error', (err) => reject(err));
  });

export interface NotificationsServerDeps {
  notificationService: NotificationService;
  logger: Logger;
}

/**
 * Creates the HTTP server for notifications-service.
 */
export const createNotificationsServer = ({
  notificationService,
  logger,
}: NotificationsServerDeps): Server =>
  createServer(async (req, res) => {
    const method = req.method ?? 'GET';
    const url = new URL(req.url ?? '/', 'http://localhost');
    const path = url.pathname;

    try {
      if (method === 'GET' && path === '/health') {
        sendJson(res, 200, { status: 'ok', service: 'notifications-service' });
        return;
      }

      if (method === 'POST' && path === '/events/transactions') {
        const body = await readJsonBody(req);
        const result = notificationService.processTransactionEvent(
          body as Partial<TransactionEventInput>,
        );
        const statusCode = result.ok && result.data.exceeded ? 201 : 200;
        sendResult(res, statusCode, result);
        return;
      }

      if (method === 'GET' && path === '/alerts') {
        const userId = url.searchParams.get('userId') ?? '';
        const result = notificationService.listAlerts(userId);
        if (!result.ok) {
          sendResult(res, 400, result);
          return;
        }
        sendJson(res, 200, { alerts: result.data });
        return;
      }

      sendJson(res, 404, {
        error: { code: 'NOT_FOUND', message: 'Route not found' },
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
        sendJson(res, 413, {
          error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body too large' },
        });
        return;
      }
      if (err instanceof Error && err.message === 'INVALID_JSON') {
        sendJson(res, 400, {
          error: { code: 'INVALID_JSON', message: 'Invalid JSON body' },
        });
        return;
      }
      logger.error('unhandled_server_error', {
        message: err instanceof Error ? err.message : 'Unknown error',
      });
      sendJson(res, 500, {
        error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
      });
    }
  });
