import { NextResponse } from 'next/server';

export async function POST(request: Request, { params }: { params: { id: string } }) {
  return NextResponse.json({ id: params.id, key: 'pf_new_rotated_key_...' });
}
