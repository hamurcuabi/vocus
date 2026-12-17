import { askAi } from './ai';
import { AnalyzedReview } from './types';
import { PM_PERSONAS, PMPersonaId, PMPersonaDef, DeepDiveResponse } from './pm-personas';
import { t } from './i18n';
import { expertReviewPrompt } from '../prompts/expert-review';

export { PM_PERSONAS };
export type { PMPersonaId, PMPersonaDef, DeepDiveResponse };

export async function executePMDeepDive(
  review: AnalyzedReview,
  personaId: PMPersonaId,
  config?: { businessContext?: string }
): Promise<DeepDiveResponse> {
  const persona = PM_PERSONAS[personaId] || PM_PERSONAS.lead_pm;
  const originalText = review.original_text || review.summary;
  const opp = review.pm_insight?.feature_opportunity || review.summary || t('Özellik iyileştirmesi');

  const prompt = expertReviewPrompt({ persona, review, originalText, opp, businessContext: config?.businessContext });

  const response = await askAi({
    label: 'PM Skills',
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    config: { responseMimeType: 'application/json' }
  });
  const parsed = JSON.parse(response.text);
  if (!parsed.analysisMarkdown) throw new Error(t('AI şu an yoğun, değerlendirme hazırlanamadı. Biraz sonra yeniden deneyin.'));

  return {
    personaId: persona.id,
    personaName: persona.name,
    personaTitle: t(persona.title),
    personaAvatar: persona.avatar,
    featureTitle: parsed.featureTitle || opp,
    analysisMarkdown: parsed.analysisMarkdown,
    keyActionItems: Array.isArray(parsed.keyActionItems) ? parsed.keyActionItems : [],
    priorityRating: parsed.priorityRating || (review.urgency_score >= 4 ? 'HIGH_P1' : 'MEDIUM_P2')
  };
}
