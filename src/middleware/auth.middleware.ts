import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { Logger } from '../utils/logger';
import { UserRole } from '../types/analytics.types';

export interface RequestWithUser extends Request {
  user?: {
    user_id: string;
    role: UserRole;
    organization_id?: string;
  };
}

export const authenticate = (req: RequestWithUser, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error: 'Missing or invalid authorization header',
    });
  }

  const token = authHeader.substring(7);

  try {
    const secret = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';
    const decoded = jwt.verify(token, secret) as any;

    req.user = {
      user_id: decoded.user_id,
      role: decoded.role,
      organization_id: decoded.organization_id,
    };

    next();
  } catch (error) {
    Logger.error('JWT verification failed', { error });
    return res.status(401).json({
      success: false,
      error: 'Invalid or expired token',
    });
  }
};

export const authorize = (...allowedRoles: UserRole[]) => {
  return (req: RequestWithUser, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: 'Insufficient permissions',
      });
    }

    next();
  };
};

export const optionalAuth = (req: RequestWithUser, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);

    try {
      const secret = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';
      const decoded = jwt.verify(token, secret) as any;

      req.user = {
        user_id: decoded.user_id,
        role: decoded.role,
        organization_id: decoded.organization_id,
      };
    } catch (error) {
      // Token invalid but we allow anonymous access
      Logger.debug('Optional auth token verification failed', { error });
    }
  }

  next();
};
