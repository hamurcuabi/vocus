import { STORE_COUNTRIES } from './store-countries';
import gplay from 'google-play-scraper';
// @ts-expect-error -- package ships without type definitions
import appStore from 'app-store-scraper';

export interface StoreAppMatch {
  platform: 'iOS' | 'Android';
  /** App Store numeric id or Google Play package name. */
  id: string;
  name: string;
  developer: string;
  icon?: string;
  rating?: number;
}

/** "https://apps.apple.com/tr/app/x/id1234567890" → { platform: 'iOS', id: '1234567890' } */
export function parseStoreLink(input: string): { platform: 'iOS' | 'Android'; id: string } | null {
  const text = input.trim();
  const apple = text.match(/apps\.apple\.com\/.*?id(\d{5,})/i) || text.match(/^id?(\d{6,})$/i);
  if (apple) return { platform: 'iOS', id: apple[1] };
  const play = text.match(/play\.google\.com\/store\/apps\/details\?(?:.*&)?id=([\w.]+)/i);
  if (play) return { platform: 'Android', id: play[1] };
  if (/^[a-z][\w]*(\.[\w]+){1,}$/i.test(text)) return { platform: 'Android', id: text };
  return null;
}

/**
 * Finds an app on both stores from a name or a store link, for the add-app wizard.
 * Store lookups can fail independently (rate limits, regional apps): each side degrades to [].
 */
export async function searchStoreApps(query: string, country = 'tr'): Promise<{ ios: StoreAppMatch[]; android: StoreAppMatch[] }> {
  const link = parseStoreLink(query);
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const toIos = (a: any): StoreAppMatch => ({ platform: 'iOS', id: String(a.id), name: a.title, developer: a.developer, icon: a.icon, rating: a.score });
  const toAndroid = (a: any): StoreAppMatch => ({ platform: 'Android', id: a.appId, name: a.title, developer: a.developer, icon: a.icon, rating: a.score });
  /* eslint-enable @typescript-eslint/no-explicit-any */

  if (link) {
    // A link names one app on one store: look it up, then search the other store by its name.
    const app =
      link.platform === 'iOS'
        ? await appStore.app({ id: link.id, country }).then(toIos).catch(() => null)
        : await gplay.app({ appId: link.id, lang: STORE_COUNTRIES[country] ?? 'en', country }).then(toAndroid).catch(() => null);
    if (!app) return { ios: [], android: [] };
    const other = await searchStoreApps(app.name, country);
    return link.platform === 'iOS'
      ? { ios: [app], android: other.android }
      : { ios: other.ios, android: [app] };
  }

  const [ios, android] = await Promise.all([
    appStore.search({ term: query, num: 5, country }).then((list: unknown[]) => list.map(toIos)).catch(() => []),
    gplay.search({ term: query, num: 5, lang: STORE_COUNTRIES[country] ?? 'en', country }).then((list: unknown[]) => list.map(toAndroid)).catch(() => []),
  ]);
  return { ios, android };
}
