import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  return NextResponse.json({
    currentMonth: {
      requests: 450,
      limit: 1000
    }
  });
}
