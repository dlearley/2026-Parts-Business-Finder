import { NextResponse } from 'next/server';

export async function GET(request: Request, { params }: { params: { id: string } }) {
  return NextResponse.json({ id: params.id, name: 'Sample Key' });
}

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  return NextResponse.json({ id: params.id, message: 'Key updated' });
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  return NextResponse.json({ message: 'Key deleted' });
}
