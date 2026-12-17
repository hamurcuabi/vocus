import { askAi, isAiReady } from './ai';
import { RawReview, AnalyzedReview } from './types';
import { GENERAL_AREA, findReviewTopic, hasKeyword } from './review-topics';
import { t } from './i18n';
import { reviewAnalysisPrompt } from '../prompts/review-analysis';


export interface AIInferenceConfig {
  projectId?: string;
  businessContext?: string;
}

const CRASH = ['çöküyor', 'çöktü', 'kapanıyor', 'crash', 'keeps closing', 'closes itself', 'won’t open', "won't open"];
const REQUEST = ['gelsin', 'istiyoruz', 'eklenebilir', 'eklense', 'eklenmeli', 'keşke', 'please add', 'should add', 'would be nice', 'would be great', 'i wish'];
const TROUBLE = ['hata', 'sorun', 'arıza', 'açılmıyor', 'çalışmıyor', 'error', 'problem', 'bug', 'broken', 'not working', "doesn't work"];

/**
 * Keyword labels for when the AI is unavailable. Only sorts the review; it never claims to know
 * what the user meant, so the product and technical notes stay empty.
 */
export function analyzeReviewOffline(review: RawReview): AnalyzedReview {
  const rawText = (review.text || '').trim();
  const text = rawText.toLowerCase();
  const rating = review.rating || 3;
  const topic = findReviewTopic(text);
  const mentions = (words: string[]) => words.some((word) => hasKeyword(text, word));

  let category: AnalyzedReview['primary_category'];
  let urgency: AnalyzedReview['urgency_score'];
  let issueType: AnalyzedReview['dev_insight']['issue_type'] = 'None';
  if (mentions(CRASH)) {
    category = 'BUG_CRASH';
    urgency = 5;
    issueType = 'Crash';
  } else if (mentions(REQUEST)) {
    category = 'FEATURE_REQUEST';
    urgency = 2;
  } else if (rating >= 4 && !mentions(TROUBLE)) {
    category = 'PRAISE';
    urgency = 1;
  } else if (topic) {
    category = topic.category;
    urgency = topic.urgency;
    issueType = topic.issueType;
  } else {
    category = 'UX_UI_ISSUE';
    urgency = rating <= 2 ? 3 : 2;
  }

  return {
    review_id: review.review_id,
    platform: review.platform,
    app_version: review.app_version || 'unknown',
    rating: review.rating,
    primary_category: category,
    secondary_tags: [],
    sentiment: rating >= 4 ? 'POSITIVE' : rating === 3 ? 'NEUTRAL' : 'NEGATIVE',
    urgency_score: urgency,
    summary: rawText.length > 140 ? `${rawText.slice(0, 140).trimEnd()}…` : rawText,
    pm_insight: { key_takeaway: '', feature_opportunity: null },
    dev_insight: {
      issue_type: issueType,
      suspected_component: t(topic?.area ?? GENERAL_AREA),
      reproduction_hint: '',
      recommended_action: '',
    },
    user_name: review.user_name,
    original_text: review.text,
    date: review.date,
    engine_type: 'HEURISTIC',
  };
}

/**
 * Analyzes a batch. A busy AI throws, so the reviews stay waiting; a review missing from the answer
 * is left out of the result and waits too. Keyword labels are only for installations with no AI.
 * Analyses reviews with AI using the review text, the project's own business context and
 * past human corrections. Never uses the customer's source code or internal documents.
 * Strictly forbids echoing raw user text into PM Takeaway or Dev Insight.
 */
export async function analyzeReviewsBatch(
  reviews: RawReview[],
  config?: AIInferenceConfig
): Promise<AnalyzedReview[]> {
  if (!reviews || reviews.length === 0) return [];
  const projectId = config?.projectId || '';
  const customContext = config?.businessContext || '';

  if (!isAiReady()) return reviews.map(analyzeReviewOffline);

  // Load human Feedback / Triage Learning History
  const { readProjectFeedbackLogs } = await import('./storage');
  const feedbackLogs = readProjectFeedbackLogs(projectId);
  const triageCorrections = feedbackLogs
    .filter(f => ['CATEGORY_CORRECTION', 'URGENCY_CORRECTION', 'DEV_COMPONENT_CORRECTION'].includes(f.feedback_type))
    .slice(0, 8); // Top 8 most recent human corrections


  const prompt = reviewAnalysisPrompt({ customContext, corrections: triageCorrections, reviews });

  const { text: responseText } = await askAi({
    contents: prompt,
    config: { responseMimeType: 'application/json' },
    label: 'AI Batch Analyzer',
  });

  const parsedResults: any[] = JSON.parse(responseText);

  if (Array.isArray(parsedResults)) {
    const resultMap = new Map(parsedResults.map(p => [p.review_id, p]));

    // A review the AI left out is not returned, so it keeps waiting for the next batch.
    return reviews.filter((raw) => resultMap.has(raw.review_id)).map((raw): AnalyzedReview => {
      const llm = resultMap.get(raw.review_id);
      return {
        review_id: raw.review_id,
        platform: raw.platform,
        app_version: raw.app_version || 'unknown',
        rating: raw.rating,
        primary_category: llm.primary_category || (raw.rating >= 4 ? 'PRAISE' : 'UX_UI_ISSUE'),
        secondary_tags: Array.isArray(llm.secondary_tags) ? llm.secondary_tags : [],
        sentiment: llm.sentiment || (raw.rating >= 4 ? 'POSITIVE' : 'NEGATIVE'),
        urgency_score: llm.urgency_score || (raw.rating <= 2 ? 4 : 1),
        summary: llm.summary || raw.text,
        pm_insight: {
          key_takeaway: llm.pm_insight?.key_takeaway || '',
          feature_opportunity: llm.pm_insight?.feature_opportunity || null
        },
        dev_insight: {
          issue_type: llm.dev_insight?.issue_type || (raw.rating <= 2 ? 'Functional Bug' : 'None'),
          suspected_component: llm.dev_insight?.suspected_component || t(findReviewTopic(raw.text)?.area || GENERAL_AREA),
          reproduction_hint: llm.dev_insight?.reproduction_hint || '',
          recommended_action: llm.dev_insight?.recommended_action || ''
        },
        user_name: raw.user_name,
        original_text: raw.text,
        date: raw.date,
        engine_type: 'AI'
      };
    });
  }
  throw new Error('The AI answer was not a list of reviews.');
}
