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

/** For dates and numbers. */
export const locale = () => (getLang() === 'en' ? 'en-GB' : 'tr-TR');

/** t('{0} yorum', 5) → "5 yorum" / "5 reviews". Surrounding spaces are kept. */
export function t(text: string, ...values: unknown[]): string {
  let out = text;
  if (getLang() === 'en' && text) {
    const key = text.trim();
    const found = EN[key];
    if (found !== undefined) out = text.replace(key, () => found);
  }
  return values.length ? out.replace(/\{(\d)\}/g, (_, i) => String(values[Number(i)] ?? '')) : out;
}

/** Added to AI prompts so the answer comes in the language of the interface. */
export function answerLanguage(): string {
  return getLang() === 'en'
    ? '\n\nIMPORTANT: Ignore any earlier instruction to write in Turkish. Write every human-readable text value in natural English. Keep JSON keys, ids, enum values and verbatim quotes from reviews exactly as they are.'
    : '';
}
