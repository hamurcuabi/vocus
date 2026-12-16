import { NextResponse } from 'next/server';
import { getProjectById } from '@/lib/storage';
import { sendWebhookAlert } from '@/lib/webhook';
import { isMasked } from '@/lib/secrets';
import { AnalyzedReview } from '@/lib/types';
import { t } from '@/lib/i18n';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const project = getProjectById(id);
    if (!project) {
      return NextResponse.json({ error: t('Uygulama bulunamadı.') }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const testWebhook = body.webhook ? { ...body.webhook } : project.webhook;
    // The settings page only holds a masked URL: test with the stored one unless a new one was typed.
    if (body.webhook && isMasked(testWebhook.url)) testWebhook.url = project.webhook?.url || '';

    if (!testWebhook?.url) {
      return NextResponse.json({ error: t('Bildirim adresi girilmedi.') }, { status: 400 });
    }

    // Retrieve real reviews from project database
    const { readProjectReviews } = await import('@/lib/storage');
    const existingReviews = readProjectReviews(id);
    
    // Pick real critical or recent review, or fail if no reviews yet
    let reviewsToTest = existingReviews.filter(r => (r.urgency_score || 0) >= 3);
    if (reviewsToTest.length === 0) {
      reviewsToTest = existingReviews.slice(0, 1);
    }

    if (reviewsToTest.length === 0) {
      return NextResponse.json({
        success: false,
        error: t('Deneme için en az bir yorum gerekiyor. Önce yorumları çekin.')
      }, { status: 400 });
    }

    const result = await sendWebhookAlert(reviewsToTest.slice(0, 1), {
      ...project,
      webhook: {
        ...testWebhook,
        enabled: true,
        minUrgency: 1 // ensure test alert dispatches
      }
    });

    if (result.success) {
      return NextResponse.json({ success: true, message: t('Deneme bildirimi gönderildi.') });
    } else {
      return NextResponse.json({ success: false, error: t('Bildirim gönderilemedi. Adresi kontrol edin.') }, { status: 500 });
    }
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
