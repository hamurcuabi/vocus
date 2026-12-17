import { askAi, isAiReady, noAiMessage } from './ai';
import { CustomerPersona, localizePersona, readProjectPersonas } from './customer-personas';
import { type ChatTopic } from './chat-topic';
import { focusGroupPrompt, personaChatInstruction } from '../prompts/customer-lab';
import { getProjectById } from './storage';
import { getAppContext } from './store-listing';
import { t } from './i18n';

export interface PersonaSimulationResult {
  personaId: string;
  personaName: string;
  personaAvatar: string;
  segmentTitle: string;
  sentimentScore: number; // 1 to 5
  verdict: 'VERY_POSITIVE' | 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE' | 'HIGH_CHURN_RISK';
  reactionQuote: string;
  pros: string[];
  cons: string[];
  churnProbabilityPct: number;
  conditionalDemand: string;
}

export interface FocusGroupSimulationReport {
  id: string;
  projectId: string;
  proposalTitle: string;
  proposalDetails: string;
  overallScore: number; // 1.0 - 5.0
  projectedRatingDelta: number; // e.g. -0.4 or +0.6
  acceptanceRatePct: number; // 0 - 100%
  churnRiskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  highestRiskSegment: string;
  executiveSummary: string;
  personaResults: PersonaSimulationResult[];
  unintendedConsequences: string[];
  pmActionableAdvice: string[];
  simulatedAt: string;
  isAiGenerated: boolean;
}

const BUSY_WAIT_MS = 8_000;

export async function runFocusGroupSimulation(
  projectId: string,
  proposalTitle: string,
  proposalDetails: string,
  selectedPersonaIds?: string[]
): Promise<FocusGroupSimulationReport> {
  const project = getProjectById(projectId) || {
    id: projectId,
    name: projectId.toUpperCase(),
    description: '',
    iosAppId: '',
    androidPackageName: '',
    country: 'tr',
    language: 'tr',
    ingestion: { frequency: 'daily', defaultDateRangeDays: 30, defaultFetchCount: 50 },
    createdAt: '',
    updatedAt: ''
  };

  const allPersonas = readProjectPersonas(projectId).map(localizePersona);
  const personas = selectedPersonaIds && selectedPersonaIds.length > 0
    ? allPersonas.filter(p => selectedPersonaIds.includes(p.id))
    : allPersonas;
  if (!isAiReady()) throw new Error(noAiMessage());

  try {

    const appContext = await getAppContext(projectId);
    const prompt = focusGroupPrompt({ project, appContext, proposalTitle, proposalDetails, personas });

    const ask = () => askAi({
      label: 'Simulation',
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      config: { responseMimeType: 'application/json' }
    });
    // Busy spells usually pass in seconds, and the user is watching the personas think meanwhile.
    const response = await ask().catch(async (err: unknown) => {
      if ((err as { status?: number })?.status !== 503) throw err;
      await new Promise((resolve) => setTimeout(resolve, BUSY_WAIT_MS));
      return ask();
    });

    const parsed = JSON.parse(response.text || '{}');
    if (parsed.personaResults && Array.isArray(parsed.personaResults)) {
      const enrichedPersonaResults: PersonaSimulationResult[] = personas.map(p => {
        const match = parsed.personaResults.find((r: any) => r.personaId === p.id) || {};
        return {
          personaId: p.id,
          personaName: p.name,
          personaAvatar: p.avatar,
          segmentTitle: p.segmentTitle,
          sentimentScore: Number(match.sentimentScore) || (match.verdict === 'HIGH_CHURN_RISK' ? 1 : 3),
          verdict: match.verdict || (match.sentimentScore <= 1 ? 'HIGH_CHURN_RISK' : match.sentimentScore >= 4 ? 'POSITIVE' : 'NEUTRAL'),
          reactionQuote: match.reactionQuote || '',
          pros: Array.isArray(match.pros) ? match.pros : [],
          cons: Array.isArray(match.cons) ? match.cons : [],
          churnProbabilityPct: Number(match.churnProbabilityPct) || 25,
          conditionalDemand: match.conditionalDemand || ''
        };
      });

      const avgScore = Number((enrichedPersonaResults.reduce((s, r) => s + r.sentimentScore, 0) / enrichedPersonaResults.length).toFixed(1));
      const avgAcceptance = Math.round((enrichedPersonaResults.filter(r => r.sentimentScore >= 3).length / enrichedPersonaResults.length) * 100);

      return {
        id: `sim_${Date.now()}`,
        projectId,
        proposalTitle,
        proposalDetails,
        overallScore: Number(parsed.overallScore) || avgScore,
        projectedRatingDelta: Number(parsed.projectedRatingDelta) || Number((avgScore - 3.5).toFixed(1)),
        acceptanceRatePct: Number(parsed.acceptanceRatePct) || avgAcceptance,
        churnRiskLevel: parsed.churnRiskLevel || (avgScore < 2.5 ? 'CRITICAL' : avgScore < 3.2 ? 'HIGH' : 'LOW'),
        highestRiskSegment: parsed.highestRiskSegment || enrichedPersonaResults.sort((a, b) => b.churnProbabilityPct - a.churnProbabilityPct)[0]?.segmentTitle || '',
        executiveSummary: parsed.executiveSummary || '',
        personaResults: enrichedPersonaResults,
        unintendedConsequences: parsed.unintendedConsequences || [],
        pmActionableAdvice: parsed.pmActionableAdvice || [],
        simulatedAt: new Date().toISOString(),
        isAiGenerated: true
      };
    }
  } catch (err: any) {
    console.warn('[Focus Group Simulation] AI call failed:', err.message);
  }

  // No rule-based stand-in: it would put made-up reactions in the personas' mouths.
  throw new Error(t('AI şu an çok yoğun, kimseye sorulamadı. Bir iki dakika sonra yeniden deneyin.'));
}

/**
 * 1-on-1 Interactive Chat with a specific Synthetic Customer Persona.
 */
export async function chatWithCustomerPersona(
  projectId: string,
  persona: CustomerPersona,
  chatHistory: { role: 'user' | 'assistant'; text: string }[],
  userMessage: string,
  topic?: ChatTopic | null
): Promise<string> {
  const project = getProjectById(projectId);

  // No canned answer on failure: it would be saved and read as something the persona said.

  const systemInstruction = personaChatInstruction({ persona, appName: project?.name, topic });

  const contents = [
    ...chatHistory.map(m => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.text }]
    })),
    {
      role: 'user',
      parts: [{ text: userMessage }]
    }
  ];

  const response = await askAi({
    label: 'Simulation',
    contents,
    config: {
      systemInstruction
    }
  });

  return response.text.trim();
}
