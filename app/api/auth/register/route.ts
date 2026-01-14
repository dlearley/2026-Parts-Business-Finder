import { NextRequest, NextResponse } from 'next/server';
import { UserService } from '@/lib/services/user.service';
import { JWTService } from '@/lib/auth/jwt';
import { Validator, registerSchema } from '@/lib/security/validators';
import { RateLimiterService } from '@/lib/security/rate-limiter';
import { AuditService } from '@/lib/services/audit.service';
import { AuditEventType } from '@/types/auth/permissions.types';
import { getClientIp } from '@/lib/middleware/auth';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const ipAddress = getClientIp(request);

    const validation = Validator.validate(registerSchema, body);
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

    const sanitizedData = Validator.sanitizeObject(validation.data);

    const rateLimitResult = await RateLimiterService.consumeRegisterRateLimit(
      sanitizedData.email,
      ipAddress,
    );

    if (!rateLimitResult.success) {
      await AuditService.logAuditEvent({
        eventType: AuditEventType.SUSPICIOUS_ACTIVITY,
        resource: 'register',
        action: 'rate_limit_exceeded',
        ipAddress,
        details: { email: sanitizedData.email },
        success: false,
        errorMessage: 'Too many registration attempts',
      });

      return NextResponse.json(
        {
          success: false,
          message: 'Too many registration attempts. Please try again later.',
          remaining: rateLimitResult.remaining,
        },
        { status: 429 },
      );
    }

    const passwordValidation = UserService.validatePasswordStrength(sanitizedData.password);
    if (!passwordValidation.valid) {
      return NextResponse.json(
        {
          success: false,
          message: 'Password does not meet security requirements',
          errors: passwordValidation.errors,
        },
        { status: 400 },
      );
    }

    const user = await UserService.createUser({
      email: sanitizedData.email,
      password: sanitizedData.password,
      firstName: sanitizedData.firstName,
      lastName: sanitizedData.lastName,
      phone: sanitizedData.phone,
      role: sanitizedData.role,
    });

    const tokenPair = JWTService.generateTokenPair({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    await JWTService.setAuthCookies(tokenPair);

    await AuditService.logAuditEvent({
      eventType: AuditEventType.USER_REGISTRATION,
      userId: user.id,
      userEmail: user.email,
      userRole: user.role,
      ipAddress,
      userAgent: request.headers.get('user-agent') || undefined,
      success: true,
      details: {
        email: user.email,
        role: user.role,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Registration successful',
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
      { status: 201 },
    );
  } catch (error) {
    console.error('Registration error:', error);

    await AuditService.logAuditEvent({
      eventType: AuditEventType.SUSPICIOUS_ACTIVITY,
      resource: 'register',
      action: 'registration_failed',
      ipAddress: getClientIp(request),
      success: false,
      errorMessage: error instanceof Error ? error.message : 'Unknown error',
    });

    if (error instanceof Error && error.message === 'User with this email already exists') {
      return NextResponse.json(
        {
          success: false,
          message: 'User with this email already exists',
        },
        { status: 409 },
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: 'Registration failed. Please try again later.',
      },
      { status: 500 },
    );
  }
}
