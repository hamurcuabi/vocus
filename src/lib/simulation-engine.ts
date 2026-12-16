import { getGeminiKey } from './app-settings';
import { geminiGenerate, NO_KEY_MESSAGE } from './gemini';
import { CustomerPersona, readProjectPersonas } from './customer-personas';
import { topicBrief, type ChatTopic } from './chat-topic';
import { profileBrief } from './persona-profile';
import { getProjectById } from './storage';
import { getAppContext } from './store-listing';
import { ProjectSettings } from './types';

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
    aiProvider: 'gemini',
    ingestion: { frequency: 'daily', defaultDateRangeDays: 30, defaultFetchCount: 50 },
    createdAt: '',
    updatedAt: ''
  };

  const allPersonas = readProjectPersonas(projectId);
  const personas = selectedPersonaIds && selectedPersonaIds.length > 0
    ? allPersonas.filter(p => selectedPersonaIds.includes(p.id))
    : allPersonas;

  const apiKey = project.aiApiKey || getGeminiKey();
  if (!apiKey) throw new Error(NO_KEY_MESSAGE);

  if (apiKey) {
    try {
      const model = project.aiModel || 'gemini-2.5-flash';

      const appContext = await getAppContext(projectId);
      const prompt = `Sen Mobil Ürün Yönetimi ve Sentetik Kullanıcı Araştırmaları (Synthetic Focus Group) Direktörüsün.
Aşağıda yer alan ${project.name} mobil uygulamasına eklenecek yeni ürün özelliği / politika değişikliğini ${personas.length} farklı müşteri personasına sunarak bir SANAL ODAK GRUP SİMÜLASYONU (Customer Digital Twins Simulation) gerçekleştireceksin.

ŞİRKET / PROJE:
${project.name} (${project.description || 'Fintech & Dijital Bankacılık'})
${appContext}

ÖNERİLEN YENİ ÖZELLİK / DEĞİŞİKLİK:
Başlık: "${proposalTitle}"
Detaylar: "${proposalDetails}"

TEST EDİLECEK ${personas.length} MÜŞTERİ PERSONASI:
${personas.map(p => `
- ID: ${p.id}
  İsim: ${p.name} (${p.age} yaş, ${p.occupation}, ${p.segmentTitle})
  Kişisel profil: ${profileBrief(p)}
  Karakter & Alışkanlıklar: ${p.description}
  Hassasiyetler: Ücretler=${p.sensitivities.feesAndPricing}, Arayüz Sürtünmesi=${p.sensitivities.uiFriction}, Destek=${p.sensitivities.supportAccessibility}
  Sistem Rolü: ${p.systemPrompt}
`).join('\n')}

GÖREV:
1. Her personanın karakterine, yaşantısına ve hassasiyetlerine harfiyen bürünerek bu özelliğe vereceği anlık, filtreli olmayan gerçek tüketici tepkisini simüle et.
2. Ortak panel metriklerini (Kabul oranı, Churn riski, Beklenmeyen yan etkiler / Blind spots, PM için 3 kritik tavsiye) hesapla.

Aşağıdaki JSON şemasına harfiyen uyarak yanıt ver:
{
  "executiveSummary": "2-3 cümlelik üst düzey simülasyon sonucu ve genel kullanıcı hissiyatı",
  "overallScore": 3.2,
  "projectedRatingDelta": -0.3,
  "acceptanceRatePct": 65,
  "churnRiskLevel": "LOW" | "MEDIUM" | "HIGH" | "CRITICAL",
  "highestRiskSegment": "En çok tepki gösteren ve terk etme riski olan personanın adı ve segmenti",
  "unintendedConsequences": [
    "Tasarımcıların veya PM'in düşünmediği 1. kör nokta / yan etki",
    "2. olası risk veya suistimal senaryosu"
  ],
  "pmActionableAdvice": [
    "Özelliği iptal etmeden kullanıcı tepkisini %50 düşürecek 1. taktiksel düzeltme",
    "2. iletişim veya kademeli açılış (rollout) önerisi",
    "3. alternatif çözüm önerisi"
  ],
  "personaResults": [
    {
      "personaId": "persona_id",
      "sentimentScore": 1 to 5 (sayı),
      "verdict": "VERY_POSITIVE" | "POSITIVE" | "NEUTRAL" | "NEGATIVE" | "HIGH_CHURN_RISK",
      "reactionQuote": "Personanın ağzından doğrudan Türkçe, canlı, samimi ve otantik alıntı",
      "pros": ["Beğendiği 1-2 nokta"],
      "cons": ["Kızdığı veya endişelendiği 1-2 nokta"],
      "churnProbabilityPct": 10 to 90 (sayı),
      "conditionalDemand": "Neyi düzeltirseniz veya ne eklerseniz bu özelliği kabullenirim?"
    }
  ]
}`;

      const ask = () => geminiGenerate({
        apiKey,
        label: 'Simulation',
        model,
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
            reactionQuote: match.reactionQuote || `Bu değişiklik benim kullanım alışkanlıklarımı zorlaştırabilir.`,
            pros: Array.isArray(match.pros) ? match.pros : ['Hizmet kapsamının genişlemesi'],
            cons: Array.isArray(match.cons) ? match.cons : ['Mevcut akışın değişmesi'],
            churnProbabilityPct: Number(match.churnProbabilityPct) || 25,
            conditionalDemand: match.conditionalDemand || 'Mevcut hakların korunması şartıyla kabul edilebilir.'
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
          highestRiskSegment: parsed.highestRiskSegment || enrichedPersonaResults.sort((a, b) => b.churnProbabilityPct - a.churnProbabilityPct)[0]?.segmentTitle || 'Ticari ve Reaktif Kullanıcılar',
          executiveSummary: parsed.executiveSummary || 'Simülasyon tamamlandı.',
          personaResults: enrichedPersonaResults,
          unintendedConsequences: parsed.unintendedConsequences || ['Kullanıcılar alternatif fintech uygulamalarını araştırmaya başlayabilir.'],
          pmActionableAdvice: parsed.pmActionableAdvice || ['Özelliği kademeli olarak açın ve kullanıcılara ön bilgilendirme yapın.'],
          simulatedAt: new Date().toISOString(),
          isAiGenerated: true
        };
      }
    } catch (err: any) {
      console.warn('[Focus Group Simulation] Gemini call failed:', err.message);
    }
  }

  // No rule-based stand-in: it would put made-up reactions in the personas' mouths.
  throw new Error('AI şu an çok yoğun, kimseye sorulamadı. Bir iki dakika sonra yeniden deneyin.');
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
  const apiKey = project?.aiApiKey || getGeminiKey();

  // No canned answer on failure: it would be saved and read as something the persona said.
  const model = project?.aiModel || 'gemini-2.5-flash';

  const systemInstruction = `${persona.systemPrompt}
Kişisel profilin: ${profileBrief(persona)}
Sen şu an bir Ürün Yöneticisi (PM) ile birebir kullanıcı mülakatındasın.
Görevin:
- Kesinlikle bir AI veya yapay zeka olduğunu belli etme!
- Kendini ${persona.name} (${persona.age} yaşında, ${persona.occupation}) olarak bil.
- Gerçek bir ${project?.name || 'mobil uygulama'} kullanıcısı gibi samimi, duygularını saklamayan, gerekirse eleştiren, gerekirse öven canlı bir dille konuş.
- Cevapların gerçekçi olsun; yapay zeka gibi uzun ve liste halinde değil, konuşma dilinde doğal 2-4 cümleyle yanıt ver.${topic ? `\n\n${topicBrief(topic)}` : ''}`;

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

  const response = await geminiGenerate({
    apiKey,
    label: 'Simulation',
    model,
    contents,
    config: {
      systemInstruction
    }
  });

  return response.text.trim();
}
