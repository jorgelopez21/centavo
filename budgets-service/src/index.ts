import { createBudgetsServer } from './http/server.js';
import { createBudgetService } from './services/budgetService.js';
import { createBudgetStore } from './store/budgetStore.js';
import { createLogger } from './utils/logger.js';

const PORT = Number(process.env.PORT ?? 3003);

const start = (): void => {
  const logger = createLogger('budgets-service');
  const store = createBudgetStore();
  const budgetService = createBudgetService({ store, logger });
  const server = createBudgetsServer({ budgetService, logger });

  server.listen(PORT, () => {
    logger.info('budgets_service_started', { port: PORT });
  });
};

start();
