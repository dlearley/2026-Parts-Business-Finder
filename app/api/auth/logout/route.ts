import { NextRequest, NextResponse } from 'next/server';
import { JWTService } from '@/lib/auth/jwt';
import { AuditService } from '@/lib/services/audit.service';
import { AuditEventType } from '@/types/auth/permissions.types';
import { getClientIp } from '@/lib/middleware/auth';
import { UserService } from '@/lib/services/user.service';

export async function POST(request: NextRequest) {
  try {
    const token = await JWTService.getAccessTokenFromCookie();
    const ipAddress = getClientIp(request);

    let userId: string | undefined;
    let email: string | undefined;
    let role: string | undefined;

    if (token) {
      try {
        const payload = JWTService.verifyAccessToken(token);
        userId = payload.userId;
        email = payload.email;
        role = payload.role;
      } catch {
        // Token is invalid, just clear cookies
      }
    }

    await JWTService.clearAuthCookies();

    if (userId && email) {
      await AuditService.logAuditEvent({
        eventType: AuditEventType.USER_LOGOUT,
        userId,
        userEmail: email,
        userRole: role as any,
        ipAddress,
        userAgent: request.headers.get('user-agent') || undefined,
        success: true,
        details: {
          method: 'manual_logout',
        },
      });
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Logout successful',
      },
      { status: 200 },
    );
  } catch (error) {
    console.error('Logout error:', error);

    // Even if there's an error, we should clear the cookies
    try {
      await JWTService.clearAuthCookies();
    } catch {
      // Ignore cookie clearing errors
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Logout successful',
      },
      { status: 200 },
    );
  }
}
