import { NextResponse } from 'next/server';
import { addDemoApp, DEMO_ID } from '@/lib/demo';

export async function POST() {
  addDemoApp();
  return NextResponse.json({ success: true, id: DEMO_ID });
}
