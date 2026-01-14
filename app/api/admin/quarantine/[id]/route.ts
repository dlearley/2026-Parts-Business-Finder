import { NextRequest, NextResponse } from 'next/server';
import { withAuth, getUserFromRequest, requireAdmin } from '@/lib/middleware/auth';
import { FileService } from '@/lib/services/file.service';

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
): Promise<NextResponse> {
  try {
    // Check authentication and admin role
    const authResponse = await requireAdmin()(request);
    if (authResponse) {
      return authResponse;
    }

    const user = await getUserFromRequest(request);
    const fileId = params.id;

    // Parse request body
    const body = await request.json();
    const action = body.action; // 'approve' or 'reject'
    const adminNotes = body.adminNotes;

    if (!['approve', 'reject'].includes(action)) {
      return NextResponse.json(
        { success: false, message: 'Invalid action. Must be approve or reject' },
        { status: 400 }
      );
    }

    // Review quarantined file
    await FileService.reviewQuarantinedFile(fileId, user.userId, action, adminNotes);

    return NextResponse.json(
      {
        success: true,
        message: `File ${action === 'approve' ? 'approved' : 'rejected'} successfully`,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Quarantine review error:', error);

    return NextResponse.json(
      {
        success: false,
        message: 'Failed to review quarantined file',
        errors: [error instanceof Error ? error.message : 'Unknown error'],
      },
      { status: 500 }
    );
  }
}