import { getLang } from './i18n';

/** Stores show different reviews in each country. Country code → language used to read its Google Play page. */
export const STORE_COUNTRIES: Record<string, string> = {
  us: 'en', gb: 'en', tr: 'tr', de: 'de', fr: 'fr', es: 'es', it: 'it', nl: 'nl', pt: 'pt', br: 'pt', mx: 'es', ar: 'es',
  ca: 'en', au: 'en', in: 'en', ie: 'en', at: 'de', ch: 'de', be: 'nl', pl: 'pl', se: 'sv', no: 'no', dk: 'da', fi: 'fi',
  ua: 'uk', ro: 'ro', gr: 'el', cz: 'cs', jp: 'ja', kr: 'ko', id: 'id', vn: 'vi', th: 'th', sa: 'ar', ae: 'ar', eg: 'ar', za: 'en', ng: 'en',
};

/** The country of the browser, when the store list has it. */
export function defaultStoreCountry(): string {
  const region = new Intl.Locale(navigator.language).region?.toLowerCase();
  if (region && region in STORE_COUNTRIES) return region;
  return getLang() === 'en' ? 'us' : 'tr';
}

export function countryName(code: string): string {
  return new Intl.DisplayNames([getLang()], { type: 'region' }).of(code.toUpperCase()) ?? code;
}
