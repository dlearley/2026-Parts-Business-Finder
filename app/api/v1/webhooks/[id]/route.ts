import { NextResponse } from 'next/server';

export async function GET(request: Request, { params }: { params: { id: string } }) {
  return NextResponse.json({ id: params.id, url: 'https://example.com/webhook' });
}

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  return NextResponse.json({ id: params.id, message: 'Webhook updated' });
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  return NextResponse.json({ message: 'Webhook deleted' });
}
