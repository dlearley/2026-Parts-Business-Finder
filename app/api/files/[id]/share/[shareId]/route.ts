import { NextRequest, NextResponse } from 'next/server';
import { withAuth, getUserFromRequest } from '@/lib/middleware/auth';
import { FileService } from '@/lib/services/file.service';

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string; shareId: string } }
): Promise<NextResponse> {
  try {
    // Check authentication
    const authResponse = await withAuth(request);
    if (authResponse) {
      return authResponse;
    }

    const user = await getUserFromRequest(request);
    const fileId = params.id;
    const shareId = params.shareId;

    // Revoke file access
    await FileService.revokeFileAccess(shareId, user.userId);

    return NextResponse.json(
      {
        success: true,
        message: 'File access revoked successfully',
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Revoke file access error:', error);

    return NextResponse.json(
      {
        success: false,
        message: 'Failed to revoke file access',
        errors: [error instanceof Error ? error.message : 'Unknown error'],
      },
      { status: 500 }
    );
  }
}