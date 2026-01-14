import jwt from 'jsonwebtoken';
import { cookies } from 'next/headers';
import { JWTPayload, TokenPair } from '@/types/auth/auth.types';

const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'your-super-secret-refresh-key-change-in-production';
const ACCESS_TOKEN_EXPIRY = process.env.ACCESS_TOKEN_EXPIRY || '15m';
const REFRESH_TOKEN_EXPIRY = process.env.JWT_REFRESH_EXPIRY || '7d';

const ACCESS_TOKEN_COOKIE_NAME = 'access_token';
const REFRESH_TOKEN_COOKIE_NAME = 'refresh_token';

export class JWTService {
  static generateAccessToken(payload: JWTPayload): string {
    const tokenPayload: JWTPayload = {
      ...payload,
      type: 'access',
    };

    return jwt.sign(tokenPayload, JWT_SECRET, {
      expiresIn: ACCESS_TOKEN_EXPIRY,
    } as jwt.SignOptions);
  }

  static generateRefreshToken(payload: JWTPayload): string {
    const tokenPayload: JWTPayload = {
      ...payload,
      type: 'refresh',
    };

    return jwt.sign(tokenPayload, JWT_REFRESH_SECRET, {
      expiresIn: REFRESH_TOKEN_EXPIRY,
    } as jwt.SignOptions);
  }

  static generateTokenPair(payload: JWTPayload): TokenPair {
    const accessToken = JWTService.generateAccessToken(payload);
    const refreshToken = JWTService.generateRefreshToken(payload);

    const decoded = jwt.decode(accessToken) as jwt.JwtPayload;
    const expiresIn = decoded.exp && decoded.iat ? (decoded.exp - decoded.iat) : 900;

    return {
      accessToken,
      refreshToken,
      expiresIn,
    };
  }

  static verifyAccessToken(token: string): JWTPayload {
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as JWTPayload;

      if (decoded.type !== 'access') {
        throw new Error('Invalid token type');
      }

      return decoded;
    } catch (error) {
      throw new Error('Invalid or expired access token');
    }
  }

  static verifyRefreshToken(token: string): JWTPayload {
    try {
      const decoded = jwt.verify(token, JWT_REFRESH_SECRET) as JWTPayload;

      if (decoded.type !== 'refresh') {
        throw new Error('Invalid token type');
      }

      return decoded;
    } catch (error) {
      throw new Error('Invalid or expired refresh token');
    }
  }

  static decodeToken(token: string): JWTPayload | null {
    try {
      return jwt.decode(token) as JWTPayload;
    } catch {
      return null;
    }
  }

  static isTokenExpired(token: string): boolean {
    const decoded = JWTService.decodeToken(token);
    if (!decoded || !decoded.exp) {
      return true;
    }
    return decoded.exp < Math.floor(Date.now() / 1000);
  }

  static getTokenExpirationTime(token: string): Date | null {
    const decoded = JWTService.decodeToken(token);
    if (!decoded || !decoded.exp) {
      return null;
    }
    return new Date(decoded.exp * 1000);
  }

  static async setAuthCookies(tokenPair: TokenPair) {
    const cookieStore = await cookies();

    cookieStore.set(ACCESS_TOKEN_COOKIE_NAME, tokenPair.accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: tokenPair.expiresIn,
      path: '/',
    });

    const refreshExpiryDays = 7;
    const refreshMaxAge = refreshExpiryDays * 24 * 60 * 60;

    cookieStore.set(REFRESH_TOKEN_COOKIE_NAME, tokenPair.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: refreshMaxAge,
      path: '/',
    });
  }

  static async clearAuthCookies() {
    const cookieStore = await cookies();

    cookieStore.delete(ACCESS_TOKEN_COOKIE_NAME);
    cookieStore.delete(REFRESH_TOKEN_COOKIE_NAME);
  }

  static async getAccessTokenFromCookie(): Promise<string | undefined> {
    const cookieStore = await cookies();
    return cookieStore.get(ACCESS_TOKEN_COOKIE_NAME)?.value;
  }

  static async getRefreshTokenFromCookie(): Promise<string | undefined> {
    const cookieStore = await cookies();
    return cookieStore.get(REFRESH_TOKEN_COOKIE_NAME)?.value;
  }

  static async verifyTokenFromCookie(): Promise<JWTPayload | null> {
    const token = await JWTService.getAccessTokenFromCookie();
    if (!token) {
      return null;
    }

    try {
      return JWTService.verifyAccessToken(token);
    } catch {
      return null;
    }
  }

  static rotateRefreshToken(oldRefreshToken: string, newPayload: JWTPayload): string {
    try {
      const decoded = JWTService.verifyRefreshToken(oldRefreshToken);
      return JWTService.generateRefreshToken(newPayload);
    } catch (error) {
      throw new Error('Invalid refresh token for rotation');
    }
  }
}

export default JWTService;
