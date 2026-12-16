import { GoogleGenAI } from '@google/genai';
import type { AiRequest, AiResult } from './ai';
import type { AiSettings } from './ai-providers';

/**
 * - Tries the chosen model first, then fast fallbacks.
 * - A key/model pair that answers 404/403 (e.g. "gemini-2.5-flash is no longer available to new
 *   users") is remembered for the life of the server process and skipped from then on.
 * - Every request has a timeout so a slow model cannot hang a page.
 *
 * gemini-flash-latest is deliberately not a fallback: it routes to a reasoning model that took
 * ~100s for a three-review prompt (Dec 2026).
 */
const MODELS = ['gemini-2.5-flash', 'gemini-flash-lite-latest'];
const DEFAULT_TIMEOUT_MS = 60_000;
const RETRY_DELAY_MS = 2_000;

const unavailablePairs = new Set<string>();

export async function askGemini(req: AiRequest, settings: AiSettings): Promise<AiResult> {
  const key = settings.apiKey ?? '';
  const client = new GoogleGenAI({ apiKey: key });
  const timeoutMs = req.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  let lastError: unknown = null;

  for (const model of new Set([settings.model, ...MODELS].filter((m) => !!m) as string[])) {
    const pair = `${key}|${model}`;
    if (unavailablePairs.has(pair)) continue;
    const startedAt = Date.now();
    try {
      const request = () =>
        client.models.generateContent({
          model,
          contents: req.contents,
          config: {
            ...req.config,
            abortSignal: AbortSignal.timeout(timeoutMs),
            // Structured extraction does not need thinking; it only adds latency on 2.5 models.
            ...(model.startsWith('gemini-2.5') ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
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
      const { status, name, message } = err as { status?: number; name?: string; message?: string };
      if (status === 404 || status === 403) unavailablePairs.add(pair);
      const timedOut = name === 'AbortError' || name === 'TimeoutError';
      console.warn(`[${req.label}] ${model} ${timedOut ? `timed out after ${timeoutMs / 1000}s` : `returned ${status || message}`}`);
    }
  }
  throw lastError instanceof Error ? lastError : new Error('No Gemini model answered.');
}
