import crypto from 'crypto';
import { env } from '../config/env';

// Derive 32-byte encryption key deterministically from the secret
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const SALT = 'job-portal-credentials-salt';
const KEY = crypto.scryptSync(env.JWT_ACCESS_SECRET, SALT, 32);

/**
 * Encrypt sensitive credentials (like third-party job portal passwords)
 * Uses AES-256-GCM with randomized IV and Authentication Tag
 */
export function encryptCredential(plainText: string): string {
  if (!plainText) return plainText;

  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, KEY, iv);

  let encrypted = cipher.update(plainText, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  const authTag = cipher.getAuthTag();

  // Format: iv:authTag:encryptedContent
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
}

/**
 * Decrypt sensitive credentials previously encrypted with encryptCredential
 * Returns plain text, or the original text if not in encrypted format
 */
export function decryptCredential(encryptedText: string | null | undefined): string | null {
  if (!encryptedText) return null;

  // Check if encrypted format matches iv:authTag:encrypted
  const parts = encryptedText.split(':');
  if (parts.length !== 3) {
    // If not in encrypted format (e.g. legacy plain text), return as is
    return encryptedText;
  }

  try {
    const [ivHex, authTagHex, encryptedHex] = parts;
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');

    const decipher = crypto.createDecipheriv(ALGORITHM, KEY, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  } catch {
    return null;
  }
}
