import { NextResponse } from 'next/server';
import { DataExportService } from '@/lib/compliance/export.service';

export async function GET() {
  // Export user data
  const userId = 'current-user-id'; // Would come from auth
  const exportService = new DataExportService();
  
  try {
    const userData = await exportService.exportUserData(userId);
    
    // Generate JSON export
    const exportFile = await exportService.generateExportFile(userData, 'json');
    
    return new NextResponse(exportFile, {
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': 'attachment; filename="user-data-export.json"'
      }
    });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to export user data' }, { status: 500 });
  }
}