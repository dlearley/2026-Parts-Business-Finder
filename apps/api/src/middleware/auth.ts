import { Request, Response, NextFunction } from 'express';
import { authService } from '../services/auth.service';
import { User } from '@pbf/types';

export interface AuthenticatedRequest extends Request {
  user?: User;
  token?: string;
}

/**
 * Extract JWT token from Authorization header
 */
function extractToken(authHeader: string | undefined): string | null {
  if (!authHeader) {
    return null;
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return null;
  }

  return parts[1];
}

/**
 * Authentication middleware
 */
export async function authMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractToken(req.headers.authorization);
    
    if (!token) {
      res.status(401).json({
        success: false,
        message: 'Authorization token is required',
        requestId: req.id,
      });
      return;
    }

    const decoded = await authService.verifyAccessToken(token);
    
    // Attach user info to request
    req.user = {
      id: decoded.sub,
      email: decoded.email,
      organizationId: decoded.organizationId,
      roles: decoded.roles,
      permissions: decoded.permissions,
    };
    req.token = token;

    next();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Authentication failed';
    
    res.status(401).json({
      success: false,
      message,
      requestId: req.id,
    });
  }
}

/**
 * Optional authentication middleware (doesn't fail if no token)
 */
export async function optionalAuthMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractToken(req.headers.authorization);
    
    if (token) {
      const decoded = await authService.verifyAccessToken(token);
      
      req.user = {
        id: decoded.sub,
        email: decoded.email,
        organizationId: decoded.organizationId,
        roles: decoded.roles,
        permissions: decoded.permissions,
      };
      req.token = token;
    }

    next();
  } catch (error) {
    // For optional auth, continue even if token is invalid
    next();
  }
}

/**
 * Admin authentication middleware
 */
export async function adminAuthMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  await authMiddleware(req, res, async () => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Authentication required',
        requestId: req.id,
      });
      return;
    }

    if (!req.user.roles?.includes('admin')) {
      res.status(403).json({
        success: false,
        message: 'Admin access required',
        requestId: req.id,
      });
      return;
    }

    next();
  });
}