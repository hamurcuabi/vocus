import { NextResponse } from 'next/server';
import { getProjectById, readProjectReviews, saveProjectReviews } from '@/lib/storage';
import { analyzeReviewsBatch } from '@/lib/ai-client';
import { getAppContext } from '@/lib/store-listing';
import { sendWebhookAlert } from '@/lib/webhook';
import { AnalyzedReview, RawReview } from '@/lib/types';

/**
 * Executes a batch of AI analysis (up to 25 pending reviews per call).
 * Returns how many were analyzed, and whether there are remaining pending reviews.
 */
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
    const batchSize = body.batchSize || 25; // User requested batches of 25

    const reviews = readProjectReviews(id);
    
    // Find reviews that require analysis (is_analyzed === false or analysis_status === 'PENDING')
    const pendingIndices: number[] = [];
    reviews.forEach((r, idx) => {
      if (!r.is_analyzed || r.analysis_status === 'PENDING') {
        pendingIndices.push(idx);
      }
    });

    if (pendingIndices.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'Tüm yorumlar zaten analiz edilmiş durumda.',
        processedInThisBatch: 0,
        remainingPending: 0,
        completed: true
      });
    }

    // Slice current batch of 25
    const currentBatchIndices = pendingIndices.slice(0, batchSize);
    const rawToAnalyze: RawReview[] = currentBatchIndices.map(idx => {
      const r = reviews[idx];
      return {
        review_id: r.review_id,
        platform: r.platform,
        app_name: project.name,
        app_id: r.platform === 'iOS' ? project.iosAppId : project.androidPackageName,
        user_name: r.user_name || 'Anonymous',
        rating: r.rating,
        date: r.date || new Date().toISOString(),
        text: r.original_text || r.summary,
        app_version: r.app_version
      };
    });

    console.log(`[AI Batch Analyzer] Analyzing batch of ${rawToAnalyze.length} reviews for ${project.name}...`);

    // AI Inference with project business context
    const analyzedResults = await analyzeReviewsBatch(rawToAnalyze, {
      provider: project.aiProvider,
      model: project.aiModel,
      apiKey: project.aiApiKey,
      projectId: project.id,
      businessContext: await getAppContext(id)
    });

    const analyzedMap = new Map(analyzedResults.map(a => [a.review_id, a]));
    const newlyCompleted: AnalyzedReview[] = [];

    // Update reviews in place
    currentBatchIndices.forEach(idx => {
      const existingItem = reviews[idx];
      const aiResult = analyzedMap.get(existingItem.review_id);
      if (aiResult) {
        reviews[idx] = {
          ...aiResult,
          projectId: id,
          reply_text: existingItem.reply_text || aiResult.reply_text,
          reply_date: existingItem.reply_date || aiResult.reply_date,
          status: existingItem.status || 'OPEN',
          is_edited: existingItem.is_edited,
          edit_history: existingItem.edit_history,
          is_analyzed: true,
          analysis_status: 'ANALYZED'
        };
        newlyCompleted.push(reviews[idx]);
      }
    });

    // Webhook alert for critical reviews
    if (project.webhook?.enabled && project.webhook.url) {
      const criticals = newlyCompleted.filter(c => (c.urgency_score || 0) >= (project.webhook?.minUrgency || 4));
      if (criticals.length > 0) {
        try {
          await sendWebhookAlert(criticals, project);
        } catch (whErr) {
          console.error('[AI Batch] Webhook alert error:', whErr);
        }
      }
    }

    saveProjectReviews(id, reviews);

    const remainingPendingCount = pendingIndices.length - currentBatchIndices.length;

    return NextResponse.json({
      success: true,
      processedInThisBatch: currentBatchIndices.length,
      remainingPending: Math.max(0, remainingPendingCount),
      totalPendingStart: pendingIndices.length,
      completed: remainingPendingCount <= 0,
      message: `${currentBatchIndices.length} adet yorum yapay zeka ile başarıyla analiz edildi.`
    });
  } catch (err: any) {
    console.error('[AI Batch Error]:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
