import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import appConfig from '../config/app';

interface JwtPayload {
  id: string;
  email: string;
  iat: number;
  exp: number;
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

export default function authenticate(req: Request, res: Response, next: NextFunction) {
  // For development, we'll allow a mock user
  if (process.env.NODE_ENV === 'development' && process.env.MOCK_USER_ID) {
    req.user = {
      id: process.env.MOCK_USER_ID,
      email: 'test@example.com',
      iat: Date.now(),
      exp: Date.now() + 86400000
    };
    return next();
  }

  // Get token from header
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  try {
    const decoded = jwt.verify(token, appConfig.jwt.secret) as JwtPayload;
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(403).json({ error: 'Invalid token' });
  }
}