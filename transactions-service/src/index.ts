import { createTransactionsServer } from './http/server.js';
import { createTransactionService } from './services/transactionService.js';
import { createTransactionStore } from './store/transactionStore.js';
import { createLogger } from './utils/logger.js';

const PORT = Number(process.env.PORT ?? 3002);

const start = (): void => {
  const logger = createLogger('transactions-service');
  const store = createTransactionStore();
  const transactionService = createTransactionService({ store, logger });
  const server = createTransactionsServer({ transactionService, logger });

  server.listen(PORT, () => {
    logger.info('transactions_service_started', { port: PORT });
  });
};

start();
