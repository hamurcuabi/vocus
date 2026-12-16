import { NextResponse } from 'next/server';
import { readDeepDives, saveDeepDive } from '@/lib/deep-dives';
import { t } from '@/lib/i18n';
import { executePMDeepDive, PM_PERSONAS, type PMPersonaId } from '@/lib/pm-skills';
import { getProjectById, readProjectReviews } from '@/lib/storage';
import { getAppContext } from '@/lib/store-listing';

type Context = { params: Promise<{ id: string }> };

/** Every saved expert opinion of the app. */
export async function GET(_req: Request, { params }: Context) {
  const { id } = await params;
  if (!getProjectById(id)) return NextResponse.json({ success: false, error: t('Uygulama bulunamadı.') }, { status: 404 });
  return NextResponse.json({ success: true, dives: readDeepDives(id) });
}

/** Asks one expert about one review and saves the answer. */
export async function POST(req: Request, { params }: Context) {
  try {
    const { id } = await params;
    if (!getProjectById(id)) return NextResponse.json({ success: false, error: t('Uygulama bulunamadı.') }, { status: 404 });

    const { review_id, persona_id } = await req.json().catch(() => ({}));
    const review = readProjectReviews(id).find((r) => r.review_id === review_id);
    if (!review) return NextResponse.json({ success: false, error: t('Yorum bulunamadı.') }, { status: 404 });

    const expert: PMPersonaId = Object.hasOwn(PM_PERSONAS, persona_id) ? persona_id : 'lead_pm';
    const result = { ...(await executePMDeepDive(review, expert, { businessContext: await getAppContext(id) })), createdAt: new Date().toISOString() };
    saveDeepDive(id, review.review_id, result);
    return NextResponse.json({ success: true, result });
  } catch (err) {
    console.error('[Expert opinion]', err);
    const message = err instanceof SyntaxError ? t('AI şu an yoğun, değerlendirme hazırlanamadı. Biraz sonra yeniden deneyin.') : (err as Error).message;
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
