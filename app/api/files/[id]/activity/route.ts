import { NextRequest, NextResponse } from 'next/server';
import { withAuth, getUserFromRequest } from '@/lib/middleware/auth';
import { FileService } from '@/lib/services/file.service';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
): Promise<NextResponse> {
  try {
    // Check authentication
    const authResponse = await withAuth(request);
    if (authResponse) {
      return authResponse;
    }

    const user = await getUserFromRequest(request);
    const fileId = params.id;

    // Check if user has access to the file
    const fileMetadata = await FileService.getFileMetadata(fileId);
    if (!fileMetadata) {
      return NextResponse.json(
        { success: false, message: 'File not found' },
        { status: 404 }
      );
    }

    if (fileMetadata.userId !== user.userId) {
      // Check if user has been granted access
      const permissions = await FileService.getFilePermissions(fileId);
      const hasAccess = permissions.some(
        (p) => p.userId === user.userId && new Date() < (p.expiresAt || new Date(Date.now() + 1000 * 60 * 60 * 24 * 365)) // 1 year default
      );

      if (!hasAccess) {
        return NextResponse.json(
          { success: false, message: 'Unauthorized access to file' },
          { status: 403 }
        );
      }
    }

    // Parse query parameters
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const pageSize = parseInt(searchParams.get('pageSize') || '20');

    // Get file activity
    const { activities, totalCount } = await FileService.getFileActivity(fileId, page, pageSize);

    return NextResponse.json(
      {
        success: true,
        message: 'File activity retrieved successfully',
        activities: activities,
        totalCount: totalCount,
        page: page,
        pageSize: pageSize,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Get file activity error:', error);

    return NextResponse.json(
      {
        success: false,
        message: 'Failed to retrieve file activity',
        errors: [error instanceof Error ? error.message : 'Unknown error'],
      },
      { status: 500 }
    );
  }
}