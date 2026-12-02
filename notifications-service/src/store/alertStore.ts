import type { OverspendingAlert } from '../types.js';

export interface AlertStore {
  saveAlert: (alert: OverspendingAlert) => OverspendingAlert;
  listAlertsByUser: (userId: string) => OverspendingAlert[];
  clear: () => void;
}

/**
 * Creates an in-memory store for overspending alerts.
 */
export const createAlertStore = (): AlertStore => {
  const alerts: OverspendingAlert[] = [];

  return {
    saveAlert: (alert) => {
      alerts.push(alert);
      return alert;
    },
    listAlertsByUser: (userId) =>
      alerts.filter((alert) => alert.userId === userId),
    clear: () => {
      alerts.length = 0;
    },
  };
};
