import { NextRequest, NextResponse } from 'next/server';
import { UserService } from '@/lib/services/user.service';
import { Validator, resetPasswordSchema } from '@/lib/security/validators';
import { AuditService } from '@/lib/services/audit.service';
import { AuditEventType } from '@/types/auth/permissions.types';
import { getClientIp } from '@/lib/middleware/auth';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const ipAddress = getClientIp(request);

    const validation = Validator.validate(resetPasswordSchema, body);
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

    const { token, newPassword } = validation.data;

    const passwordValidation = UserService.validatePasswordStrength(newPassword);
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

    const user = await UserService.resetPassword(token, newPassword);

    await AuditService.logAuditEvent({
      eventType: AuditEventType.PASSWORD_RESET_COMPLETED,
      userId: user.id,
      userEmail: user.email,
      userRole: user.role,
      ipAddress,
      userAgent: request.headers.get('user-agent') || undefined,
      success: true,
      details: {
        method: 'email_token',
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Password has been reset successfully',
      },
      { status: 200 },
    );
  } catch (error) {
    console.error('Reset password error:', error);

    await AuditService.logAuditEvent({
      eventType: AuditEventType.SUSPICIOUS_ACTIVITY,
      resource: 'password_reset',
      action: 'reset_failed',
      ipAddress: getClientIp(request),
      success: false,
      errorMessage: error instanceof Error ? error.message : 'Unknown error',
    });

    if (error instanceof Error && error.message === 'Invalid or expired reset token') {
      return NextResponse.json(
        {
          success: false,
          message: 'Invalid or expired reset token. Please request a new password reset link.',
        },
        { status: 400 },
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: 'An error occurred. Please try again later.',
      },
      { status: 500 },
    );
  }
}
