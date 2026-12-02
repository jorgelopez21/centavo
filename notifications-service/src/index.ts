import { createNotificationsServer } from './http/server.js';
import { createNotificationService } from './services/notificationService.js';
import { createAlertStore } from './store/alertStore.js';
import { createLogger } from './utils/logger.js';

const PORT = Number(process.env.PORT ?? 3004);

const start = (): void => {
  const logger = createLogger('notifications-service');
  const store = createAlertStore();
  const notificationService = createNotificationService({ store, logger });
  const server = createNotificationsServer({ notificationService, logger });

  server.listen(PORT, () => {
    logger.info('notifications_service_started', { port: PORT });
  });
};

start();
