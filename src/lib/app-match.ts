import type { StoreAppMatch } from './store-search';

/** One app as the user thinks of it: the same product on one or both stores. */
export interface AppCandidate {
  key: string;
  name: string;
  developer: string;
  icon?: string;
  ios: StoreAppMatch | null;
  android: StoreAppMatch | null;
}

/** Store titles carry taglines ("getir: groceries, food&beyond"): keep the brand part. */
export function brandName(title: string): string {
  return title.split(/\s[-–—|]\s|:/)[0].trim() || title.trim();
}

const normalize = (s: string) =>
  s
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[^a-z0-9]/g, '');

function sameApp(a: StoreAppMatch, b: StoreAppMatch): boolean {
  const [x, y] = [normalize(brandName(a.name)), normalize(brandName(b.name))];
  if (!x || !y) return false;
  if (x === y) return true;
  // "Acme" and "Acme Wallet": accept a longer name only from the same developer.
  const [devA, devB] = [normalize(a.developer).slice(0, 6), normalize(b.developer).slice(0, 6)];
  return devA.length >= 4 && devA === devB && (x.startsWith(y) || y.startsWith(x));
}

/** Pairs App Store and Google Play results, keeping the stores' own ranking. */
export function pairStoreResults(ios: StoreAppMatch[], android: StoreAppMatch[]): AppCandidate[] {
  const restAndroid = [...android];
  const toCandidate = (i: StoreAppMatch | null, a: StoreAppMatch | null): AppCandidate => {
    const main = (i ?? a)!;
    return { key: `${i?.id ?? ''}|${a?.id ?? ''}`, name: brandName(main.name), developer: main.developer, icon: i?.icon || a?.icon, ios: i, android: a };
  };
  const ranked = ios.map((app, rank) => {
    const idx = restAndroid.findIndex((a) => sameApp(app, a));
    return { rank, candidate: toCandidate(app, idx === -1 ? null : restAndroid.splice(idx, 1)[0]) };
  });
  const onlyAndroid = restAndroid.map((app) => ({ rank: android.indexOf(app) + 0.5, candidate: toCandidate(null, app) }));
  return [...ranked, ...onlyAndroid].sort((a, b) => a.rank - b.rank).map((r) => r.candidate);
}
