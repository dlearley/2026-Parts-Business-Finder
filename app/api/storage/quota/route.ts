import { NextRequest, NextResponse } from 'next/server';
import { withAuth, getUserFromRequest } from '@/lib/middleware/auth';
import { FileService } from '@/lib/services/file.service';

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    // Check authentication
    const authResponse = await withAuth(request);
    if (authResponse) {
      return authResponse;
    }

    const user = await getUserFromRequest(request);

    // Get storage quota
    const quota = await FileService.getUserStorageQuota(user.userId);

    return NextResponse.json(
      {
        success: true,
        message: 'Storage quota retrieved successfully',
        quota: {
          usedStorage: quota.usedStorage,
          totalStorage: quota.totalStorage,
          usedPercentage: Math.round((quota.usedStorage / quota.totalStorage) * 100),
          fileCount: quota.fileCount,
          maxFiles: quota.maxFiles,
          fileCountPercentage: Math.round((quota.fileCount / quota.maxFiles) * 100),
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Get storage quota error:', error);

    return NextResponse.json(
      {
        success: false,
        message: 'Failed to retrieve storage quota',
        errors: [error instanceof Error ? error.message : 'Unknown error'],
      },
      { status: 500 }
    );
  }
}