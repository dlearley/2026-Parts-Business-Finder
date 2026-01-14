import { NextRequest, NextResponse } from 'next/server';
import { withAuth, getUserFromRequest } from '@/lib/middleware/auth';
import { FileService } from '@/lib/services/file.service';
import { FileShareRequest } from '@/types/file.types';

export async function POST(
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

    // Parse request body
    const body = await request.json();
    const shareRequest: FileShareRequest = {
      fileId: fileId,
      userId: body.userId,
      orgId: body.orgId,
      permissionLevel: body.permissionLevel || 'read',
      expiresAt: body.expiresAt ? new Date(body.expiresAt) : undefined,
      accessToken: body.accessToken,
    };

    // Validate permission level
    const validPermissionLevels = ['read', 'write', 'manage'];
    if (!validPermissionLevels.includes(shareRequest.permissionLevel)) {
      return NextResponse.json(
        { success: false, message: 'Invalid permission level' },
        { status: 400 }
      );
    }

    // Share the file
    const permission = await FileService.shareFile(
      fileId,
      user.userId,
      shareRequest.userId!,
      shareRequest.permissionLevel as any,
      shareRequest.expiresAt
    );

    return NextResponse.json(
      {
        success: true,
        message: 'File shared successfully',
        permission: {
          id: permission.id,
          fileId: permission.fileId,
          userId: permission.userId,
          permissionLevel: permission.permissionLevel,
          sharedBy: permission.sharedBy,
          sharedAt: permission.sharedAt,
          expiresAt: permission.expiresAt,
          accessToken: permission.accessToken,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('File sharing error:', error);

    return NextResponse.json(
      {
        success: false,
        message: 'Failed to share file',
        errors: [error instanceof Error ? error.message : 'Unknown error'],
      },
      { status: 500 }
    );
  }
}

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

    // Get file permissions
    const permissions = await FileService.getFilePermissions(fileId);

    // Filter permissions - user can only see permissions they granted or their own access
    const visiblePermissions = permissions.filter((p) => 
      p.sharedBy === user.userId || p.userId === user.userId
    );

    return NextResponse.json(
      {
        success: true,
        message: 'File permissions retrieved successfully',
        permissions: visiblePermissions,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Get file permissions error:', error);

    return NextResponse.json(
      {
        success: false,
        message: 'Failed to retrieve file permissions',
        errors: [error instanceof Error ? error.message : 'Unknown error'],
      },
      { status: 500 }
    );
  }
}