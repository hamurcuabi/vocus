import { getLang } from './i18n';
import { geminiGenerate } from './gemini';
import { getBrandVoice, voiceDirectives } from './brand-voice';
import { AnalyzedReview, AIProvider } from './types';
import { readProjectReviews, readProjectFeedbackLogs } from './storage';
import { computeSemanticScore } from './semantic-search';
import { t } from './i18n';

export interface ReplyRequest {
  review: AnalyzedReview;
  projectId?: string;
  tone: 'brand' | 'professional' | 'empathetic' | 'technical' | 'concise';
  language?: string;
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
  req: ReplyRequest,
  config?: { provider?: AIProvider; apiKey?: string; model?: string }
): Promise<GeneratedReply> {
  const { review, tone, projectId = review.projectId || '' } = req;
  const originalText = review.original_text || review.summary;
  const userName = review.user_name || 'unknown';
  const voice = await getBrandVoice(projectId);
  // Only an address the brand really uses; never invent one.
  const supportEmail = voice?.supportEmails[0];

  // Retrieve past high-performing store replies for few-shot learning
  const fewShotReferences = findRelevantStoreReplies(review, projectId, 3);
  const fewShotText = fewShotReferences.length > 0
    ? `\n\nREFERANS MAĞAZA VE TEMSİLCİ YANITLARI (FEW-SHOT LEARNING - BU TARZI VE ÜSLUBU ÖRNEK AL):\n` +
      fewShotReferences.map((ref, idx) => 
        `Örnek ${idx + 1} (${ref.source}, Kullanıcı Puanı: ${ref.rating}★):\n- Kullanıcı: "${ref.userText}"\n- Kurumsal Yanıtımız: "${ref.storeReply}"`
      ).join('\n\n')
    : '';

  const prompt = `You are an elite Customer Experience & Brand Communications specialist for a leading mobile app.
A user wrote a store review on ${review.platform} (App Version: ${review.app_version || 'N/A'}, Rating: ${review.rating}/5 stars).

User Name / Greeting: ${userName}
User Review: "${originalText}"
Primary Category: ${review.primary_category}
Suspected Issue: ${review.dev_insight?.suspected_component || 'N/A'} - ${review.dev_insight?.recommended_action || 'N/A'}

Desired Tone: ${tone === 'brand' ? 'exactly the brand voice below' : `${tone}, while keeping the brand voice below`}
Language of the reply: the same language the user review is written in
Support Contact: ${supportEmail ?? 'unknown: do NOT write any e-mail address, phone number or link'}
${voice ? voiceDirectives(voice) : 'Brand voice: not known yet. Write politely and simply.'}
${fewShotText}

TASK:
Write an official, high-quality response that can be posted directly to App Store Connect or Google Play Console.
Rules:
1. Address the user politely using the appropriate greeting.
2. Acknowledge their exact feedback or bug directly (do not sound like a generic bot or template!).
3. If they experienced a crash/bug, apologize sincerely, inform them that the issue is being investigated by mobile engineers, and guide them clearly.
4. If they praised the app, warmly thank them and invite them to explore future releases.
5. Follow the brand voice above and write flawless, natural sentences with no spelling mistakes. Never promise refunds, dates or outcomes the brand has not already stated.
6. Keep it concise, helpful, and at most 350 characters including spaces (Google Play rejects longer replies).
7. Provide a brief 1-sentence internal advice for the mobile dev team or support agent, in ${getLang() === 'en' ? 'English' : 'Turkish'}.

Respond ONLY with valid JSON:
{
  "replyText": "The draft response text ready to copy-paste or publish to store",
  "tone": "${tone}",
  "characterCount": 120,
  "adviceForDevsOrOps": "Short internal guidance note"
}`;

  // No canned text when the AI fails: a template would claim things nobody did ("we forwarded it to our engineers").
  const response = await geminiGenerate({
    ownLanguage: true,
    apiKey: config?.apiKey,
    label: 'Reply Assistant',
    model: config?.model,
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
