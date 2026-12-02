import type { Budget, ListFilter } from '../types.js';

export interface BudgetStore {
  create: (budget: Budget) => Promise<Budget>;
  list: (filter?: ListFilter) => Promise<Budget[]>;
}

/**
 * Creates an in-memory store for category budgets.
 */
export const createBudgetStore = (): BudgetStore => {
  const items: Budget[] = [];

  return {
    create: async (budget: Budget): Promise<Budget> => {
      items.push(budget);
      return budget;
    },

    list: async (filter?: ListFilter): Promise<Budget[]> => {
      return items.filter((item) => {
        if (filter?.category && item.category !== filter.category) {
          return false;
        }
        if (filter?.period && item.period !== filter.period) {
          return false;
        }
        return true;
      });
    },
  };
};
