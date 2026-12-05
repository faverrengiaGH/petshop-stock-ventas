import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const KEY_LENGTH = 64;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1 } as const;

function deriveKey(plain: string, saltHex: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(plain, saltHex, KEY_LENGTH, SCRYPT_OPTIONS, (err, derived) => {
      if (err) reject(err);
      else resolve(derived);
    });
  });
}

export async function hashPassword(plain: string): Promise<string> {
  const saltHex = randomBytes(16).toString('hex');
  const derived = await deriveKey(plain, saltHex);
  return `scrypt$${saltHex}$${derived.toString('hex')}`;
}

export async function verifyPassword(plain: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;

  const [, saltHex, expectedHex] = parts;
  if (!saltHex || !expectedHex) return false;

  const expected = Buffer.from(expectedHex, 'hex');
  if (expected.length !== KEY_LENGTH) return false;

  const actual = await deriveKey(plain, saltHex);
  return timingSafeEqual(actual, expected);
}
