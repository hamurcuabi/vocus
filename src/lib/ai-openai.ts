import type { AiRequest, AiResult } from './ai';
import { baseUrlOf, type AiSettings } from './ai-providers';

/** Local models can be slow, so this waits longer than the Gemini client. */
const DEFAULT_TIMEOUT_MS = 180_000;
const RETRY_DELAY_MS = 3_000;
const BUSY = new Set([429, 500, 502, 503, 529]);

export function authHeaders({ provider, apiKey }: AiSettings): Record<string, string> {
  if (!apiKey) return {};
  // Anthropic takes a bearer key for chat, but its model list wants its own headers.
  return { Authorization: `Bearer ${apiKey}`, ...(provider === 'anthropic' ? { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' } : {}) };
}

/** Error with the HTTP status on it, like the Gemini client's, so callers can tell "busy" from "wrong". */
async function failure(res: Response) {
  const body = await res.text().catch(() => '');
  let message = body.slice(0, 200);
  try {
    const parsed = JSON.parse(body);
    message = (Array.isArray(parsed) ? parsed[0] : parsed).error?.message ?? message;
  } catch {
    // Not JSON: the raw text is all there is.
  }
  return Object.assign(new Error(message || `HTTP ${res.status}`), { status: res.status });
}

/**
 * Not every service supports JSON mode, and those that do refuse a list at the top. So the prompt asks
 * for JSON and the answer is cut out of whatever the model wrapped around it.
 */
export function extractJson(text: string): string {
  const cleaned = text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  const start = cleaned.search(/[[{]/);
  if (start === -1) return cleaned;
  const end = cleaned.lastIndexOf(cleaned[start] === '[' ? ']' : '}');
  return end > start ? cleaned.slice(start, end + 1) : cleaned;
}

export function toMessages({ contents, config }: AiRequest) {
  const wantsJson = config?.responseMimeType === 'application/json';
  const rules = [
    typeof config?.systemInstruction === 'string' ? config.systemInstruction : '',
    wantsJson ? 'Answer with valid JSON only: no explanation and no Markdown.' : '',
    config?.responseSchema ? `The JSON must match this schema: ${JSON.stringify(config.responseSchema)}` : '',
  ].filter(Boolean);
  const turns = typeof contents === 'string' ? [{ role: 'user', parts: [{ text: contents }] }] : contents;
  return [
    ...(rules.length ? [{ role: 'system', content: rules.join('\n\n') }] : []),
    ...turns.map((turn) => ({ role: turn.role === 'model' ? 'assistant' : 'user', content: (turn.parts ?? []).map((p) => p.text ?? '').join('\n\n') })),
  ];
}

export async function askOpenAiCompatible(req: AiRequest, settings: AiSettings): Promise<AiResult> {
  const model = settings.model ?? '';
  const startedAt = Date.now();
  const request = () =>
    fetch(`${baseUrlOf(settings)}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders(settings) },
      body: JSON.stringify({
        model,
        messages: toMessages(req),
        // Claude needs a limit; newer OpenAI models refuse this field.
        ...(settings.provider === 'anthropic' ? { max_tokens: 16_000 } : {}),
      }),
      signal: AbortSignal.timeout(Math.max(req.timeoutMs ?? 0, DEFAULT_TIMEOUT_MS)),
    });

  let res = await request();
  if (BUSY.has(res.status)) {
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    res = await request();
  }
  if (!res.ok) {
    const error = await failure(res);
    console.warn(`[${req.label}] ${model} returned ${error.status}: ${error.message}`);
    throw error;
  }
  const answer: string = (await res.json()).choices?.[0]?.message?.content ?? '';
  if (!answer.trim()) throw new Error(`${model} returned an empty answer.`);
  console.log(`[${req.label}] ${model} answered in ${Date.now() - startedAt}ms`);
  return { text: req.config?.responseMimeType === 'application/json' ? extractJson(answer) : answer, model };
}

const NOT_CHAT = /embed|whisper|tts|dall-e|image|moderation|audio|realtime|transcribe|sora|rerank/i;

/** Models the service offers. Also the test that the address and the key are right. */
export async function listModels(settings: AiSettings): Promise<string[]> {
  const res = await fetch(`${baseUrlOf(settings)}/models`, { headers: authHeaders(settings), signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw await failure(res);
  const { data } = (await res.json()) as { data?: { id: string }[] };
  return (data ?? []).map((m) => m.id).filter((id) => !NOT_CHAT.test(id));
}
