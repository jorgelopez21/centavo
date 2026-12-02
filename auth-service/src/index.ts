import { resolveSessionConfig } from './auth/session.js';
import { createAuthServer } from './http/server.js';
import { createAuthService } from './services/authService.js';
import { createUserStore } from './store/userStore.js';
import { createLogger } from './utils/logger.js';

const PORT = Number(process.env.PORT ?? 3001);

const start = (): void => {
  const logger = createLogger('auth-service');
  const sessionConfig = resolveSessionConfig();
  const userStore = createUserStore();
  const authService = createAuthService({ userStore, sessionConfig, logger });
  const server = createAuthServer({ authService, logger });

  server.listen(PORT, () => {
    logger.info('auth_service_started', { port: PORT });
  });
};

start();
