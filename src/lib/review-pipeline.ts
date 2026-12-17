import { analyzeReviewOffline, analyzeReviewsBatch } from './ai-client';
import { runScraper } from './scraper';
import { getProjectById, getProjects, keepReviewHistory, readProjectReviews, saveProjectReviews, updateProject } from './storage';
import { getAppContext } from './store-listing';
import { sendWebhookAlert } from './webhook';
import type { AnalyzedReview, RawReview } from './types';
import { t } from './i18n';

/** Fetching and analyzing reviews, used by the buttons in the app and by the automatic fetch. */

/** Runs one job per app at a time, so two fetches cannot overwrite each other's reviews. */
// On globalThis: the scheduler and the route handlers are separate bundles with their own modules.
const holder = globalThis as typeof globalThis & { __vocusQueues?: Map<string, Promise<unknown>> };
const queues = (holder.__vocusQueues ??= new Map());
function inTurn<T>(id: string, job: () => Promise<T>): Promise<T> {
  const run = (queues.get(id) ?? Promise.resolve()).then(job, job);
  queues.set(id, run.catch(() => {}));
  return run;
}

export interface FetchOptions {
  count?: number;
  startDate?: string;
  endDate?: string;
}

/**
 * Reads new reviews from the stores and merges them into what is stored.
 * - unchanged and already analyzed: the analysis is kept
 * - new or edited: stored as PENDING, for analyzePendingReviews to pick up
 * - no longer returned by the stores: kept (see keepReviewHistory)
 */
export const fetchReviews = (id: string, options: FetchOptions = {}) => inTurn(id, () => fetchNow(id, options));

async function fetchNow(id: string, options: FetchOptions) {
  const project = getProjectById(id);
  if (!project) throw new Error(t('Uygulama bulunamadı.'));

  const count = options.count || project.ingestion.defaultFetchCount || 50;
  const { endDate } = options;
  let { startDate } = options;
  // The first fetch takes whatever the stores have: a small app may have no review from the last weeks.
  if (!startDate && project.ingestion.defaultDateRangeDays && readProjectReviews(id).length > 0) {
    startDate = new Date(Date.now() - project.ingestion.defaultDateRangeDays * 86_400_000).toISOString().split('T')[0];
  }

  const sourceMode = project.ingestion?.sourceMode || project.storeApis?.source || 'scraper';
  let raw: RawReview[] = [];
  let ingestionSourceUsed = t('Mağaza sayfası');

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
        ingestionSourceUsed = t('Resmi mağaza API’si');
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
    ingestionSourceUsed = t('Mağaza sayfası');
  }

  // The app may have been deleted while the stores were answering.
  if (!getProjectById(id)) throw new Error(t('Uygulama bulunamadı.'));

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
      summary: r.text ? r.text.substring(0, 100) : t('Yeni mağaza yorumu'),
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
  updateProject(id, {
    ingestion: { ...getProjectById(id)!.ingestion, lastPolledAt: new Date().toISOString(), lastDetectedNewCount: pendingCount + editedCount },
  });

  return { source: ingestionSourceUsed, cachedCount, pendingCount: pendingCount + editedCount, reviews: allReviews };
}

const isPending = (r: AnalyzedReview) => !r.is_analyzed || r.analysis_status === 'PENDING';

/**
 * Analyzes up to `batchSize` waiting reviews. When the AI is busy it throws and the reviews stay waiting.
 */
export const analyzePendingReviews = (id: string, batchSize = 25) => inTurn(id, () => analyzeNow(id, batchSize));

async function analyzeNow(id: string, batchSize: number) {
  const project = getProjectById(id);
  if (!project) throw new Error(t('Uygulama bulunamadı.'));

  const pending = readProjectReviews(id).filter(isPending);
  const batch = pending.slice(0, batchSize);
  if (batch.length === 0) return { processed: 0, remaining: 0, totalPending: 0 };

  const results = await analyzeReviewsBatch(
    batch.map((r): RawReview => ({
      review_id: r.review_id,
      platform: r.platform,
      app_name: project.name,
      app_id: r.platform === 'iOS' ? project.iosAppId : project.androidPackageName,
      user_name: r.user_name || t('Anonymous'),
      rating: r.rating,
      date: r.date || new Date().toISOString(),
      text: r.original_text || r.summary,
      app_version: r.app_version,
    })),
    {
      projectId: project.id,
      businessContext: await getAppContext(id),
    }
  );
  if (!getProjectById(id)) throw new Error(t('Uygulama bulunamadı.'));

  // Read again: statuses may have been changed while the AI was working.
  const analyzed = new Map(results.map((a) => [a.review_id, a]));
  const completed: AnalyzedReview[] = [];
  const reviews = readProjectReviews(id).map((current) => {
    const result = analyzed.get(current.review_id);
    if (!result) return current;
    const merged: AnalyzedReview = {
      ...result,
      projectId: id,
      reply_text: current.reply_text || result.reply_text,
      reply_date: current.reply_date || result.reply_date,
      status: current.status || 'OPEN',
      is_edited: current.is_edited,
      edit_history: current.edit_history,
      is_analyzed: true,
      analysis_status: 'ANALYZED',
    };
    completed.push(merged);
    return merged;
  });
  saveProjectReviews(id, reviews);
  await sendWebhookAlert(completed, project); // sends only urgent ones, and only when switched on

  // `processed` counts only the reviews the AI answered for; the others keep waiting.
  return { processed: completed.length, remaining: pending.length - completed.length, totalPending: pending.length };
}

/** After an AI is connected: reviews that only have keyword labels wait for a real analysis. */
export async function requeueKeywordReviews() {
  for (const { id } of getProjects()) {
    await inTurn(id, async () => {
      const reviews = readProjectReviews(id);
      if (!reviews.some((r) => r.engine_type === 'HEURISTIC' && r.is_analyzed)) return;
      saveProjectReviews(id, reviews.map((r) => (r.engine_type === 'HEURISTIC' ? { ...r, is_analyzed: false, analysis_status: 'PENDING' as const } : r)));
    });
  }
}
