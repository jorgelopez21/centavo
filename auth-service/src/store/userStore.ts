import type { UserRecord } from '../types.js';

export interface UserStore {
  findByEmail: (email: string) => Promise<UserRecord | null>;
  findById: (id: string) => Promise<UserRecord | null>;
  createUser: (user: UserRecord) => Promise<UserRecord>;
  clear: () => Promise<void>;
}

/**
 * Creates a functional in-memory user store.
 */
export const createUserStore = (): UserStore => {
  const usersById = new Map<string, UserRecord>();
  const userIdsByEmail = new Map<string, string>();

  return {
    findByEmail: async (email: string) => {
      const normalized = email.trim().toLowerCase();
      const id = userIdsByEmail.get(normalized);
      if (!id) {
        return null;
      }
      return usersById.get(id) ?? null;
    },

    findById: async (id: string) => {
      return usersById.get(id) ?? null;
    },

    createUser: async (user: UserRecord) => {
      const normalized = user.email.trim().toLowerCase();
      if (userIdsByEmail.has(normalized)) {
        throw new Error('USER_ALREADY_EXISTS');
      }
      const stored: UserRecord = { ...user, email: normalized };
      usersById.set(stored.id, stored);
      userIdsByEmail.set(normalized, stored.id);
      return stored;
    },

    clear: async () => {
      usersById.clear();
      userIdsByEmail.clear();
    },
  };
};
