import { NextRequest, NextResponse } from 'next/server';
import { withAuth, getUserFromRequest, requireAdmin } from '@/lib/middleware/auth';
import { FileService } from '@/lib/services/file.service';
import { QuarantineListResponse } from '@/types/file.types';

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    // Check authentication and admin role
    const authResponse = await requireAdmin()(request);
    if (authResponse) {
      return authResponse;
    }

    const user = await getUserFromRequest(request);

    // Get quarantined files
    const quarantinedFiles = await FileService.getQuarantinedFiles();

    return NextResponse.json(
      {
        success: true,
        message: 'Quarantined files retrieved successfully',
        files: quarantinedFiles,
        totalCount: quarantinedFiles.length,
      } as QuarantineListResponse,
      { status: 200 }
    );
  } catch (error) {
    console.error('Get quarantined files error:', error);

    return NextResponse.json(
      {
        success: false,
        message: 'Failed to retrieve quarantined files',
        files: [],
        totalCount: 0,
      } as QuarantineListResponse,
      { status: 500 }
    );
  }
}