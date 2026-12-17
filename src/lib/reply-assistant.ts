import { askAi } from './ai';
import { getBrandVoice } from './brand-voice';
import { replyPrompt } from '../prompts/reply';
import { AnalyzedReview } from './types';
import { readProjectReviews, readProjectFeedbackLogs } from './storage';
import { computeSemanticScore } from './semantic-search';
import { t } from './i18n';

export interface ReplyRequest {
  review: AnalyzedReview;
  projectId?: string;
  tone: 'brand' | 'professional' | 'empathetic' | 'technical' | 'concise';
}

export interface GeneratedReply {
  replyText: string;
  tone: string;
  characterCount: number;
  adviceForDevsOrOps: string;
  fewShotExamplesCount?: number;
}

/**
 * Finds the most relevant past human-approved or official store replies
 * to serve as few-shot style reference for the AI.
 */
export function findRelevantStoreReplies(
  currentReview: AnalyzedReview,
  projectId: string,
  limit: number = 3
): { userText: string; storeReply: string; rating: number; source: string }[] {
  const examples: { userText: string; storeReply: string; rating: number; source: string; score: number }[] = [];

  // 1. Look in feedback logs for human-edited/approved replies
  try {
    const feedbackLogs = readProjectFeedbackLogs(projectId);
    for (const fb of feedbackLogs) {
      if (
        (fb.feedback_type === 'REPLY_APPROVED' || fb.feedback_type === 'REPLY_EDITED_BY_HUMAN') &&
        fb.corrected_value &&
        fb.user_review_text
      ) {
        const dummyReview: AnalyzedReview = {
          ...currentReview,
          original_text: fb.user_review_text,
          summary: fb.user_review_text
        };
        const score = computeSemanticScore(currentReview.original_text || currentReview.summary || '', dummyReview);
        examples.push({
          userText: fb.user_review_text,
          storeReply: String(fb.corrected_value),
          rating: fb.user_rating || 3,
          source: fb.feedback_type === 'REPLY_EDITED_BY_HUMAN' ? 'Temsilci Düzeltmesi (İnsan Onaylı)' : 'Onaylı Yanıt',
          score: score + 15 // Bonus priority for direct human adjustments
        });
      }
    }
  } catch (err) {
    console.warn('[FewShot Memory] Failed to load feedback logs:', err);
  }

  // 2. Look in ingested store reviews where reply_text exists (real store responses)
  try {
    const allReviews = readProjectReviews(projectId);
    for (const r of allReviews) {
      if (r.review_id === currentReview.review_id) continue;
      if (r.reply_text && r.reply_text.trim().length > 15) {
        const userText = r.original_text || r.summary || '';
        const score = computeSemanticScore(currentReview.original_text || currentReview.summary || '', r);
        examples.push({
          userText,
          storeReply: r.reply_text,
          rating: r.rating,
          source: 'Resmi Mağaza Yanıt Geçmişi',
          score
        });
      }
    }
  } catch (err) {
    console.warn('[FewShot Memory] Failed to load project reviews for replies:', err);
  }

  // Sort by similarity score descending, take top `limit`
  examples.sort((a, b) => b.score - a.score);
  return examples.slice(0, limit).map(({ userText, storeReply, rating, source }) => ({
    userText,
    storeReply,
    rating,
    source
  }));
}

export async function generateStoreReply(
  req: ReplyRequest
): Promise<GeneratedReply> {
  const { review, tone, projectId = review.projectId || '' } = req;
  const originalText = review.original_text || review.summary;
  const userName = review.user_name || 'unknown';
  const voice = await getBrandVoice(projectId);
  // Only an address the brand really uses; never invent one.
  const supportEmail = voice?.supportEmails[0];

  // Retrieve past high-performing store replies for few-shot learning
  const fewShotReferences = findRelevantStoreReplies(review, projectId, 3);

  const prompt = replyPrompt({ review, tone, userName, originalText, supportEmail, voice, fewShotReferences });

  // No canned text when the AI fails: a template would claim things nobody did ("we forwarded it to our engineers").
  const response = await askAi({
    ownLanguage: true,
    label: 'Reply Assistant',
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    config: { responseMimeType: 'application/json' }
  });
  const parsed = JSON.parse(response.text || '{}');
  if (typeof parsed.replyText !== 'string' || !parsed.replyText.trim()) throw new Error(t('AI boş cevap döndürdü.'));
  return {
    replyText: parsed.replyText.trim(),
    tone,
    characterCount: parsed.replyText.trim().length,
    adviceForDevsOrOps: parsed.adviceForDevsOrOps || '',
    fewShotExamplesCount: fewShotReferences.length
  };
}
