import { NextResponse } from 'next/server';
import { getProjectById, keepReviewHistory, readProjectReviews, saveProjectReviews } from '@/lib/storage';
import { runScraper } from '@/lib/scraper';
import { analyzeReviewsBatch } from '@/lib/ai-client';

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

    const body = await req.json().catch(() => ({}));
    const count = body.count || project.ingestion.defaultFetchCount || 30;
    
    // Calculate date range from project ingestion schedule or body
    let startDate = body.startDate;
    let endDate = body.endDate;

    if (!startDate && project.ingestion?.defaultDateRangeDays) {
      const past = new Date();
      past.setDate(past.getDate() - project.ingestion.defaultDateRangeDays);
      startDate = past.toISOString().split('T')[0];
    }

    console.log(`[Project Pipeline ${id}] Running scraper (AI: ${project.aiProvider}, Model: ${project.aiModel || 'default'})`);
    console.log(`[Project Pipeline ${id}] Range: ${startDate || 'Any'} ~ ${endDate || 'Now'}, Count: ${count}`);

    // Step 1: Scrape
    const raw = await runScraper({
      iosAppId: project.iosAppId,
      androidPackageName: project.androidPackageName,
      count,
      country: project.country,
      lang: project.language,
      startDate,
      endDate
    });

    if (raw.length === 0) {
      return NextResponse.json({
        success: false,
        error: 'Bu tarih aralığında yorum bulunamadı.'
      }, { status: 400 });
    }

    // Step 2: AI Inference
    const analyzed = await analyzeReviewsBatch(raw, {
      provider: project.aiProvider,
      model: project.aiModel,
      apiKey: project.aiApiKey
    });

    // Step 3: Merge with existing project reviews
    const existing = readProjectReviews(id);
    const existingMap = new Map(existing.map(r => [r.review_id, r]));

    const merged: import('@/lib/types').AnalyzedReview[] = analyzed.map(r => {
      const prev = existingMap.get(r.review_id);
      if (!prev) {
        return {
          ...r,
          projectId: id,
          status: 'OPEN' as const
        };
      }

      // Check if text or rating changed
      const textChanged = prev.original_text && r.original_text && prev.original_text.trim() !== r.original_text.trim();
      const ratingChanged = prev.rating !== undefined && r.rating !== undefined && prev.rating !== r.rating;

      let isEdited = prev.is_edited || false;
      const history = [...(prev.edit_history || [])];

      if (textChanged || ratingChanged) {
        isEdited = true;
        history.unshift({
          previous_text: prev.original_text || prev.summary,
          previous_rating: prev.rating,
          edited_at: new Date().toISOString(),
          rating_delta: r.rating - prev.rating
        });
      }

      return {
        ...r,
        projectId: id,
        status: (prev.status || 'OPEN') as import('@/lib/types').ReviewStatus,
        is_edited: isEdited,
        edit_history: history
      };
    });

    // Step 4: Webhook Alerts (Slack / Discord)
    if (project.webhook?.enabled && project.webhook.url) {
      try {
        const { sendWebhookAlert } = await import('@/lib/webhook');
        await sendWebhookAlert(merged, project);
      } catch (webhookErr) {
        console.error('[Project Pipeline] Webhook dispatch error:', webhookErr);
      }
    }

    saveProjectReviews(id, keepReviewHistory(merged, existing));

    return NextResponse.json({
      success: true,
      message: `${merged.length} yorum çekildi ve analiz edildi.`,
      count: merged.length
    });
  } catch (error: any) {
    console.error(`[Project Pipeline] Error:`, error);
    return NextResponse.json({
      success: false,
      error: error.message || 'Beklenmeyen bir sorun oluştu.'
    }, { status: 500 });
  }
}
