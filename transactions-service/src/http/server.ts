import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { TransactionService } from '../services/transactionService.js';
import type { Result } from '../types.js';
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

export interface TransactionsServerDeps {
  transactionService: TransactionService;
  logger: Logger;
}

/**
 * Creates the functional HTTP server for transactions-service.
 */
export const createTransactionsServer = ({
  transactionService,
  logger,
}: TransactionsServerDeps): Server => {
  const handleRequest = async (
    req: IncomingMessage,
    res: ServerResponse,
  ): Promise<void> => {
    const method = req.method ?? 'GET';
    const url = new URL(req.url ?? '/', 'http://localhost');
    const urlPath = url.pathname;

    if (method === 'GET' && urlPath === '/health') {
      sendJson(res, 200, { status: 'ok', service: 'transactions-service' });
      return;
    }

    if (method === 'POST' && urlPath === '/transactions') {
      const body = await readJsonBody(req);
      const result = await transactionService.create({
        amount: body.amount,
        category: body.category,
        date: body.date,
        description: body.description,
      });
      sendResult(res, 201, result);
      return;
    }

    if (method === 'GET' && urlPath === '/transactions') {
      const p = url.searchParams;
      const result = await transactionService.list({
        ...(p.get('category') ? { category: p.get('category') as string } : {}),
        ...(p.get('from') ? { from: p.get('from') as string } : {}),
        ...(p.get('to') ? { to: p.get('to') as string } : {}),
      });
      sendResult(res, 200, result);
      return;
    }

    sendJson(res, 404, {
      error: {
        code: 'NOT_FOUND',
        message: 'Ruta no encontrada',
      },
    });
  };

  return createServer((req, res) => {
    void handleRequest(req, res).catch((err: unknown) => {
      const message = err instanceof Error ? err.message : 'UNKNOWN_ERROR';
      if (message === 'PAYLOAD_TOO_LARGE') {
        sendJson(res, 413, {
          error: { code: 'PAYLOAD_TOO_LARGE', message: 'Cuerpo demasiado grande' },
        });
        return;
      }
      if (message === 'INVALID_JSON') {
        sendJson(res, 400, {
          error: { code: 'INVALID_JSON', message: 'JSON inválido' },
        });
        return;
      }
      logger.error('unhandled_request_error', { reason: message });
      sendJson(res, 500, {
        error: { code: 'INTERNAL_ERROR', message: 'Error interno del servidor' },
      });
    });
  });
};
