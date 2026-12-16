import { after, NextResponse } from 'next/server';
import { getBrandVoice } from '@/lib/brand-voice';
import { getProjectById, keepReviewHistory, readProjectReviews, saveProjectReviews } from '@/lib/storage';
import { runScraper } from '@/lib/scraper';
import { AnalyzedReview, RawReview } from '@/lib/types';
import { analyzeReviewOffline } from '@/lib/ai-client';

/**
 * Fetch stage: Pulls reviews from Apple App Store and Google Play Store.
 * Checks against existing project database:
 * - If a review already exists and text/rating haven't changed: keeps cached analysis and marks as UNCHANGED_CACHED (is_analyzed: true)
 * - If a review is brand new or edited: stores raw details and marks as PENDING (is_analyzed: false)
 * - Stored reviews the stores no longer return are kept (see keepReviewHistory)
 * Instantly returns the full list so the user immediately sees all reviews in the UI.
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

    if (!project.iosAppId && !project.androidPackageName) {
      return NextResponse.json({ success: false, error: 'Bu örnek uygulamanın mağaza sayfası yok. Yorum çekmek için kendi uygulamanızı ekleyin.' }, { status: 400 });
    }

    const body = await req.json().catch(() => ({}));
    const count = body.count || project.ingestion.defaultFetchCount || 50;

    let startDate = body.startDate;
    let endDate = body.endDate;
    if (!startDate && project.ingestion?.defaultDateRangeDays) {
      const past = new Date();
      past.setDate(past.getDate() - project.ingestion.defaultDateRangeDays);
      startDate = past.toISOString().split('T')[0];
    }

    console.log(`[Store Fetch] Ingesting reviews for ${project.name} (${project.iosAppId} / ${project.androidPackageName})...`);

    const sourceMode = project.ingestion?.sourceMode || project.storeApis?.source || 'scraper';
    let raw: RawReview[] = [];
    let ingestionSourceUsed = 'Mağaza sayfası';

    // 1. Try Official APIs if configured and selected
    if (sourceMode === 'official_api' || sourceMode === 'hybrid') {
      try {
        const { fetchAppStoreConnectReviews, fetchGooglePlayDeveloperReviews } = await import('@/lib/official-store-api');
        
        const officialPromises = [];
        if (project.storeApis?.appStoreConnect?.enabled) {
          officialPromises.push(fetchAppStoreConnectReviews(project, count).catch(err => {
            console.warn('[Official API] Apple failed:', err.message);
            return [] as RawReview[];
          }));
        }
        if (project.storeApis?.googlePlay?.enabled) {
          officialPromises.push(fetchGooglePlayDeveloperReviews(project, count).catch(err => {
            console.warn('[Official API] Google failed:', err.message);
            return [] as RawReview[];
          }));
        }

        const results = await Promise.all(officialPromises);
        const officialReviews = results.flat();
        if (officialReviews.length > 0) {
          raw = officialReviews;
          ingestionSourceUsed = 'Resmi mağaza API’si';
        }
      } catch (err: any) {
        console.warn('[Official API Ingestion] Fallback to scraper:', err.message);
      }
    }

    // 2. Fallback or primary scraper
    if (raw.length === 0) {
      raw = await runScraper({
        iosAppId: project.iosAppId,
        androidPackageName: project.androidPackageName,
        count,
        country: project.country,
        lang: project.language,
        startDate,
        endDate
      });
      ingestionSourceUsed = 'Mağaza sayfası';
    }


    if (raw.length === 0) {
      return NextResponse.json({
        success: false,
        error: 'Mağazalardan yorum alınamadı. Biraz sonra yeniden deneyin.'
      }, { status: 400 });
    }

    // Read existing database
    const existing = readProjectReviews(id);
    const existingMap = new Map(existing.map(r => [r.review_id, r]));

    let cachedCount = 0;
    let pendingCount = 0;
    let editedCount = 0;

    const mergedList: AnalyzedReview[] = raw.map((r) => {
      const prev = existingMap.get(r.review_id);

      // Check if unchanged & already analyzed
      if (prev && prev.is_analyzed) {
        const textSame = (prev.original_text || '').trim() === (r.text || '').trim();
        const ratingSame = prev.rating === r.rating;

        if (textSame && ratingSame) {
          cachedCount++;
          return {
            ...prev,
            reply_text: r.reply_text || prev.reply_text,
            reply_date: r.reply_date || prev.reply_date,
            analysis_status: 'UNCHANGED_CACHED' as const,
            is_analyzed: true
          };
        } else {
          // Review was edited by user!
          const provisional = analyzeReviewOffline(r);
          editedCount++;
          const history = [...(prev.edit_history || [])];
          history.unshift({
            previous_text: prev.original_text || prev.summary,
            previous_rating: prev.rating,
            edited_at: new Date().toISOString(),
            rating_delta: r.rating - prev.rating
          });

          return {
            ...prev,
            reply_text: r.reply_text || prev.reply_text,
            reply_date: r.reply_date || prev.reply_date,
            rating: r.rating,
            original_text: r.text,
            is_edited: true,
            edit_history: history,
            is_analyzed: false,
            analysis_status: 'PENDING' as const,
            // Provisional labels until the AI analysis finishes
            engine_type: 'HEURISTIC' as const,
            primary_category: provisional.primary_category,
            sentiment: provisional.sentiment,
            urgency_score: provisional.urgency_score,
            secondary_tags: provisional.secondary_tags
          };
        }
      }

      // Brand new review: provisional labels now, AI analysis right after
      pendingCount++;
      return {
        ...analyzeReviewOffline(r),
        summary: r.text ? r.text.substring(0, 100) : 'Yeni mağaza yorumu',
        projectId: id,
        reply_text: r.reply_text,
        reply_date: r.reply_date,
        status: 'OPEN' as const,
        is_analyzed: false,
        analysis_status: 'PENDING' as const
      };
    });

    const allReviews = keepReviewHistory(mergedList, existing);
    saveProjectReviews(id, allReviews);
    after(() => getBrandVoice(id)); // relearns only when there are new replies

    return NextResponse.json({
      success: true,
      message: pendingCount + editedCount > 0
        ? `${pendingCount + editedCount} yeni veya değişmiş yorum bulundu.`
        : 'Yeni yorum yok, liste güncel.',
      source: ingestionSourceUsed,
      total: allReviews.length,
      cachedCount,
      pendingCount: pendingCount + editedCount,
      reviews: allReviews
    });

  } catch (err: any) {
    console.error('[Store Fetch Error]:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
