import { getProjectById, readProjectReviews, saveProjectReviews, updateProject } from './storage';
import { runScraper } from './scraper';
import { analyzeReviewsBatch } from './ai-client';
import { sendWebhookAlert } from './webhook';
import { AnalyzedReview, ProjectSettings } from './types';

export interface PollResult {
  projectId: string;
  projectName: string;
  timestamp: string;
  newReviewsCount: number;
  editedReviewsCount: number;
  totalIngested: number;
  criticalAlertsSent: boolean;
  message: string;
}

/**
 * Executes a lightweight real-time background poll for a given project.
 * Detects brand new incoming reviews or reviews that were updated/edited by users.
 * Automatically analyzes with AI, saves them, and dispatches Webhook alarms (Slack/Teams/Discord).
 */
export async function pollProjectReviews(projectId: string): Promise<PollResult> {
  const project = getProjectById(projectId);
  if (!project) {
    throw new Error('Uygulama bulunamadı.');
  }

  // Fetch smaller lightweight recent batch for quick polling
  const fetchCount = Math.min(25, project.ingestion.defaultFetchCount || 25);
  
  // Calculate lookback window
  const past = new Date();
  past.setDate(past.getDate() - (project.ingestion.defaultDateRangeDays || 7));
  const startDate = past.toISOString().split('T')[0];

  console.log(`[Auto Poller] Checking stores for ${project.name} (${project.iosAppId} / ${project.androidPackageName})...`);

  // 1. Fetch from stores
  const raw = await runScraper({
    iosAppId: project.iosAppId,
    androidPackageName: project.androidPackageName,
    count: fetchCount,
    country: project.country,
    lang: project.language,
    startDate
  });

  if (raw.length === 0) {
    updateProject(projectId, {
      ingestion: {
        ...project.ingestion,
        lastPolledAt: new Date().toISOString(),
        lastDetectedNewCount: 0
      }
    });
    return {
      projectId,
      projectName: project.name,
      timestamp: new Date().toISOString(),
      newReviewsCount: 0,
      editedReviewsCount: 0,
      totalIngested: 0,
      criticalAlertsSent: false,
      message: 'Bu aralıkta yorum bulunamadı.'
    };
  }

  // 2. Read existing reviews to detect strictly NEW or EDITED reviews
  const existing = readProjectReviews(projectId);
  const existingMap = new Map(existing.map(r => [r.review_id, r]));

  const brandNewRaw: typeof raw = [];
  const modifiedRaw: typeof raw = [];

  for (const r of raw) {
    const prev = existingMap.get(r.review_id);
    if (!prev) {
      brandNewRaw.push(r);
    } else {
      const textChanged = prev.original_text && r.text && prev.original_text.trim() !== r.text.trim();
      const ratingChanged = prev.rating !== undefined && r.rating !== undefined && prev.rating !== r.rating;
      if (textChanged || ratingChanged) {
        modifiedRaw.push(r);
      }
    }
  }

  const itemsNeedingAnalysis = [...brandNewRaw, ...modifiedRaw];

  if (itemsNeedingAnalysis.length === 0) {
    console.log(`[Auto Poller] No new or edited reviews detected for ${project.name}.`);
    updateProject(projectId, {
      ingestion: {
        ...project.ingestion,
        lastPolledAt: new Date().toISOString(),
        lastDetectedNewCount: 0
      }
    });
    return {
      projectId,
      projectName: project.name,
      timestamp: new Date().toISOString(),
      newReviewsCount: 0,
      editedReviewsCount: 0,
      totalIngested: existing.length,
      criticalAlertsSent: false,
      message: 'Yeni yorum yok, liste güncel.'
    };
  }

  console.log(`[Auto Poller] ⚡ Detected ${brandNewRaw.length} new reviews and ${modifiedRaw.length} edited reviews for ${project.name}! Running AI...`);

  // 3. AI Analysis for newly discovered items
  const newlyAnalyzed = await analyzeReviewsBatch(itemsNeedingAnalysis, {
    provider: project.aiProvider,
    model: project.aiModel,
    apiKey: project.aiApiKey
  });

  const newlyAnalyzedMap = new Map(newlyAnalyzed.map(a => [a.review_id, a]));

  // 4. Merge into state
  const updatedList: AnalyzedReview[] = [...existing];
  const newDispatchedAlerts: AnalyzedReview[] = [];

  // Update existing that were modified
  for (const mod of modifiedRaw) {
    const idx = updatedList.findIndex(e => e.review_id === mod.review_id);
    if (idx !== -1) {
      const prev = updatedList[idx];
      const newly = newlyAnalyzedMap.get(mod.review_id);
      if (newly) {
        const history = [...(prev.edit_history || [])];
        history.unshift({
          previous_text: prev.original_text || prev.summary,
          previous_rating: prev.rating,
          edited_at: new Date().toISOString(),
          rating_delta: mod.rating - prev.rating
        });

        updatedList[idx] = {
          ...newly,
          projectId,
          status: prev.status || 'OPEN',
          is_edited: true,
          edit_history: history
        };
        newDispatchedAlerts.push(updatedList[idx]);
      }
    }
  }

  // Prepend brand new reviews
  for (const b of brandNewRaw) {
    const newly = newlyAnalyzedMap.get(b.review_id);
    if (newly) {
      const entry: AnalyzedReview = {
        ...newly,
        projectId,
        status: 'OPEN'
      };
      updatedList.unshift(entry);
      newDispatchedAlerts.push(entry);
    }
  }

  // 5. Real-time Webhook Alarm (Slack, Teams, Discord)
  let webhookTriggered = false;
  if (project.webhook?.enabled && project.webhook.url && newDispatchedAlerts.length > 0) {
    try {
      const alertRes = await sendWebhookAlert(newDispatchedAlerts, project);
      webhookTriggered = alertRes.success && alertRes.sentCount > 0;
    } catch (whErr) {
      console.error('[Auto Poller] Webhook alert error:', whErr);
    }
  }

  // Save to disk
  saveProjectReviews(projectId, updatedList);

  // Update schedule telemetry
  updateProject(projectId, {
    ingestion: {
      ...project.ingestion,
      lastPolledAt: new Date().toISOString(),
      lastDetectedNewCount: brandNewRaw.length + modifiedRaw.length
    }
  });

  return {
    projectId,
    projectName: project.name,
    timestamp: new Date().toISOString(),
    newReviewsCount: brandNewRaw.length,
    editedReviewsCount: modifiedRaw.length,
    totalIngested: updatedList.length,
    criticalAlertsSent: webhookTriggered,
    message: `${brandNewRaw.length} yeni, ${modifiedRaw.length} değişmiş yorum eklendi.`
  };
}
