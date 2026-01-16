import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config';
import { User, AuthTokens, JwtPayload } from '@pbf/types';

export class AuthService {
  /**
   * Generate access token for user
   */
  async generateAccessToken(user: User): Promise<string> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      organizationId: user.organizationId,
      roles: user.roles || [],
      permissions: user.permissions || [],
      jti: uuidv4(),
      type: 'access',
    };

    return jwt.sign(payload, config.jwtAccessSecret, {
      expiresIn: config.jwtAccessExpiry,
      issuer: 'pbf-api',
      audience: 'pbf-users',
    });
  }

  /**
   * Generate refresh token for user
   */
  async generateRefreshToken(user: User): Promise<string> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      organizationId: user.organizationId,
      roles: user.roles || [],
      permissions: user.permissions || [],
      jti: uuidv4(),
      type: 'refresh',
    };

    return jwt.sign(payload, config.jwtRefreshSecret, {
      expiresIn: config.jwtRefreshExpiry,
      issuer: 'pbf-api',
      audience: 'pbf-users',
    });
  }

  /**
   * Generate both access and refresh tokens
   */
  async generateTokens(user: User): Promise<AuthTokens> {
    const accessToken = await this.generateAccessToken(user);
    const refreshToken = await this.generateRefreshToken(user);

    return {
      accessToken,
      refreshToken,
      expiresIn: config.jwtAccessExpiry,
    };
  }

  /**
   * Verify access token
   */
  async verifyAccessToken(token: string): Promise<JwtPayload> {
    try {
      const decoded = jwt.verify(token, config.jwtAccessSecret, {
        issuer: 'pbf-api',
        audience: 'pbf-users',
      }) as JwtPayload;

      return decoded;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new Error('Token expired');
      }
      if (error instanceof jwt.JsonWebTokenError) {
        throw new Error('Invalid token');
      }
      throw error;
    }
  }

  /**
   * Verify refresh token
   */
  async verifyRefreshToken(token: string): Promise<JwtPayload> {
    try {
      const decoded = jwt.verify(token, config.jwtRefreshSecret, {
        issuer: 'pbf-api',
        audience: 'pbf-users',
      }) as JwtPayload;

      return decoded;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new Error('Refresh token expired');
      }
      if (error instanceof jwt.JsonWebTokenError) {
        throw new Error('Invalid refresh token');
      }
      throw error;
    }
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshAccessToken(refreshToken: string): Promise<AuthTokens> {
    try {
      const decoded = await this.verifyRefreshToken(refreshToken);
      
      // TODO: Check if refresh token is in user's active refresh tokens
      // This would require database lookup

      // Generate new access token
      const user: User = {
        id: decoded.sub,
        email: decoded.email,
        organizationId: decoded.organizationId,
        roles: decoded.roles,
        permissions: decoded.permissions,
      };

      const accessToken = await this.generateAccessToken(user);
      
      return {
        accessToken,
        refreshToken,
        expiresIn: config.jwtAccessExpiry,
      };
    } catch (error) {
      throw new Error('Invalid refresh token');
    }
  }

  /**
   * Hash password using bcrypt
   */
  async hashPassword(password: string): Promise<string> {
    const saltRounds = 12;
    return bcrypt.hash(password, saltRounds);
  }

  /**
   * Verify password against hash
   */
  async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  /**
   * Generate secure password hash with salt
   */
  async generatePasswordHash(password: string): Promise<{ hash: string; salt: string }> {
    const salt = await bcrypt.genSalt(12);
    const hash = await bcrypt.hash(password, salt);
    return { hash, salt };
  }
}

export const authService = new AuthService();