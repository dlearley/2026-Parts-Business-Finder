import { randomBytes, createHash } from 'crypto';

export function generateAPIKey(): { rawKey: string; hashedKey: string } {
  const prefix = 'pf_';
  const buffer = randomBytes(32);
  const rawKey = prefix + buffer.toString('hex');
  const hashedKey = createHash('sha256').update(rawKey).digest('hex');
  
  return { rawKey, hashedKey };
}
