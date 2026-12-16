import { NextResponse } from 'next/server';
import { analyzePendingReviews } from '@/lib/review-pipeline';
import { getProjectById } from '@/lib/storage';

/** Analyzes the next batch of waiting reviews and says how many are left. */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!getProjectById(id)) {
      return NextResponse.json({ success: false, error: 'Uygulama bulunamadı.' }, { status: 404 });
    }
    const { batchSize } = await req.json().catch(() => ({}));
    const { processed, remaining, totalPending } = await analyzePendingReviews(id, batchSize);
    return NextResponse.json({
      success: true,
      processedInThisBatch: processed,
      remainingPending: remaining,
      totalPendingStart: totalPending,
      completed: remaining === 0,
      message: processed > 0 ? `${processed} yorum analiz edildi.` : 'Bütün yorumlar zaten analiz edilmiş.'
    });
  } catch (err) {
    console.error('[AI Batch Error]:', err);
    return NextResponse.json({ success: false, error: (err as Error).message }, { status: 500 });
  }
}
