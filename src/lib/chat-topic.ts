import type { FocusGroupSimulationReport } from './simulation-engine';

/** The tested idea a persona is asked about, with the reaction they already gave to it. */
export interface ChatTopic {
  title: string;
  details: string;
  reaction: string;
  /** 1 to 5 */
  score: number;
  likes: string[];
  concerns: string[];
  condition: string;
}

export function topicFromReport(report: FocusGroupSimulationReport | null, personaId: string): ChatTopic | null {
  const result = report?.personaResults.find((r) => r.personaId === personaId);
  if (!report || !result) return null;
  return {
    title: report.proposalTitle,
    details: report.proposalDetails,
    reaction: result.reactionQuote,
    score: result.sentimentScore,
    likes: result.pros,
    concerns: result.cons,
    condition: result.conditionalDemand,
  };
}

/** Topic as sent by the browser: only known fields, limited length. */
export function parseTopic(value: unknown): ChatTopic | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  const text = (x: unknown, max = 1000) => (typeof x === 'string' ? x.trim().slice(0, max) : '');
  const list = (x: unknown) => (Array.isArray(x) ? x.map((i) => text(i, 300)).filter(Boolean).slice(0, 5) : []);
  const title = text(v.title, 200);
  if (!title) return null;
  return {
    title,
    details: text(v.details, 2000),
    reaction: text(v.reaction),
    score: Math.min(5, Math.max(1, Number(v.score) || 3)),
    likes: list(v.likes),
    concerns: list(v.concerns),
    condition: text(v.condition),
  };
}

export function topicBrief(topic: ChatTopic): string {
  return [
    'KONUŞTUĞUNUZ FİKİR (uygulamaya eklenmesi düşünülüyor, henüz yok):',
    `- Başlık: ${topic.title}`,
    `- Ayrıntı: ${topic.details}`,
    'BU FİKRE AZ ÖNCE VERDİĞİN TEPKİ (bununla tutarlı kal):',
    `- Söylediğin: "${topic.reaction}"`,
    `- Puanın: ${topic.score}/5`,
    topic.likes.length > 0 && `- Beğendiğin: ${topic.likes.join('; ')}`,
    topic.concerns.length > 0 && `- Çekincen: ${topic.concerns.join('; ')}`,
    topic.condition && `- Şartın: ${topic.condition}`,
    'Sorular aksi belirtilmedikçe bu fikir hakkındadır. Fikirde yazmayan bir ayrıntı sorulursa uydurma; nasıl olmasını istediğini söyle. Karşındaki fikri değiştirir veya bir çekinceni giderirse düşünceni buna göre, karakterine uygun biçimde güncelleyebilirsin.',
  ]
    .filter(Boolean)
    .join('\n');
}
