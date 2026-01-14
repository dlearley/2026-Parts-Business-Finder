import crypto from 'crypto';

const ENCRYPTION_KEY = Buffer.from(
  process.env.ENCRYPTION_KEY || crypto.randomBytes(32).toString('hex').substring(0, 64),
  'hex',
);
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const SALT_LENGTH = 64;
const TAG_LENGTH = 16;
const TAG_POSITION = SALT_LENGTH + IV_LENGTH;
const ENCRYPTED_POSITION = TAG_POSITION + TAG_LENGTH;

export class EncryptionService {
  static getKey(): Buffer {
    return ENCRYPTION_KEY;
  }

  static generateKey(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  static encrypt(plaintext: string): string {
    try {
      const iv = crypto.randomBytes(IV_LENGTH);
      const salt = crypto.randomBytes(SALT_LENGTH);

      const key = crypto.pbkdf2Sync(ENCRYPTION_KEY, salt, 100000, 32, 'sha512');

      const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

      let encrypted = cipher.update(plaintext, 'utf8', 'hex');
      encrypted += cipher.final('hex');

      const tag = cipher.getAuthTag();

      return Buffer.concat([salt, iv, tag, Buffer.from(encrypted, 'hex')]).toString('base64');
    } catch (error) {
      throw new Error(`Encryption failed: ${error}`);
    }
  }

  static decrypt(ciphertext: string): string {
    try {
      const buffer = Buffer.from(ciphertext, 'base64');

      const salt = buffer.slice(0, SALT_LENGTH);
      const iv = buffer.slice(SALT_LENGTH, TAG_POSITION);
      const tag = buffer.slice(TAG_POSITION, ENCRYPTED_POSITION);
      const encrypted = buffer.slice(ENCRYPTED_POSITION);

      const key = crypto.pbkdf2Sync(ENCRYPTION_KEY, salt, 100000, 32, 'sha512');

      const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
      decipher.setAuthTag(tag);

      let decrypted = decipher.update(encrypted);
      decrypted = Buffer.concat([decrypted, decipher.final()]);

      return decrypted.toString('utf8');
    } catch (error) {
      throw new Error(`Decryption failed: ${error}`);
    }
  }

  static encryptObject<T extends Record<string, any>>(obj: T): string {
    return EncryptionService.encrypt(JSON.stringify(obj));
  }

  static decryptObject<T extends Record<string, any>>(ciphertext: string): T {
    const decrypted = EncryptionService.decrypt(ciphertext);
    return JSON.parse(decrypted) as T;
  }

  static encryptPII(data: string): string {
    return EncryptionService.encrypt(data);
  }

  static decryptPII(ciphertext: string): string {
    return EncryptionService.decrypt(ciphertext);
  }

  static hash(data: string): string {
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  static generateSecureToken(length: number = 32): string {
    return crypto.randomBytes(length).toString('hex');
  }

  static generateCSRFToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  static verifyCSRFToken(token: string, storedToken: string): boolean {
    return token === storedToken;
  }

  static hashPasswordWithSalt(password: string, salt: string): string {
    const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512');
    return hash.toString('hex');
  }

  static generateSalt(): string {
    return crypto.randomBytes(SALT_LENGTH).toString('hex');
  }

  static generateApiKey(): string {
    const prefix = 'pbf_';
    const key = crypto.randomBytes(32).toString('hex');
    return `${prefix}${key}`;
  }

  static maskEmail(email: string): string {
    const [username, domain] = email.split('@');
    if (username.length <= 2) {
      return `${username[0]}***@${domain}`;
    }
    return `${username[0]}${username[1]}***@${domain}`;
  }

  static maskPhoneNumber(phone: string): string {
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length < 4) {
      return '***';
    }
    return `***${cleaned.slice(-4)}`;
  }

  static maskSSN(ssn: string): string {
    const cleaned = ssn.replace(/\D/g, '');
    if (cleaned.length !== 9) {
      return '***-**-****';
    }
    return `***-**-${cleaned.slice(-4)}`;
  }

  static maskCreditCard(cardNumber: string): string {
    const cleaned = cardNumber.replace(/\D/g, '');
    if (cleaned.length < 4) {
      return '****';
    }
    return `****${cleaned.slice(-4)}`;
  }

  static isValidEncryptedData(data: string): boolean {
    try {
      const buffer = Buffer.from(data, 'base64');
      return buffer.length >= SALT_LENGTH + IV_LENGTH + TAG_LENGTH;
    } catch {
      return false;
    }
  }

  static generateNonce(): string {
    return crypto.randomBytes(16).toString('hex');
  }

  static hmacSign(data: string, secret: string = ENCRYPTION_KEY.toString('hex')): string {
    return crypto.createHmac('sha256', secret).update(data).digest('hex');
  }

  static hmacVerify(data: string, signature: string, secret: string = ENCRYPTION_KEY.toString('hex')): boolean {
    const expected = crypto.createHmac('sha256', secret).update(data).digest('hex');
    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  }
}

export default EncryptionService;
