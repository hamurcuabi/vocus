import { getGeminiKey } from './app-settings';
import { GoogleGenAI, type Content } from '@google/genai';
import { answerLanguage, t } from './i18n';

/**
 * One way to call Gemini for every AI feature.
 *
 * - Tries the project's key first, then the key from the app settings (or GEMINI_API_KEY).
 * - Tries the configured model first, then fast fallbacks.
 * - A key/model pair that answers 404/403 (e.g. "gemini-2.5-flash is no longer available to new
 *   users") is remembered for the life of the server process and skipped from then on.
 * - Every request has a timeout so a slow model cannot hang a page.
 *
 * gemini-flash-latest is deliberately not a fallback: it routes to a reasoning model that took
 * ~100s for a three-review prompt (Dec 2026).
 */

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
const FALLBACK_MODELS = ['gemini-2.5-flash', 'gemini-flash-lite-latest'];
const DEFAULT_TIMEOUT_MS = 60_000;

export const noKeyMessage = () => t('AI anahtarı eklenmemiş. Sağ üstteki Genel ayarlar’dan Gemini anahtarınızı ekleyin.');
const RETRY_DELAY_MS = 2_000;

// Models the settings page used to default to; they no longer exist.
const RETIRED_MODELS: Record<string, string> = {
  'gemini-1.5-flash': DEFAULT_GEMINI_MODEL,
  'gemini-1.5-pro': DEFAULT_GEMINI_MODEL,
  'gemini-2.0-flash': DEFAULT_GEMINI_MODEL,
};

const unavailablePairs = new Set<string>();

type GenerateParams = Parameters<GoogleGenAI['models']['generateContent']>[0];

export interface GeminiRequest {
  /** Project key; GEMINI_API_KEY is tried after it. */
  apiKey?: string;
  model?: string;
  contents: GenerateParams['contents'];
  config?: GenerateParams['config'];
  timeoutMs?: number;
  /** The prompt itself decides the language of the answer, e.g. a reply to a review. */
  ownLanguage?: boolean;
  /** Shown in server logs, e.g. "Monthly Reports". */
  label: string;
}

export interface GeminiResult {
  text: string;
  model: string;
}

/** Puts the language rule after everything else; earlier in the prompt the Turkish examples outweigh it. */
function withAnswerLanguage(req: GeminiRequest): GeminiRequest['contents'] {
  const language = req.ownLanguage ? '' : answerLanguage();
  if (!language) return req.contents;
  if (typeof req.contents === 'string') return `${req.contents}\n\n${language}`;
  const turns = req.contents as Content[];
  const last = turns[turns.length - 1];
  return [...turns.slice(0, -1), { ...last, parts: [...(last.parts ?? []), { text: language }] }];
}

export function hasGeminiKey(projectKey?: string) {
  return !!(projectKey || getGeminiKey());
}

export async function geminiGenerate(req: GeminiRequest): Promise<GeminiResult> {
  const keys = Array.from(new Set([req.apiKey, getGeminiKey()].filter(Boolean) as string[]));
  if (keys.length === 0) throw new Error(noKeyMessage());

  const preferred = req.model ? RETIRED_MODELS[req.model] || req.model : DEFAULT_GEMINI_MODEL;
  const models = Array.from(new Set([preferred, ...FALLBACK_MODELS]));
  const timeoutMs = req.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  let lastError: unknown = null;

  for (const key of keys) {
    const client = new GoogleGenAI({ apiKey: key });
    for (const model of models) {
      const pair = `${key.slice(0, 12)}|${model}`;
      if (unavailablePairs.has(pair)) continue;
      const startedAt = Date.now();
      try {
        const request = () => client.models.generateContent({
          model,
          contents: withAnswerLanguage(req),
          config: {
            ...req.config,
            abortSignal: AbortSignal.timeout(timeoutMs),
            // Structured extraction does not need thinking; it only adds latency on 2.5 models.
            ...(model.startsWith('gemini-2.5') && !req.config?.thinkingConfig ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
          },
        });
        // 503 means "busy right now": one short wait usually clears it.
        const response = await request().catch(async (err: unknown) => {
          if ((err as { status?: number })?.status !== 503) throw err;
          await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
          return request();
        });
        if (response.text) {
          console.log(`[${req.label}] ${model} answered in ${Date.now() - startedAt}ms`);
          return { text: response.text, model };
        }
      } catch (err) {
        lastError = err;
        const status = (err as { status?: number })?.status;
        if (status === 404 || status === 403) unavailablePairs.add(pair);
        const name = (err as { name?: string })?.name;
        const reason =
          name === 'AbortError' || name === 'TimeoutError'
            ? `timed out after ${timeoutMs / 1000}s`
            : `returned ${status || (err as Error)?.message}`;
        console.warn(`[${req.label}] ${model} ${reason}`);
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error(t('Hiçbir Gemini modeli yanıt vermedi.'));
}

/** Human-readable model name for "Model: …" captions. */
export function modelDisplayName(model?: string) {
  if (!model) return 'Gemini';
  return model
    .replace(/^models\//, '')
    .split('-')
    .map((p) => (p === 'gemini' ? 'Gemini' : /^\d/.test(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(' ');
}
