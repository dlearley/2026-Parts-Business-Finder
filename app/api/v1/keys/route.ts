import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  // Logic to create an API key
  return NextResponse.json({ message: 'Key created' }, { status: 201 });
}

export async function GET(request: Request) {
  // Logic to list API keys
  return NextResponse.json({ keys: [] });
}
