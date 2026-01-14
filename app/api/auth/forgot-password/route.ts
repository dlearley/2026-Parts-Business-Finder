import { NextRequest, NextResponse } from 'next/server';
import { UserService } from '@/lib/services/user.service';
import { Validator, forgotPasswordSchema } from '@/lib/security/validators';
import { RateLimiterService } from '@/lib/security/rate-limiter';
import { AuditService } from '@/lib/services/audit.service';
import { AuditEventType } from '@/types/auth/permissions.types';
import { getClientIp } from '@/lib/middleware/auth';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const ipAddress = getClientIp(request);

    const validation = Validator.validate(forgotPasswordSchema, body);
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

    const { email } = validation.data;

    const rateLimitResult = await RateLimiterService.consumePasswordResetRateLimit(email, ipAddress);

    if (!rateLimitResult.success) {
      await AuditService.logAuditEvent({
        eventType: AuditEventType.SUSPICIOUS_ACTIVITY,
        resource: 'password_reset',
        action: 'rate_limit_exceeded',
        ipAddress,
        details: { email },
        success: false,
        errorMessage: 'Too many password reset attempts',
      });

      return NextResponse.json(
        {
          success: false,
          message: 'Too many password reset attempts. Please try again later.',
          remaining: rateLimitResult.remaining,
        },
        { status: 429 },
      );
    }

    const user = UserService.findByEmail(email);

    if (!user) {
      // Always return success to prevent email enumeration
      await AuditService.logAuditEvent({
        eventType: AuditEventType.PASSWORD_RESET_REQUESTED,
        resource: 'password_reset',
        action: 'email_not_found',
        ipAddress,
        details: { email },
        success: false,
        errorMessage: 'Email not found',
      });

      return NextResponse.json(
        {
          success: true,
          message: 'If the email exists, a password reset link has been sent.',
        },
        { status: 200 },
      );
    }

    const resetToken = await UserService.generatePasswordResetToken(email);

    // In a real implementation, you would send an email here
    // For demonstration, we'll log the token (DO NOT do this in production)
    console.log('Password reset token:', resetToken);

    await AuditService.logAuditEvent({
      eventType: AuditEventType.PASSWORD_RESET_REQUESTED,
      userId: user.id,
      userEmail: user.email,
      userRole: user.role,
      ipAddress,
      success: true,
      details: {
        method: 'email',
        // In production, never log the actual token
        tokenMasked: resetToken.substring(0, 8) + '...',
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: 'If the email exists, a password reset link has been sent.',
      },
      { status: 200 },
    );
  } catch (error) {
    console.error('Forgot password error:', error);

    await AuditService.logAuditEvent({
      eventType: AuditEventType.SUSPICIOUS_ACTIVITY,
      resource: 'password_reset',
      action: 'forgot_password_error',
      ipAddress: getClientIp(request),
      success: false,
      errorMessage: error instanceof Error ? error.message : 'Unknown error',
    });

    return NextResponse.json(
      {
        success: false,
        message: 'An error occurred. Please try again later.',
      },
      { status: 500 },
    );
  }
}
