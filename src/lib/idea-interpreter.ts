import { askAi, isAiReady } from './ai';
import { getProjectById } from './storage';
import { ideaPrompt } from '../prompts/idea';

/** A rough idea typed by the user, tidied up before it is shown to the personas. */
export interface InterpretedIdea {
  title: string;
  details: string;
  /** Things the user did not say but the AI had to assume. */
  assumptions: string[];
  /** Set when the text is too vague to simulate; nothing else should be used then. */
  question?: string;
}

const MAX_TITLE = 90;

/** Used when the AI is unavailable: the user's own words, untouched. */
function asWritten(text: string): InterpretedIdea {
  const first = text.split(/(?<=[.!?])\s|\n/)[0].trim();
  const title = first.length > MAX_TITLE ? `${first.slice(0, MAX_TITLE).replace(/\s+\S*$/, '')}…` : first;
  return { title, details: text, assumptions: [] };
}

export async function interpretIdea(projectId: string, rawText: string): Promise<InterpretedIdea> {
  const text = rawText.trim();
  const project = getProjectById(projectId);
  if (!isAiReady()) return asWritten(text);

  const prompt = ideaPrompt({ appName: project?.name || projectId, text });

  try {
    const { text: out } = await askAi({
      contents: prompt,
      config: { responseMimeType: 'application/json' },
      label: 'Idea interpreter',
    });
    const parsed = JSON.parse(out) as Partial<InterpretedIdea>;
    if (typeof parsed.question === 'string' && parsed.question.trim()) {
      return { title: '', details: '', assumptions: [], question: parsed.question.trim() };
    }
    if (!parsed.title?.trim() || !parsed.details?.trim()) return asWritten(text);
    return {
      title: parsed.title.trim(),
      details: parsed.details.trim(),
      assumptions: Array.isArray(parsed.assumptions) ? parsed.assumptions.filter((a) => typeof a === 'string' && a.trim()).slice(0, 3) : [],
    };
  } catch (err) {
    console.warn('[Idea interpreter] Falling back to the text as written:', err instanceof Error ? err.message : err);
    return asWritten(text);
  }
}
