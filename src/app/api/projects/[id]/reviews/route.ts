import { NextResponse } from 'next/server';
import { redactProject } from '@/lib/secrets';
import { getProjectById, readProjectReviews, saveProjectReviews } from '@/lib/storage';
import { PipelineStats, PrimaryCategory, Sentiment, ReviewStatus } from '@/lib/types';
import { t } from '@/lib/i18n';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const project = getProjectById(id);
  if (!project) {
    return NextResponse.json({ error: t('Uygulama bulunamadı.') }, { status: 404 });
  }

  const reviews = readProjectReviews(id);

  const initialCat: Record<PrimaryCategory, number> = {
    BUG_CRASH: 0,
    FEATURE_REQUEST: 0,
    UX_UI_ISSUE: 0,
    PERFORMANCE: 0,
    PAYMENT_SUBSCRIPTION: 0,
    PRAISE: 0,
    SPAM_IRRELEVANT: 0
  };

  const initialUrgency: Record<number, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0
  };

  const initialSentiment: Record<Sentiment, number> = {
    POSITIVE: 0,
    NEUTRAL: 0,
    NEGATIVE: 0
  };

  const initialStatus: Record<ReviewStatus, number> = {
    OPEN: 0,
    REVIEWED: 0,
    SOLVED: 0,
    IGNORED: 0
  };

  const stats: PipelineStats = {
    total: reviews.length,
    ios_count: reviews.filter(r => r.platform === 'iOS').length,
    android_count: reviews.filter(r => r.platform === 'Android').length,
    category_breakdown: initialCat,
    urgency_breakdown: initialUrgency,
    sentiment_breakdown: initialSentiment,
    status_breakdown: initialStatus,
    avg_rating: reviews.length > 0
      ? Number((reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length).toFixed(1))
      : 0
  };

  reviews.forEach(r => {
    if (stats.category_breakdown[r.primary_category] !== undefined) {
      stats.category_breakdown[r.primary_category]++;
    }
    if (stats.urgency_breakdown[r.urgency_score] !== undefined) {
      stats.urgency_breakdown[r.urgency_score]++;
    }
    if (stats.sentiment_breakdown[r.sentiment] !== undefined) {
      stats.sentiment_breakdown[r.sentiment]++;
    }
    const st = r.status || 'OPEN';
    if (stats.status_breakdown[st] !== undefined) {
      stats.status_breakdown[st]++;
    }
  });

  return NextResponse.json({
    project: redactProject(project),
    stats,
    reviews
  });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const project = getProjectById(id);
    if (!project) {
      return NextResponse.json({ error: t('Uygulama bulunamadı.') }, { status: 404 });
    }

    const body = await req.json();
    const {
      review_id,
      status,
      primary_category,
      urgency_score,
      dev_insight
    } = body;

    const reviews = readProjectReviews(id);
    const targetIdx = reviews.findIndex(r => r.review_id === review_id);

    if (targetIdx === -1) {
      return NextResponse.json({ error: t('Yorum bulunamadı.') }, { status: 404 });
    }

    const review = reviews[targetIdx];

    // Feedback learning logs
    const { recordProjectFeedback } = await import('@/lib/storage');

    if (primary_category && primary_category !== review.primary_category) {
      recordProjectFeedback({
        projectId: id,
        review_id: review.review_id,
        feedback_type: 'CATEGORY_CORRECTION',
        original_value: review.primary_category,
        corrected_value: primary_category,
        user_review_text: review.original_text || review.summary,
        user_rating: review.rating
      });
      review.primary_category = primary_category;
    }

    if (urgency_score !== undefined && urgency_score !== review.urgency_score) {
      recordProjectFeedback({
        projectId: id,
        review_id: review.review_id,
        feedback_type: 'URGENCY_CORRECTION',
        original_value: review.urgency_score,
        corrected_value: urgency_score,
        user_review_text: review.original_text || review.summary,
        user_rating: review.rating
      });
      review.urgency_score = urgency_score;
    }

    if (dev_insight) {
      if (dev_insight.suspected_component && dev_insight.suspected_component !== review.dev_insight?.suspected_component) {
        recordProjectFeedback({
          projectId: id,
          review_id: review.review_id,
          feedback_type: 'DEV_COMPONENT_CORRECTION',
          original_value: review.dev_insight?.suspected_component,
          corrected_value: dev_insight.suspected_component,
          user_review_text: review.original_text || review.summary,
          user_rating: review.rating
        });
      }
      review.dev_insight = {
        ...review.dev_insight,
        ...dev_insight
      };
    }

    if (status) {
      review.status = status;
    }

    reviews[targetIdx] = review;
    saveProjectReviews(id, reviews);

    return NextResponse.json({
      success: true,
      review
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const project = getProjectById(id);
    if (!project) {
      return NextResponse.json({ error: t('Uygulama bulunamadı.') }, { status: 404 });
    }

    saveProjectReviews(id, []);

    return NextResponse.json({
      success: true,
      message: t('Tüm yorumlar ve analiz verileri sıfırlandı.')
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
