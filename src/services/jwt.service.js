import jwt from 'jsonwebtoken';
import { nanoid } from 'nanoid';
import { config } from '../config.js';

export class JwtService {
  constructor(db, logger) {
    this.db = db;
    this.logger = logger;
  }

  async generateAccessToken(user, scopes = []) {
    const jti = nanoid();
    const payload = {
      jti,
      sub: user.id.toString(),
      email: user.email,
      role: user.role,
      scopes,
      type: 'access'
    };

    const token = jwt.sign(payload, config.jwt.secret, {
      expiresIn: config.jwt.expiresIn
    });

    const decoded = jwt.decode(token);
    await this.storeToken(jti, user.id, 'access', scopes, new Date(decoded.exp * 1000));

    return token;
  }

  async generateRefreshToken(user, scopes = []) {
    const jti = nanoid();
    const payload = {
      jti,
      sub: user.id.toString(),
      type: 'refresh'
    };

    const token = jwt.sign(payload, config.jwt.secret, {
      expiresIn: config.jwt.refreshExpiresIn
    });

    const decoded = jwt.decode(token);
    await this.storeToken(jti, user.id, 'refresh', scopes, new Date(decoded.exp * 1000));

    return token;
  }

  async verifyToken(token) {
    try {
      const decoded = jwt.verify(token, config.jwt.secret);
      
      const result = await this.db.query(
        'SELECT * FROM jwt_tokens WHERE token_jti = $1 AND revoked_at IS NULL',
        [decoded.jti]
      );

      if (result.rows.length === 0) {
        return null;
      }

      const tokenRecord = result.rows[0];
      if (new Date(tokenRecord.expires_at) < new Date()) {
        return null;
      }

      return {
        userId: decoded.sub,
        email: decoded.email,
        role: decoded.role,
        scopes: decoded.scopes || tokenRecord.scopes,
        type: decoded.type,
        jti: decoded.jti
      };
    } catch (err) {
      this.logger.error({ err }, 'Token verification failed');
      return null;
    }
  }

  async storeToken(jti, userId, tokenType, scopes, expiresAt, ipAddress = null, userAgent = null) {
    await this.db.query(
      `INSERT INTO jwt_tokens (token_jti, user_id, token_type, scopes, expires_at, ip_address, user_agent)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [jti, userId, tokenType, scopes, expiresAt, ipAddress, userAgent]
    );
  }

  async revokeToken(jti, reason) {
    await this.db.query(
      'UPDATE jwt_tokens SET revoked_at = CURRENT_TIMESTAMP, revoked_reason = $2 WHERE token_jti = $1',
      [jti, reason]
    );
  }

  async revokeAllUserTokens(userId, reason) {
    await this.db.query(
      'UPDATE jwt_tokens SET revoked_at = CURRENT_TIMESTAMP, revoked_reason = $2 WHERE user_id = $1 AND revoked_at IS NULL',
      [userId, reason]
    );
  }

  async cleanExpiredTokens() {
    const result = await this.db.query(
      'DELETE FROM jwt_tokens WHERE expires_at < CURRENT_TIMESTAMP',
      []
    );
    return result.rowCount;
  }
}
