import { NextResponse } from 'next/server';
import { interpretIdea } from '@/lib/idea-interpreter';

const MAX_LENGTH = 2000;

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const text = typeof body.text === 'string' ? body.text.trim().slice(0, MAX_LENGTH) : '';
  if (!text) return NextResponse.json({ success: false, error: 'Önce fikrinizi yazın.' }, { status: 400 });
  return NextResponse.json({ success: true, idea: await interpretIdea(id, text) });
}
