import jwt from 'jsonwebtoken';
import { customAlphabet } from 'nanoid';
import { prisma } from '@pbf/database';
import bcrypt from 'bcrypt';
import { promisify } from 'util';

import {
  TokenPayload,
  AuthResponse,
  UserDTO,
  Role,
  Permission,
} from '../types/auth.types';
import { config } from '../config/app.config';
import { logger } from '../utils/logger';

const generateJwtId = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', 21);

const signJwt = promisify<string, string, jwt.SignOptions>(jwt.sign);
const verifyJwt = promisify<string, string, jwt.VerifyOptions>(jwt.verify as any);

export class AuthService {
  private static instance: AuthService;

  // In-memory token blacklist cache
  private tokenBlacklist: Map<string, Date> = new Map();

  private constructor() {
    // Start cleanup interval
    this.startBlacklistCleanup();
  }

  public static getInstance(): AuthService {
    if (!AuthService.instance) {
      AuthService.instance = new AuthService();
    }
    return AuthService.instance;
  }

  /**
   * Generate JWT access and refresh tokens
   */
  async generateTokens(
    userId: string,
    email: string,
    organizationId: string,
    roles: string[]
  ): Promise<AuthResponse> {
    const jti = generateJwtId();
    const expiresIn = this.getAccessTokenExpiry();

    const payload: TokenPayload = {
      sub: userId,
      email,
      organizationId,
      roles,
      jti,
    };

    // Generate access token
    const accessToken = await this.generateAccessToken(payload);
    
    // Generate refresh token
    const refreshToken = await this.generateRefreshToken(payload);

    return {
      accessToken,
      refreshToken,
      expiresIn,
      tokenType: 'Bearer',
      user: await this.formatUserDTO(userId, email, organizationId, roles),
    };
  }

  /**
   * Generate access token
   */
  async generateAccessToken(payload: TokenPayload): Promise<string> {
    const token = await signJwt(
      payload,
      config.jwt.accessSecret,
      {
        algorithm: config.jwt.algorithm as jwt.Algorithm,
        expiresIn: config.jwt.accessExpiresIn,
        issuer: config.jwt.issuer,
        audience: config.jwt.audience,
      }
    );

    logger.debug('Generated access token', { userId: payload.sub, jti: payload.jti });
    return token;
  }

  /**
   * Generate refresh token
   */
  async generateRefreshToken(payload: TokenPayload): Promise<string> {
    const jti = generateJwtId();
    const familyId = generateJwtId(); // For token family tracking

    // Store refresh token in database
    await prisma.refreshToken.create({
      data: {
        jti,
        familyId,
        userId: payload.sub,
        expiresAt: new Date(Date.now() + this.getRefreshTokenExpiryMs()),
      },
    });

    const refreshPayload = {
      ...payload,
      jti,
    };

    const token = await signJwt(
      refreshPayload,
      config.jwt.refreshSecret,
      {
        algorithm: config.jwt.algorithm as jwt.Algorithm,
        expiresIn: config.jwt.refreshExpiresIn,
        issuer: config.jwt.issuer,
        audience: config.jwt.audience,
      }
    );

    logger.debug('Generated refresh token', { userId: payload.sub, jti });
    return token;
  }

