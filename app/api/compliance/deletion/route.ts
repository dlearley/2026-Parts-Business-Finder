import { NextResponse } from 'next/server';
import { DataDeletionService } from '@/lib/compliance/deletion.service';

export async function POST(request: Request) {
  // Request data deletion
  const userId = 'current-user-id'; // Would come from auth
  const deletionService = new DataDeletionService();
  
  try {
    const body = await request.json();
    const { reason } = body;
    
    if (!reason) {
      return NextResponse.json({ error: 'Reason is required' }, { status: 400 });
    }
    
    const deletionRequest = await deletionService.requestDeletion(userId, reason);
    
    return NextResponse.json(deletionRequest);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to request deletion' }, { status: 500 });
  }
}

export async function DELETE() {
  // Execute data deletion (after grace period)
  const userId = 'current-user-id'; // Would come from auth
  const deletionService = new DataDeletionService();
  
  try {
    await deletionService.executeDeletion(userId);
    
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to execute deletion' }, { status: 500 });
  }
}