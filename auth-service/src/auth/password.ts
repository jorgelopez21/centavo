import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const SALT_BYTES = 16;
const KEY_LENGTH = 64;
const SCRYPT_OPTIONS = {
  N: 16384,
  r: 8,
  p: 1,
} as const;

const deriveKey = (password: string, saltHex: string): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    scrypt(password, saltHex, KEY_LENGTH, SCRYPT_OPTIONS, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(derivedKey);
    });
  });

/**
 * Hashes a plain-text password using scrypt with a random 16-byte salt.
 */
export const hashPassword = async (password: string): Promise<string> => {
  const saltHex = randomBytes(SALT_BYTES).toString('hex');
  const derivedKey = await deriveKey(password, saltHex);
  return `${saltHex}:${derivedKey.toString('hex')}`;
};

/**
 * Verifies a plain-text password against a stored scrypt hash in constant time.
 */
export const verifyPassword = async (
  password: string,
  storedHash: string,
): Promise<boolean> => {
  const parts = storedHash.split(':');
  if (parts.length !== 2) {
    return false;
  }

  const [saltHex, expectedHex] = parts;
  if (!saltHex || !expectedHex) {
    return false;
  }

  const expectedBuffer = Buffer.from(expectedHex, 'hex');
  if (expectedBuffer.length !== KEY_LENGTH) {
    return false;
  }

  const derivedKey = await deriveKey(password, saltHex);
  return timingSafeEqual(derivedKey, expectedBuffer);
};
