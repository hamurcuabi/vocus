import { after, NextResponse } from 'next/server';
import { getBrandVoice } from '@/lib/brand-voice';
import { fetchReviews, NoReviewsError } from '@/lib/review-pipeline';
import { getProjectById } from '@/lib/storage';
import { t } from '@/lib/i18n';

/** Reads new reviews from the stores. They are shown at once; the AI analysis follows separately. */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const project = getProjectById(id);
    if (!project) {
      return NextResponse.json({ success: false, error: t('Uygulama bulunamadı.') }, { status: 404 });
    }
    if (!project.iosAppId && !project.androidPackageName) {
      return NextResponse.json({ success: false, error: t('Bu örnek uygulamanın mağaza sayfası yok. Yorum çekmek için kendi uygulamanızı ekleyin.') }, { status: 400 });
    }

    const { count, startDate, endDate } = await req.json().catch(() => ({}));
    const result = await fetchReviews(id, { count, startDate, endDate });
    after(() => getBrandVoice(id)); // relearns only when there are new replies

    return NextResponse.json({
      success: true,
      message: result.pendingCount > 0 ? t('{0} yeni veya değişmiş yorum bulundu.', result.pendingCount) : t('Yeni yorum yok, liste güncel.'),
      source: result.source,
      total: result.reviews.length,
      cachedCount: result.cachedCount,
      pendingCount: result.pendingCount,
      reviews: result.reviews
    });
  } catch (err) {
    console.error('[Store Fetch Error]:', err);
    return NextResponse.json({ success: false, error: (err as Error).message }, { status: err instanceof NoReviewsError ? 400 : 500 });
  }
}
