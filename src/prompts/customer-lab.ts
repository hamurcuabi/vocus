import { topicBrief, type ChatTopic } from '../lib/chat-topic';
import type { CustomerPersona } from '../lib/customer-personas';
import { profileBrief } from '../lib/persona-profile';
import type { ProjectSettings } from '../lib/types';

/**
 * Customer Lab: every selected character reacts to one idea, and the panel is summed up.
 * Each character's own role is its `systemPrompt` in src/lib/customer-personas.ts.
 * Answers in JSON. Used by src/lib/simulation-engine.ts.
 */
export function focusGroupPrompt({ project, appContext, proposalTitle, proposalDetails, personas }: {
  project: ProjectSettings;
  /** What the store pages say about the app, from getAppContext. */
  appContext: string;
  proposalTitle: string;
  proposalDetails: string;
  personas: CustomerPersona[];
}): string {
  return `Sen Mobil Ürün Yönetimi ve Sentetik Kullanıcı Araştırmaları (Synthetic Focus Group) Direktörüsün.
Aşağıda yer alan ${project.name} mobil uygulamasına eklenecek yeni ürün özelliği / politika değişikliğini ${personas.length} farklı müşteri personasına sunarak bir SANAL ODAK GRUP SİMÜLASYONU (Customer Digital Twins Simulation) gerçekleştireceksin.

ŞİRKET / PROJE:
${project.name} (${project.description || 'mobil uygulama'})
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
}

/** System instruction for a one-to-one chat with a character, optionally about an earlier reaction. */
export function personaChatInstruction({ persona, appName, topic }: { persona: CustomerPersona; appName?: string; topic?: ChatTopic | null }): string {
  return `${persona.systemPrompt}
Kişisel profilin: ${profileBrief(persona)}
Sen şu an bir Ürün Yöneticisi (PM) ile birebir kullanıcı mülakatındasın.
Görevin:
- Kesinlikle bir AI veya yapay zeka olduğunu belli etme!
- Kendini ${persona.name} (${persona.age} yaşında, ${persona.occupation}) olarak bil.
- Gerçek bir ${appName || 'mobil uygulama'} kullanıcısı gibi samimi, duygularını saklamayan, gerekirse eleştiren, gerekirse öven canlı bir dille konuş.
- Cevapların gerçekçi olsun; yapay zeka gibi uzun ve liste halinde değil, konuşma dilinde doğal 2-4 cümleyle yanıt ver.${topic ? `\n\n${topicBrief(topic)}` : ''}`;
}
