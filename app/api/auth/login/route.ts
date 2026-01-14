import { NextRequest, NextResponse } from 'next/server';
import { UserService } from '@/lib/services/user.service';
import { JWTService } from '@/lib/auth/jwt';
import { Validator, loginSchema } from '@/lib/security/validators';
import { RateLimiterService } from '@/lib/security/rate-limiter';
import { AuditService } from '@/lib/services/audit.service';
import { AuditEventType } from '@/types/auth/permissions.types';
import { getClientIp } from '@/lib/middleware/auth';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const ipAddress = getClientIp(request);

    const validation = Validator.validate(loginSchema, body);
    if (!validation.success) {
      const errors = Validator.formatZodError(validation.errors);
      return NextResponse.json(
        {
          success: false,
          message: 'Validation failed',
          errors,
        },
        { status: 400 },
      );
    }

    const { email, password } = validation.data;

    const rateLimitResult = await RateLimiterService.consumeLoginRateLimit(email, ipAddress);

    if (!rateLimitResult.success) {
      await AuditService.logAuditEvent({
        eventType: AuditEventType.SUSPICIOUS_ACTIVITY,
        resource: 'login',
        action: 'rate_limit_exceeded',
        ipAddress,
        details: { email },
        success: false,
        errorMessage: 'Too many login attempts',
      });

      return NextResponse.json(
        {
          success: false,
          message: 'Too many login attempts. Please try again later.',
          remaining: rateLimitResult.remaining,
        },
        { status: 429 },
      );
    }

    const user = await UserService.verifyCredentials(email, password);

    if (!user) {
      await AuditService.logAuditEvent({
        eventType: AuditEventType.USER_LOGIN,
        resource: 'login',
        action: 'failed',
        ipAddress,
        userAgent: request.headers.get('user-agent') || undefined,
        details: { email },
        success: false,
        errorMessage: 'Invalid credentials',
      });

      return NextResponse.json(
        {
          success: false,
          message: 'Invalid email or password',
          remaining: rateLimitResult.remaining,
        },
        { status: 401 },
      );
    }

    const tokenPair = JWTService.generateTokenPair({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    await JWTService.setAuthCookies(tokenPair);

    await AuditService.logAuditEvent({
      eventType: AuditEventType.USER_LOGIN,
      userId: user.id,
      userEmail: user.email,
      userRole: user.role,
      ipAddress,
      userAgent: request.headers.get('user-agent') || undefined,
      success: true,
      details: {
        method: 'email_password',
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Login successful',
        data: tokenPair,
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
    console.error('Login error:', error);

    await AuditService.logAuditEvent({
      eventType: AuditEventType.SUSPICIOUS_ACTIVITY,
      resource: 'login',
      action: 'login_error',
      ipAddress: getClientIp(request),
      success: false,
      errorMessage: error instanceof Error ? error.message : 'Unknown error',
    });

    if (error instanceof Error && error.message === 'User account is inactive') {
      return NextResponse.json(
        {
          success: false,
          message: 'Account is inactive. Please contact support.',
        },
        { status: 403 },
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: 'Login failed. Please try again later.',
      },
      { status: 500 },
    );
  }
}
