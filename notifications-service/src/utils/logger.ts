export interface Logger {
  info: (event: string, meta?: Record<string, unknown>) => void;
  warn: (event: string, meta?: Record<string, unknown>) => void;
  error: (event: string, meta?: Record<string, unknown>) => void;
}

export const createLogger = (service: string): Logger => {
  const log = (
    level: 'info' | 'warn' | 'error',
    event: string,
    meta?: Record<string, unknown>,
  ): void => {
    const entry = {
      timestamp: new Date().toISOString(),
      level,
      service,
      event,
      ...(meta ?? {}),
    };
    const line = JSON.stringify(entry);
    if (level === 'error') {
      console.error(line);
      return;
    }
    console.log(line);
  };

  return {
    info: (event, meta) => log('info', event, meta),
    warn: (event, meta) => log('warn', event, meta),
    error: (event, meta) => log('error', event, meta),
  };
};
