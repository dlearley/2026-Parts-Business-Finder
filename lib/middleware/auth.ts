import { NextRequest, NextResponse } from 'next/server';
import { JWTService } from '@/lib/auth/jwt';
import { UserService } from '@/lib/services/user.service';
import { AuditService } from '@/lib/services/audit.service';
import { AuditEventType } from '@/types/auth/permissions.types';
import { PermissionsService } from '@/lib/auth/permissions';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { Permission } from '@/types/auth/permissions.types';

export interface AuthenticatedRequest extends NextRequest {
  user?: {
    userId: string;
    email: string;
    role: string;
  };
}

export async function withAuth(request: NextRequest): Promise<NextResponse | null> {
  try {
    const token = request.cookies.get('access_token')?.value;

    if (!token) {
      return NextResponse.json({ success: false, message: 'Unauthorized: No token provided' }, { status: 401 });
    }

    const payload = JWTService.verifyAccessToken(token);

    const user = UserService.findById(payload.userId);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthorized: User not found' }, { status: 401 });
    }

    if (!user.isActive) {
      return NextResponse.json({ success: false, message: 'Unauthorized: Account is inactive' }, { status: 401 });
    }

    (request as any).user = {
      userId: user.id,
      email: user.email,
      role: user.role,
    };

    return null;
  } catch (error) {
    console.error('Auth middleware error:', error);
    return NextResponse.json({ success: false, message: 'Unauthorized: Invalid token' }, { status: 401 });
  }
}

export function withPermission(permission: Permission) {
  return async (request: NextRequest): Promise<NextResponse | null> => {
    const authResponse = await withAuth(request);
    if (authResponse) {
      return authResponse;
    }

    const user = (request as any).user;

    const result = PermissionsService.checkPermission(user.role as any, permission);

    if (!result.granted) {
      await AuditService.logPermissionDenied(
        user.userId,
        user.email,
        user.role,
        request.nextUrl.pathname,
        request.method,
        getClientIp(request),
        request.headers.get('user-agent') || undefined,
      );

      return NextResponse.json(
        {
          success: false,
          message: result.reason || 'Forbidden: Insufficient permissions',
        },
        { status: 403 },
      );
    }

    return null;
  };
}

export function withAnyPermission(permissions: Permission[]) {
  return async (request: NextRequest): Promise<NextResponse | null> => {
    const authResponse = await withAuth(request);
    if (authResponse) {
      return authResponse;
    }

    const user = (request as any).user;

    const result = PermissionsService.checkAnyPermission(user.role as any, permissions);

    if (!result.granted) {
      await AuditService.logPermissionDenied(
        user.userId,
        user.email,
        user.role,
        request.nextUrl.pathname,
        request.method,
        getClientIp(request),
        request.headers.get('user-agent') || undefined,
      );

      return NextResponse.json(
        {
          success: false,
          message: result.reason || 'Forbidden: Insufficient permissions',
        },
        { status: 403 },
      );
    }

    return null;
  };
}

export function requireRole(...roles: string[]) {
  return async (request: NextRequest): Promise<NextResponse | null> => {
    const authResponse = await withAuth(request);
    if (authResponse) {
      return authResponse;
    }

    const user = (request as any).user;

    if (!roles.includes(user.role)) {
      await AuditService.logPermissionDenied(
        user.userId,
        user.email,
        user.role,
        request.nextUrl.pathname,
        request.method,
        getClientIp(request),
        request.headers.get('user-agent') || undefined,
      );

      return NextResponse.json(
        {
          success: false,
          message: 'Forbidden: Required role not met',
        },
        { status: 403 },
      );
    }

    return null;
  };
}

export function requireAdmin() {
  return requireRole('admin');
}

export function requireDealerOrAdmin() {
  return requireRole('dealer', 'admin');
}

export async function logAuthEvent(
  eventType: AuditEventType,
  request: NextRequest,
  userId?: string,
  userEmail?: string,
  userRole?: string,
  success: boolean = true,
  errorMessage?: string,
) {
  await AuditService.logAuditEvent({
    eventType,
    userId,
    userEmail,
    userRole: userRole as any,
    ipAddress: getClientIp(request),
    userAgent: request.headers.get('user-agent') || undefined,
    resource: request.nextUrl.pathname,
    action: request.method,
    success,
    errorMessage,
  });
}

export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }

  const realIp = request.headers.get('x-real-ip');
  if (realIp) {
    return realIp;
  }

  const ip = request.headers.get('cf-connecting-ip');
  if (ip) {
    return ip;
  }

  return '0.0.0.0';
}

export async function getUserFromRequest(request: NextRequest) {
  const authResponse = await withAuth(request);
  if (authResponse) {
    throw new Error('Unauthorized');
  }

  return (request as any).user;
}

export function createAuthMiddleware(...middlewareFunctions: Array<(req: NextRequest) => Promise<NextResponse | null>>) {
  return async (request: NextRequest) => {
    for (const middleware of middlewareFunctions) {
      const response = await middleware(request);
      if (response) {
        return response;
      }
    }
    return null;
  };
}

export function withAuditLog(eventType: AuditEventType) {
  return async (request: NextRequest): Promise<NextResponse | null> => {
    const user = (request as any).user;

    try {
      await logAuthEvent(
        eventType,
        request,
        user?.userId,
        user?.email,
        user?.role,
        true,
      );

      return null;
    } catch (error) {
      await logAuthEvent(
        eventType,
        request,
        user?.userId,
        user?.email,
        user?.role,
        false,
        error instanceof Error ? error.message : 'Unknown error',
      );

      return NextResponse.json(
        {
          success: false,
          message: 'Internal server error',
        },
        { status: 500 },
      );
    }
  };
}

export default {
  withAuth,
  withPermission,
  withAnyPermission,
  requireRole,
  requireAdmin,
  requireDealerOrAdmin,
  logAuthEvent,
  getClientIp,
  getUserFromRequest,
  createAuthMiddleware,
  withAuditLog,
};
