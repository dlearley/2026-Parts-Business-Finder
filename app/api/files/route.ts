import { NextRequest, NextResponse } from 'next/server';
import { withAuth, getUserFromRequest } from '@/lib/middleware/auth';
import { FileService } from '@/lib/services/file.service';
import { FileUploadResponse, FileListResponse } from '@/types/file.types';

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    // Check authentication
    const authResponse = await withAuth(request);
    if (authResponse) {
      return authResponse;
    }

    const user = await getUserFromRequest(request);

    // Parse form data for file upload
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const folder = formData.get('folder') as string || 'uploads';
    const accessLevel = formData.get('accessLevel') as string || 'private';
    const expiryDate = formData.get('expiryDate') as string || undefined;

    if (!file) {
      return NextResponse.json(
        { success: false, message: 'No file provided' } as FileUploadResponse,
        { status: 400 }
      );
    }

    // Validate access level
    const validAccessLevels = ['private', 'shared', 'public'];
    if (!validAccessLevels.includes(accessLevel)) {
      return NextResponse.json(
        { success: false, message: 'Invalid access level' } as FileUploadResponse,
        { status: 400 }
      );
    }

    // Parse expiry date if provided
    let expiryDateObj: Date | undefined;
    if (expiryDate) {
      try {
        expiryDateObj = new Date(expiryDate);
        if (isNaN(expiryDateObj.getTime())) {
          return NextResponse.json(
            { success: false, message: 'Invalid expiry date format' } as FileUploadResponse,
            { status: 400 }
          );
        }
      } catch (error) {
        return NextResponse.json(
          { success: false, message: 'Invalid expiry date format' } as FileUploadResponse,
          { status: 400 }
        );
      }
    }

    // Upload the file
    const fileMetadata = await FileService.uploadFile(
      user.userId,
      file,
      folder,
      accessLevel as any,
      expiryDateObj,
      { uploadedBy: user.userId }
    );

    // Generate signed URL for immediate access
    const signedUrl = await FileService.generateSignedUrl(fileMetadata.id);

    return NextResponse.json(
      {
        success: true,
        message: 'File uploaded successfully',
        fileId: fileMetadata.id,
        signedUrl: signedUrl,
        expiresAt: new Date(Date.now() + 3600000), // 1 hour from now
      } as FileUploadResponse,
      { status: 201 }
    );
  } catch (error) {
    console.error('File upload error:', error);
    
    let message = 'File upload failed';
    let status = 500;
    
    if (error instanceof Error) {
      if (error.message.includes('validation failed')) {
        message = error.message;
        status = 400;
      } else if (error.message.includes('quota exceeded')) {
        message = error.message;
        status = 403;
      } else if (error.message.includes('quarantined')) {
        message = error.message;
        status = 403;
      } else if (error.message.includes('malware')) {
        message = error.message;
        status = 403;
      }
    }

    return NextResponse.json(
      { success: false, message: message, errors: [error instanceof Error ? error.message : 'Unknown error'] } as FileUploadResponse,
      { status: status }
    );
  }
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    // Check authentication
    const authResponse = await withAuth(request);
    if (authResponse) {
      return authResponse;
    }

    const user = await getUserFromRequest(request);

    // Parse query parameters
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const pageSize = parseInt(searchParams.get('pageSize') || '20');

    // Get user files
    const { files, totalCount } = await FileService.getUserFiles(user.userId, page, pageSize);

    return NextResponse.json(
      {
        success: true,
        message: 'Files retrieved successfully',
        files: files,
        totalCount: totalCount,
        page: page,
        pageSize: pageSize,
      } as FileListResponse,
      { status: 200 }
    );
  } catch (error) {
    console.error('Get files error:', error);

    return NextResponse.json(
      {
        success: false,
        message: 'Failed to retrieve files',
        files: [],
        totalCount: 0,
        page: 1,
        pageSize: 20,
      } as FileListResponse,
      { status: 500 }
    );
  }
}