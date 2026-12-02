import type { Transaction } from '../types.js';

export interface TransactionStore {
  create: (tx: Transaction) => Promise<Transaction>;
  list: () => Promise<Transaction[]>;
  clear: () => Promise<void>;
}

/**
 * Creates a functional in-memory transaction store.
 */
export const createTransactionStore = (): TransactionStore => {
  const items = new Map<string, Transaction>();

  return {
    create: async (tx) => {
      items.set(tx.id, tx);
      return tx;
    },
    list: async () => [...items.values()],
    clear: async () => {
      items.clear();
    },
  };
};
