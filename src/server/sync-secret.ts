import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const secretFilePath = path.resolve(__dirname, '../../.sync-secret');

let cachedSecret: string | null = null;

/**
 * Returns the shared internal sync secret used between server.ts,
 * admin-server.ts, and products-server.ts.
 *
 * Uses process.env.INTERNAL_SYNC_SECRET when explicitly set (recommended in
 * multi-host deployments). Otherwise generates and persists a random 256-bit
 * hex secret in the gitignored `.sync-secret` file (mode 0600) so live sync
 * works automatically on the same machine without manual setup.
 */
export function getInternalSyncSecret(): string {
  const fromEnv = process.env['INTERNAL_SYNC_SECRET']?.trim();
  if (fromEnv) {
    return fromEnv;
  }

  if (cachedSecret) {
    return cachedSecret;
  }

  try {
    const existing = fs.readFileSync(secretFilePath, 'utf8').trim();
    if (existing.length >= 32) {
      cachedSecret = existing;
      return existing;
    }
  } catch {
    // File does not exist yet; create it atomically below.
  }

  const generated = crypto.randomBytes(32).toString('hex');
  try {
    fs.writeFileSync(secretFilePath, generated, { mode: 0o600, flag: 'wx' });
    cachedSecret = generated;
    return generated;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'EEXIST') {
      const existing = fs.readFileSync(secretFilePath, 'utf8').trim();
      if (existing.length >= 32) {
        cachedSecret = existing;
        return existing;
      }
    }
    cachedSecret = generated;
    return generated;
  }
}
