import { NextRequest, NextResponse } from 'next/server';
import { UserService } from '@/lib/services/user.service';
import { Validator, verifyEmailSchema } from '@/lib/security/validators';
import { AuditService } from '@/lib/services/audit.service';
import { AuditEventType } from '@/types/auth/permissions.types';
import { getClientIp } from '@/lib/middleware/auth';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const ipAddress = getClientIp(request);

    const validation = Validator.validate(verifyEmailSchema, body);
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

    const { token } = validation.data;

    const user = await UserService.verifyEmail(token);

    await AuditService.logAuditEvent({
      eventType: AuditEventType.EMAIL_VERIFIED,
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
        message: 'Email verified successfully',
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          isEmailVerified: user.isEmailVerified,
        },
      },
      { status: 200 },
    );
  } catch (error) {
    console.error('Verify email error:', error);

    await AuditService.logAuditEvent({
      eventType: AuditEventType.SUSPICIOUS_ACTIVITY,
      resource: 'email_verification',
      action: 'verification_failed',
      ipAddress: getClientIp(request),
      success: false,
      errorMessage: error instanceof Error ? error.message : 'Unknown error',
    });

    if (error instanceof Error && error.message === 'Invalid or expired verification token') {
      return NextResponse.json(
        {
          success: false,
          message: 'Invalid or expired verification token. Please request a new verification email.',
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
