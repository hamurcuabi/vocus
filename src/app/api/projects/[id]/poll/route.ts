import { NextResponse } from 'next/server';
import { getProjectById } from '@/lib/storage';
import { pollProjectReviews } from '@/lib/auto-poller';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const project = getProjectById(id);
    if (!project) {
      return NextResponse.json({ error: 'Uygulama bulunamadı.' }, { status: 404 });
    }

    const result = await pollProjectReviews(id);
    return NextResponse.json({ success: true, result });
  } catch (err: any) {
    console.error('[API Auto Poller Error]:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
