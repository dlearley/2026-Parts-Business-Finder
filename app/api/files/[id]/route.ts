import { NextRequest, NextResponse } from 'next/server';
import { withAuth, getUserFromRequest } from '@/lib/middleware/auth';
import { FileService } from '@/lib/services/file.service';
import { FileDownloadResponse } from '@/types/file.types';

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

    // Get file metadata
    const fileMetadata = await FileService.getFileMetadata(fileId);
    if (!fileMetadata) {
      return NextResponse.json(
        { success: false, message: 'File not found' } as FileDownloadResponse,
        { status: 404 }
      );
    }

    // Check if user has access to the file
    if (fileMetadata.userId !== user.userId) {
      // Check if user has been granted access
      const permissions = await FileService.getFilePermissions(fileId);
      const hasAccess = permissions.some(
        (p) => p.userId === user.userId && new Date() < (p.expiresAt || new Date(Date.now() + 1000 * 60 * 60 * 24 * 365)) // 1 year default
      );

      if (!hasAccess) {
        return NextResponse.json(
          { success: false, message: 'Unauthorized access to file' } as FileDownloadResponse,
          { status: 403 }
        );
      }
    }

    // Generate signed URL
    const signedUrl = await FileService.generateSignedUrl(fileId);

    return NextResponse.json(
      {
        success: true,
        message: 'Download URL generated successfully',
        fileId: fileMetadata.id,
        signedUrl: signedUrl,
        expiresAt: new Date(Date.now() + 3600000), // 1 hour from now
        filename: fileMetadata.originalFilename,
        fileSize: fileMetadata.fileSize,
        mimeType: fileMetadata.mimeType,
      } as FileDownloadResponse,
      { status: 200 }
    );
  } catch (error) {
    console.error('File download error:', error);

    return NextResponse.json(
      {
        success: false,
        message: 'Failed to generate download URL',
        errors: [error instanceof Error ? error.message : 'Unknown error'],
      } as FileDownloadResponse,
      { status: 500 }
    );
  }
}

export async function DELETE(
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
    const permanent = request.nextUrl.searchParams.get('permanent') === 'true';

    // Delete the file
    await FileService.deleteFile(fileId, user.userId, permanent);

    return NextResponse.json(
      {
        success: true,
        message: `File ${permanent ? 'permanently deleted' : 'moved to trash'}`,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('File deletion error:', error);

    return NextResponse.json(
      {
        success: false,
        message: 'Failed to delete file',
        errors: [error instanceof Error ? error.message : 'Unknown error'],
      },
      { status: 500 }
    );
  }
}