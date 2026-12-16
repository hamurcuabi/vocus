import type { Content, GenerateContentConfig } from '@google/genai';
import { askGemini } from './ai-gemini';
import { askOpenAiCompatible } from './ai-openai';
import { getAiSettings } from './app-settings';
import { answerLanguage, t } from './i18n';

/**
 * One way to call the AI for every feature, whichever provider is chosen in General settings.
 * Requests are written in Gemini's format; ai-openai.ts translates them for everyone else.
 */
export interface AiRequest {
  contents: string | Content[];
  config?: Pick<GenerateContentConfig, 'responseMimeType' | 'responseSchema' | 'systemInstruction' | 'temperature' | 'maxOutputTokens'>;
  timeoutMs?: number;
  /** The prompt itself decides the language of the answer, e.g. a reply to a review. */
  ownLanguage?: boolean;
  /** Shown in server logs, e.g. "Monthly Reports". */
  label: string;
}

export interface AiResult {
  text: string;
  model: string;
}

const BUSY = new Set([429, 503, 529]);

export const isAiReady = () => !!getAiSettings();

export const noAiMessage = () => t('AI henüz bağlanmadı. Sağ üstteki Genel ayarlar’dan bir AI sağlayıcısı bağlayın.');

/** Puts the language rule after everything else; earlier in the prompt the Turkish examples outweigh it. */
function withAnswerLanguage({ contents, ownLanguage }: AiRequest): AiRequest['contents'] {
  const language = ownLanguage ? '' : answerLanguage();
  if (!language) return contents;
  if (typeof contents === 'string') return `${contents}\n\n${language}`;
  const last = contents[contents.length - 1];
  return [...contents.slice(0, -1), { ...last, parts: [...(last.parts ?? []), { text: language }] }];
}

export async function askAi(req: AiRequest): Promise<AiResult> {
  const settings = getAiSettings();
  if (!settings) throw new Error(noAiMessage());
  const request = { ...req, contents: withAnswerLanguage(req) };
  try {
    return await (settings.provider === 'gemini' ? askGemini(request, settings) : askOpenAiCompatible(request, settings));
  } catch (err) {
    const { status } = err as { status?: number };
    if (!status || !BUSY.has(status)) throw err;
    throw Object.assign(new Error(t('AI şu an çok yoğun. Bir iki dakika sonra yeniden deneyin.')), { status });
  }
}
