import { isAiReady } from './ai';
import { getBrandVoice } from './brand-voice';
import { t } from './i18n';
import { analyzePendingReviews, fetchReviews } from './review-pipeline';

/** Fetching and analyzing runs on the server, so it goes on whatever screen is open. */
export interface RefreshJob {
  stage: 'fetching' | 'analyzing' | 'done';
  /** New or edited reviews found by the fetch; absent when only the analysis was asked for. */
  found?: number;
  remaining: number;
  error?: string;
}

// On globalThis: the scheduler and the route handlers are separate bundles with their own modules.
const holder = globalThis as typeof globalThis & { __vocusJobs?: Map<string, RefreshJob> };
const jobs = (holder.__vocusJobs ??= new Map());

export const getRefreshJob = (id: string): RefreshJob | null => jobs.get(id) ?? null;

/** Starts a job unless one is already running for this app. Never throws: problems end up in `error`. */
export async function refreshApp(id: string, { analyzeOnly = false } = {}): Promise<RefreshJob> {
  const running = jobs.get(id);
  if (running && running.stage !== 'done') return running;

  const job: RefreshJob = { stage: analyzeOnly ? 'analyzing' : 'fetching', remaining: 0 };
  jobs.set(id, job);
  try {
    if (!analyzeOnly) {
      job.found = (await fetchReviews(id)).pendingCount;
      job.stage = 'analyzing';
    }
    for (;;) {
      const { processed, remaining } = await analyzePendingReviews(id);
      job.remaining = remaining;
      if (remaining === 0) break;
      // The AI answered for none of the batch: asking again at once would not help.
      if (processed === 0) throw new Error(t('AI bazı yorumları okuyamadı; bunlar bekliyor. Biraz sonra yeniden deneyin.'));
    }
    if (isAiReady()) await getBrandVoice(id).catch(() => null); // relearns only when there are new replies
  } catch (err) {
    console.warn(`[Refresh] ${id}:`, err);
    job.error = (err as Error).message || t('Yorumlar çekilemedi.');
  }
  job.stage = 'done';
  return job;
}
