import { NextResponse } from 'next/server';
import { BreachResponseService } from '@/lib/compliance/breach-response';

export async function POST(request: Request) {
  // Report a data breach
  const breachService = new BreachResponseService();
  
  try {
    const breachData = await request.json();
    
    // Assess the breach
    const assessedBreach = await breachService.assessBreach(breachData);
    
    // Report to authorities if required
    if (assessedBreach.riskLevel === 'high') {
      await breachService.notifyAuthorities(assessedBreach);
    }
    
    // Report the breach
    await breachService.reportBreach(assessedBreach);
    
    return NextResponse.json({ success: true, breachId: assessedBreach.id });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to report breach' }, { status: 500 });
  }
}