  /**
   * Verify access token
   */
  async verifyAccessToken(token: string): Promise<TokenPayload> {
    try {
      // Check blacklist first
      const decoded = jwt.decode(token) as Partial<TokenPayload>;
      if (decoded?.jti && await this.isTokenBlacklisted(decoded.jti)) {
        throw new Error('Token has been revoked');
      }

      const payload = await verifyJwt(
        token,
        config.jwt.accessSecret,
        {
          issuer: config.jwt.issuer,
          audience: config.jwt.audience,
        }
      ) as TokenPayload;

      // Verify token is not blacklisted
      if (payload.jti && await this.isTokenBlacklisted(payload.jti)) {
        throw new Error('Token has been revoked');
      }

      return payload;
    } catch (error) {
      logger.warn('Access token verification failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Verify refresh token
   */
  async verifyRefreshToken(token: string): Promise<TokenPayload> {
    try {
      const payload = await verifyJwt(
        token,
        config.jwt.refreshSecret,
        {
          issuer: config.jwt.issuer,
          audience: config.jwt.audience,
        }
      ) as TokenPayload;

      // Check if refresh token exists and is valid
      const refreshToken = await prisma.refreshToken.findUnique({
        where: { jti: payload.jti },
      });

      if (!refreshToken) {
        throw new Error('Refresh token not found');
      }

      if (refreshToken.revokedAt) {
        // Token reuse attack detected - revoke all tokens in family
        await this.revokeTokenFamily(refreshToken.familyId);
        throw new Error('Refresh token has been revoked (possible reuse attack detected)');
      }

      if (refreshToken.expiresAt < new Date()) {
        throw new Error('Refresh token has expired');
      }

      return payload;
    } catch (error) {
      logger.warn('Refresh token verification failed', { error: error.message });
            throw error;
    }
  }

  /**
   * Refresh tokens using refresh token
   */
  async refreshTokens(refreshToken: string): Promise<AuthResponse> {
    // Verify the refresh token
    const payload = await this.verifyRefreshToken(refreshToken);

    // Get the refresh token record
    const refreshTokenRecord = await prisma.refreshToken.findUnique({
      where: { jti: payload.jti },
    });

    if (!refreshTokenRecord) {
      throw new Error('Refresh token not found');
    }

    // Revoke old refresh token (rotate)
    await prisma.refreshToken.update({
      where: { jti: payload.jti },
      data: { revokedAt: new Date() },
    });

    // Generate new tokens
    return this.generateTokens(
      payload.sub,
      payload.email,
      payload.organizationId,
      payload.roles
    );
  }

  /**
   * Invalidate access and refresh tokens
   */
  async logout(accessToken: string, refreshToken?: string): Promise<void> {
    try {
      // Extract JWT ID from access token
      const decoded = this.decodeToken(accessToken) as TokenPayload;
      if (decoded?.jti) {
        await this.addToBlacklist(decoded.jti, new Date(decoded.exp * 1000));
        logger.info('Token added to blacklist', { jti: decoded.jti, userId: decoded.sub });
      }

      // Also revoke refresh token if provided
      if (refreshToken) {
        const refreshPayload = this.decodeToken(refreshToken) as TokenPayload;
        if (refreshPayload?.jti) {
          await prisma.refreshToken.update({
            where: { jti: refreshPayload.jti },
            data: { revokedAt: new Date() },
          });
          logger.info('Refresh token revoked', { jti: refreshPayload.jti, userId: refreshPayload.sub });
        }
      }
    } catch (error) {
      logger.error('Logout failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Decode JWT without verification
   */
  decodeToken(token: string): TokenPayload | null {
    try {
      return jwt.decode(token) as TokenPayload;
    } catch (error) {
      return null;
    }
  }

  /**
   * Generate secure random token
   */
  generateSecureToken(length: number = 32): string {
    return generateJwtId();
  }

  /**
   * Get access token expiry time in seconds
   */
  private getAccessTokenExpiry(): number {
    const ms = this.getAccessTokenExpiryMs();
    return Math.floor(ms / 1000);
  }

  /**
   * Get access token expiry time in milliseconds
   */
  private getAccessTokenExpiryMs(): number {
    const expiry = config.jwt.accessExpiresIn;
    return this.parseDuration(expiry);
  }

  /**
   * Get refresh token expiry time in milliseconds
   */
  private getRefreshTokenExpiryMs(): number {
    const expiry = config.jwt.refreshExpiresIn;
    return this.parseDuration(expiry);
  }

  /**
   * Parse duration string (like '15m', '7d') to milliseconds
   */
  private parseDuration(duration: string): number {
    const match = duration.match(/^(\d+)([msdh])$/);
    if (!match) throw new Error(`Invalid duration format: ${duration}`);

    const value = parseInt(match[1], 10);
    const unit = match[2];

    switch (unit) {
      case 'm': return value * 60 * 1000;
      case 'h': return value * 60 * 60 * 1000;
      case 'd': return value * 24 * 60 * 60 * 1000;
      case 's': return value * 1000;
      default: throw new Error(`Invalid duration unit: ${unit}`);
    }
  }

  /**
   * Add token to blacklist
   */
  async addToBlacklist(jti: string, expiresAt: Date): Promise<void> {
    this.tokenBlacklist.set(jti, expiresAt);

    // Also store in database for persistence across restarts
    await prisma.tokenBlacklist.create({
      data: {
        jti,
        expiresAt,
      },
    });
  }

  /**
   * Check if token is blacklisted
   */
  async isTokenBlacklisted(jti: string): Promise<boolean> {
    // Check memory cache first
    if (this.tokenBlacklist.has(jti)) {
      const expiresAt = this.tokenBlacklist.get(jti);
      if (expiresAt && expiresAt > new Date()) {
        return true;
      } else {
        // Clean up expired entry
        this.tokenBlacklist.delete(jti);
      }
    }

    // Check database
    const entry = await prisma.tokenBlacklist.findUnique({
      where: { jti },
    });

    if (entry && entry.expiresAt > new Date()) {
      // Add to memory cache
      this.tokenBlacklist.set(jti, entry.expiresAt);
      return true;
    }

    return false;
  }

  /**
   * Load token blacklist from database on startup
   */
  async loadBlacklistFromDatabase(): Promise<void> {
    const blacklist = await prisma.tokenBlacklist.findMany({
      where: {
        expiresAt: {
          gt: new Date(),
        },
      },
    });

    for (const entry of blacklist) {
      this.tokenBlacklist.set(entry.jti, entry.expiresAt);
    }

    logger.info('Loaded tokens from blacklist', { count: blacklist.length });
  }

  /**
   * Revoke entire token family (for reuse attack handling)
   */
  private async revokeTokenFamily(familyId: string): Promise<void> {
    await prisma.refreshToken.updateMany({
      where: {
        familyId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    logger.warn('Token family revoked due to reuse attack', { familyId });
  }

  /**
   * Start background task to clean expired blacklist entries
   */
  private startBlacklistCleanup(): void {
    setInterval(async () => {
      try {
        const now = new Date();
        let cleaned = 0;

        // Clean memory cache
        for (const [jti, expiresAt] of this.tokenBlacklist.entries()) {
          if (expiresAt <= now) {
            this.tokenBlacklist.delete(jti);
            cleaned++;
          }
        }

        // Clean database (once a day)
        if (Math.random() < 0.1) { // 10% chance each run to avoid hammering DB
          const result = await prisma.tokenBlacklist.deleteMany({
            where: {
              expiresAt: {
                lte: now,
              },
            },
          });

          if (result.count > 0) {
            logger.info('Cleaned expired tokens from database', { count: result.count });
          }
        }

        if (cleaned > 0) {
          logger.info('Cleaned expired tokens from cache', { count: cleaned });
        }
      } catch (error) {
        logger.error('Blacklist cleanup failed', { error: error.message });
      }
    }, config.security.tokenBlacklistCleanupInterval);
  }

  /**
   * Format user DTO
   */
  private async formatUserDTO(
    userId: string,
    email: string,
    organizationId: string,
    roles: string[]
  ): Promise<UserDTO> {
    // Fetch user details from database
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        firstName: true,
        lastName: true,
        isEmailVerified: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      throw new Error('User not found');
    }

    return {
      id: userId,
      email,
      firstName: user.firstName || undefined,
      lastName: user.lastName || undefined,
      isEmailVerified: user.isEmailVerified,
      roles,
      organizationId,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}