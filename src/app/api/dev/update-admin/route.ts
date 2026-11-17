import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// TEMPORARY diagnostic, used once. Disabled: it answered anyone without logging in.
export async function GET() {
  return NextResponse.json({ error: 'Disabled' }, { status: 410 });
}
