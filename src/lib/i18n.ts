import { EN } from './i18n-en';

/**
 * Texts are written in Turkish in the code and looked up in i18n-en.ts for English.
 * A text with no translation is shown as it is.
 *
 * The language is one setting for the whole installation. In the browser it is on <html lang>,
 * set before anything renders; on the server app-settings.ts provides it.
 */
export type Lang = 'tr' | 'en';

const holder = globalThis as typeof globalThis & { __vocusLang?: () => Lang };

export function setServerLang(read: () => Lang) {
  holder.__vocusLang = read;
}

export function getLang(): Lang {
  if (typeof document !== 'undefined') return document.documentElement.lang === 'en' ? 'en' : 'tr';
  return holder.__vocusLang?.() ?? 'tr';
}

/** %40 in Turkish, 40% in English. */
export const percent = (value: number | string) => (getLang() === 'en' ? `${value}%` : `%${value}`);

/** For dates and numbers. */
export const locale = () => (getLang() === 'en' ? 'en-GB' : 'tr-TR');

/** "1 reviews ask" → "1 review asks". Turkish has no plural after a number, so the texts do not carry one. */
const singular = (text: string) =>
  text.replace(
    /(?<![\d.,])1 ((?:[a-z]+ ){0,3}?)(reviews|topics|requests|people|ideas|apps|characters|customers|complaints|ratings|suggestions|times)\b(?: (ask|mention|report|were)\b)?/g,
    (_, between, noun, verb) =>
      `1 ${between}${noun === 'people' ? 'person' : noun.slice(0, -1)}${verb ? ` ${verb === 'were' ? 'was' : `${verb}s`}` : ''}`
  );

/** t('{0} yorum', 5) → "5 yorum" / "5 reviews". Surrounding spaces are kept. */
export function t(text: string, ...values: unknown[]): string {
  let out = text;
  if (getLang() === 'en' && text) {
    const key = text.trim();
    const found = EN[key];
    if (found !== undefined) out = text.replace(key, () => found);
  }
  if (!values.length) return out;
  out = out.replace(/\{(\d+)\}/g, (_, i) => String(values[Number(i)] ?? ''));
  return getLang() === 'en' ? singular(out) : out;
}

/** Added to AI prompts so the answer comes in the language of the interface. */
export function answerLanguage(): string {
  return getLang() === 'en'
    ? 'IMPORTANT: The instructions are in Turkish, but the reader does not know Turkish. Write every text you produce in natural English, including titles, summaries and lists, even where the instructions ask for Turkish. Keep JSON keys, ids, the fixed options you choose from, and verbatim quotes from reviews or store pages exactly as they are.'
    : '';
}
