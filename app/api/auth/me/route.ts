import { NextRequest, NextResponse } from 'next/server';
import { JWTService } from '@/lib/auth/jwt';
import { UserService } from '@/lib/services/user.service';
import { AuditService } from '@/lib/services/audit.service';
import { AuditEventType } from '@/types/auth/permissions.types';
import { getClientIp } from '@/lib/middleware/auth';

export async function GET(request: NextRequest) {
  try {
    const token = await JWTService.getAccessTokenFromCookie();
    const ipAddress = getClientIp(request);

    if (!token) {
      return NextResponse.json(
        {
          success: false,
          message: 'Unauthorized: No token provided',
          user: null,
        },
        { status: 401 },
      );
    }

    const payload = JWTService.verifyAccessToken(token);

    const user = UserService.findById(payload.userId);
    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: 'Unauthorized: User not found',
          user: null,
        },
        { status: 401 },
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        {
          success: false,
          message: 'Unauthorized: Account is inactive',
          user: null,
        },
        { status: 401 },
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: 'User retrieved successfully',
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          phone: user.phone,
          isEmailVerified: user.isEmailVerified,
          isActive: user.isActive,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
          lastLoginAt: user.lastLoginAt,
        },
      },
      { status: 200 },
    );
  } catch (error) {
    console.error('Get me error:', error);

    await AuditService.logAuditEvent({
      eventType: AuditEventType.API_ACCESS_DENIED,
      resource: '/api/auth/me',
      action: 'GET',
      ipAddress: getClientIp(request),
      success: false,
      errorMessage: error instanceof Error ? error.message : 'Unknown error',
    });

    if (error instanceof Error && error.message.includes('Invalid or expired')) {
      return NextResponse.json(
        {
          success: false,
          message: 'Unauthorized: Invalid or expired token',
          user: null,
        },
        { status: 401 },
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: 'An error occurred. Please try again later.',
        user: null,
      },
      { status: 500 },
    );
  }
}
