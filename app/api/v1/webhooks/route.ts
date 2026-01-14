import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  // Logic to create a webhook
  return NextResponse.json({ message: 'Webhook created' }, { status: 201 });
}

export async function GET(request: Request) {
  // Logic to list webhooks
  return NextResponse.json({ webhooks: [] });
}
