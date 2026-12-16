import { NextResponse } from 'next/server';
import { getAppContext } from '@/lib/store-listing';
import { getProjectById, readProjectReviews } from '@/lib/storage';
import { executePMDeepDive, PM_PERSONAS, PMPersonaId } from '@/lib/pm-skills';
import { t } from '@/lib/i18n';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  // Return list of available personas
  return NextResponse.json({
    personas: Object.values(PM_PERSONAS).map(p => ({
      id: p.id,
      name: p.name,
      title: p.title,
      avatar: p.avatar,
      badgeColor: p.badgeColor,
      focus: p.focus
    }))
  });
}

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
    const { review_id, review: directReview, persona_id = 'lead_pm' } = body;

    let targetReview = directReview;
    if (!targetReview && review_id) {
      const allReviews = readProjectReviews(id);
      targetReview = allReviews.find(r => r.review_id === review_id);
    }

    if (!targetReview) {
      return NextResponse.json({ error: t('Yorum bulunamadı.') }, { status: 404 });
    }

    const result = await executePMDeepDive(targetReview, persona_id as PMPersonaId, {
      provider: project.aiProvider,
      apiKey: project.aiApiKey,
      model: project.aiModel,
      businessContext: await getAppContext(id)
    });

    return NextResponse.json({
      success: true,
      result
    });
  } catch (err: any) {
    console.error('[API PM Deep Dive Error]:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
