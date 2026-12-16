import { getGeminiKey } from './app-settings';
import { getBrandVoice } from './brand-voice';
import { analyzePendingReviews, fetchReviews, NoReviewsError } from './review-pipeline';
import { getProjects } from './storage';
import type { ProjectSettings } from './types';

/** Fetches reviews on their own while VoCus is running. Started once, from instrumentation.ts. */

const CHECK_EVERY_MS = 60_000;
const RETRY_AFTER_MS = 60 * 60_000;
const HOUR = 60 * 60_000;
const INTERVAL_MS = { every_6h: 6 * HOUR, daily: 24 * HOUR };

const lastTry = new Map<string, number>();

export function isDue(project: ProjectSettings, now = Date.now()): boolean {
  const { frequency, lastPolledAt } = project.ingestion;
  if (frequency === 'manual' || (!project.iosAppId && !project.androidPackageName)) return false;
  // A new app is fetched by the page that opens after it is added, so count from its creation.
  const last = Date.parse(lastPolledAt || project.createdAt) || 0;
  return now - last >= (INTERVAL_MS[frequency] ?? INTERVAL_MS.daily) && now - (lastTry.get(project.id) ?? 0) >= RETRY_AFTER_MS;
}

async function refresh(project: ProjectSettings) {
  lastTry.set(project.id, Date.now());
  try {
    const { pendingCount } = await fetchReviews(project.id);
    console.log(`[Scheduler] ${project.name}: ${pendingCount} new or edited reviews`);
  } catch (err) {
    if (!(err instanceof NoReviewsError)) throw err;
  }
  if (project.aiApiKey || getGeminiKey()) {
    while ((await analyzePendingReviews(project.id, 25, true)).remaining > 0);
    await getBrandVoice(project.id);
  }
}

export function startScheduler() {
  const holder = globalThis as typeof globalThis & { __vocusScheduler?: boolean };
  if (holder.__vocusScheduler) return;
  holder.__vocusScheduler = true;

  let running = false;
  setInterval(async () => {
    if (running) return;
    running = true;
    try {
      for (const project of getProjects().filter((p) => isDue(p))) {
        await refresh(project).catch((err) => console.warn(`[Scheduler] ${project.name}:`, err));
      }
    } catch (err) {
      console.error('[Scheduler]', err);
    } finally {
      running = false;
    }
  }, CHECK_EVERY_MS);
}
