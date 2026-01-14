import { NextResponse } from 'next/server';
import { ConsentService, ConsentType } from '@/lib/compliance/consent.service';

export async function GET() {
  // Get consent status for current user
  const userId = 'current-user-id'; // Would come from auth
  const consentService = new ConsentService();
  
  try {
    const consentStatus = await consentService.getConsentStatus(userId);
    return NextResponse.json(consentStatus);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to get consent status' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  // Update consent preferences
  const userId = 'current-user-id'; // Would come from auth
  const consentService = new ConsentService();
  
  try {
    const body = await request.json();
    const consentTypes = Object.keys(body) as ConsentType[];
    
    // Grant consent for selected types
    const grantedTypes = consentTypes.filter(type => body[type]);
    await consentService.grantConsent(userId, grantedTypes);
    
    // Withdraw consent for unselected types
    const withdrawnTypes = consentTypes.filter(type => !body[type]);
    await consentService.withdrawConsent(userId, withdrawnTypes);
    
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update consent' }, { status: 500 });
  }
}

export async function DELETE() {
  // Withdraw all consents
  const userId = 'current-user-id'; // Would come from auth
  const consentService = new ConsentService();
  
  try {
    const allConsentTypes = Object.values(ConsentType);
    await consentService.withdrawConsent(userId, allConsentTypes);
    
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to withdraw all consents' }, { status: 500 });
  }
}