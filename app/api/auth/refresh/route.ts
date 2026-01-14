import { NextRequest, NextResponse } from 'next/server';
import { JWTService } from '@/lib/auth/jwt';
import { UserService } from '@/lib/services/user.service';
import { AuditService } from '@/lib/services/audit.service';
import { AuditEventType } from '@/types/auth/permissions.types';
import { getClientIp } from '@/lib/middleware/auth';
import { Validator, refreshTokenSchema } from '@/lib/security/validators';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const ipAddress = getClientIp(request);

    let validation;
    if (body.refreshToken) {
      validation = Validator.validate(refreshTokenSchema, body);
      if (!validation.success) {
        return NextResponse.json(
          {
            success: false,
            message: 'Validation failed',
          },
          { status: 400 },
        );
      }
    }

    const refreshToken = body.refreshToken || (await JWTService.getRefreshTokenFromCookie());

    if (!refreshToken) {
      return NextResponse.json(
        {
          success: false,
          message: 'No refresh token provided',
        },
        { status: 401 },
      );
    }

    const payload = JWTService.verifyRefreshToken(refreshToken);

    const user = UserService.findById(payload.userId);
    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: 'User not found',
        },
        { status: 401 },
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        {
          success: false,
          message: 'Account is inactive',
        },
        { status: 401 },
      );
    }

    const newTokenPair = JWTService.generateTokenPair({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    await JWTService.setAuthCookies(newTokenPair);

    await AuditService.logAuditEvent({
      eventType: AuditEventType.TOKEN_REFRESH,
      userId: user.id,
      userEmail: user.email,
      userRole: user.role,
      ipAddress,
      userAgent: request.headers.get('user-agent') || undefined,
      success: true,
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Token refreshed successfully',
        data: newTokenPair,
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          isEmailVerified: user.isEmailVerified,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
        },
      },
      { status: 200 },
    );
  } catch (error) {
    console.error('Token refresh error:', error);

    await AuditService.logAuditEvent({
      eventType: AuditEventType.SUSPICIOUS_ACTIVITY,
      resource: 'refresh_token',
      action: 'refresh_failed',
      ipAddress: getClientIp(request),
      success: false,
      errorMessage: error instanceof Error ? error.message : 'Invalid refresh token',
    });

    if (error instanceof Error && error.message.includes('Invalid or expired')) {
      await JWTService.clearAuthCookies();

      return NextResponse.json(
        {
          success: false,
          message: 'Refresh token is invalid or expired. Please login again.',
        },
        { status: 401 },
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: 'Token refresh failed. Please login again.',
      },
      { status: 401 },
    );
  }
}
