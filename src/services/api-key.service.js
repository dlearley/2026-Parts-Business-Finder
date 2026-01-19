import crypto from 'node:crypto';
import argon2 from 'argon2';
import { nanoid } from 'nanoid';
import { config } from '../config.js';

export class ApiKeyService {
  constructor(db, logger) {
    this.db = db;
    this.logger = logger;
  }

  generateRawKey(environment = 'live') {
    const { prefix, length } = config.apiKeys;
    const randomPart = nanoid(length);
    return `${prefix}_${environment}_${randomPart}`;
  }

  hashKeySha256(rawKey) {
    return crypto.createHash('sha256').update(rawKey).digest('hex');
  }

  async hashKey(rawKey) {
    return argon2.hash(rawKey, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4
    });
  }

  async verifyKey(rawKey, hash) {
    try {
      return await argon2.verify(hash, rawKey);
    } catch (err) {
      this.logger.error({ err }, 'Error verifying API key');
      return false;
    }
  }

  async createApiKey(data) {
    const {
      name,
      description,
      tier = 'free',
      environment = 'live',
      scopes = [],
      userId,
      expiresAt,
      createdBy
    } = data;

    const rawKey = this.generateRawKey(environment);
    const keySha256 = this.hashKeySha256(rawKey);
    const keyHash = await this.hashKey(rawKey);
    const keyId = nanoid(16);
    const prefix = `${config.apiKeys.prefix}_${environment}`;

    const tierConfig = config.rateLimiting.tiers[tier] || config.rateLimiting.tiers.free;

    const result = await this.db.query(
      `INSERT INTO api_keys (
        key_id, key_sha256, key_hash, prefix, name, description, tier, environment,
        scopes, rate_limit_per_minute, monthly_quota, user_id,
        expires_at, created_by, is_active
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      RETURNING id, key_id, prefix, name, tier, environment, scopes, 
                rate_limit_per_minute, monthly_quota, created_at, expires_at`,
      [
        keyId,
        keySha256,
        keyHash,
        prefix,
        name,
        description,
        tier,
        environment,
        scopes,
        tierConfig.perMinute,
        tierConfig.monthlyQuota,
        userId,
        expiresAt,
        createdBy,
        true
      ]
    );

    const apiKey = result.rows[0];

    return {
      rawKey,
      ...apiKey
    };
  }

  async validateApiKey(rawKey) {
    const parts = rawKey.split('_');
    if (parts.length < 3 || parts[0] !== config.apiKeys.prefix) {
      return null;
    }

    const keySha256 = this.hashKeySha256(rawKey);

    const result = await this.db.query(
      `SELECT id, key_id, key_hash, name, tier, environment, scopes,
              rate_limit_per_minute, monthly_quota, user_id,
              ip_whitelist, ip_blacklist, is_active, expires_at,
              last_used_at, revoked_at
       FROM api_keys
       WHERE key_sha256 = $1 AND is_active = true AND revoked_at IS NULL`,
      [keySha256]
    );

    const row = result.rows[0];
    if (!row) {
      return null;
    }

    const isValid = await this.verifyKey(rawKey, row.key_hash);
    if (!isValid) {
      return null;
    }

    if (row.expires_at && new Date(row.expires_at) < new Date()) {
      return null;
    }

    await this.updateLastUsed(row.id);

    return {
      id: row.id,
      keyId: row.key_id,
      name: row.name,
      tier: row.tier,
      environment: row.environment,
      scopes: row.scopes || [],
      rateLimitPerMinute: row.rate_limit_per_minute,
      monthlyQuota: row.monthly_quota,
      userId: row.user_id,
      ipWhitelist: row.ip_whitelist,
      ipBlacklist: row.ip_blacklist
    };
  }

  async updateLastUsed(apiKeyId) {
    await this.db.query(
      'UPDATE api_keys SET last_used_at = CURRENT_TIMESTAMP WHERE id = $1',
      [apiKeyId]
    );
  }

  async revokeApiKey(keyId, revokedBy, reason) {
    const result = await this.db.query(
      `UPDATE api_keys
       SET revoked_at = CURRENT_TIMESTAMP, revoked_by = $2, revoke_reason = $3, is_active = false
       WHERE key_id = $1
       RETURNING id, key_id, name`,
      [keyId, revokedBy, reason]
    );

    return result.rows[0] || null;
  }

  async listApiKeys(filters = {}) {
    const { userId, environment, tier, isActive = true } = filters;
    const params = [];
    const conditions = [];
    let paramCount = 1;

    if (userId !== undefined) {
      conditions.push(`user_id = $${paramCount}`);
      params.push(userId);
      paramCount++;
    }

    if (environment) {
      conditions.push(`environment = $${paramCount}`);
      params.push(environment);
      paramCount++;
    }

    if (tier) {
      conditions.push(`tier = $${paramCount}`);
      params.push(tier);
      paramCount++;
    }

    if (isActive !== undefined) {
      conditions.push(`is_active = $${paramCount}`);
      params.push(isActive);
      paramCount++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await this.db.query(
      `SELECT id, key_id, prefix, name, description, tier, environment,
              scopes, rate_limit_per_minute, monthly_quota,
              is_active, created_at, last_used_at, expires_at, revoked_at
       FROM api_keys
       ${whereClause}
       ORDER BY created_at DESC`,
      params
    );

    return result.rows;
  }

  async rotateApiKey(keyId, createdBy) {
    const existing = await this.db.query(
      'SELECT * FROM api_keys WHERE key_id = $1',
      [keyId]
    );

    if (existing.rows.length === 0) {
      throw new Error('API key not found');
    }

    const oldKey = existing.rows[0];

    const newKey = await this.createApiKey({
      name: oldKey.name,
      description: `Rotated from ${keyId}`,
      tier: oldKey.tier,
      environment: oldKey.environment,
      scopes: oldKey.scopes,
      userId: oldKey.user_id,
      createdBy
    });

    const gracePeriodDate = new Date();
    gracePeriodDate.setDate(gracePeriodDate.getDate() + config.apiKeys.rotationGraceDays);

    await this.db.query(
      'UPDATE api_keys SET expires_at = $1 WHERE key_id = $2',
      [gracePeriodDate, keyId]
    );

    return {
      newKey,
      oldKeyExpiresAt: gracePeriodDate
    };
  }

  async getKeyUsageStats(apiKeyId, periodStart, periodEnd) {
    const result = await this.db.query(
      `SELECT
         COUNT(*) as request_count,
         AVG(response_time_ms) as avg_response_time,
         PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY response_time_ms) as p95_response_time,
         COUNT(*) FILTER (WHERE response_status >= 400) as error_count
       FROM api_request_logs
       WHERE api_key_id = $1
         AND created_at >= $2
         AND created_at < $3`,
      [apiKeyId, periodStart, periodEnd]
    );

    return result.rows[0];
  }
}
