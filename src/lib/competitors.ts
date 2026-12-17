import { Type, type Schema } from '@google/genai';
import crypto from 'crypto';
import fs from 'fs';
import { writeJson } from './write-json';
import { PROJECTS_DIR } from './data-dir';
import path from 'path';
import gplay from 'google-play-scraper';
// @ts-expect-error -- package ships without type definitions
import appStore from 'app-store-scraper';
import { brandName, pairStoreResults, type AppCandidate } from './app-match';
import { askAi } from './ai';
import { runScraper } from './scraper';
import { getProjectById, readProjectReviews } from './storage';
import { fetchStorePages, getStoreListing } from './store-listing';
import { searchStoreApps, type StoreAppMatch } from './store-search';
import { t } from './i18n';
import {
  earlierSuggestionsPrompt,
  evidenceCheckPrompt,
  FEATURE_DEFINITIONS,
  linkKnownPrompt,
  listingFeaturesPrompt,
  NOT_KNOWN,
  OWN_DEMAND_DEFINITION,
  ownDemandPrompt,
  reviewFeaturesPrompt,
} from '../prompts/feature-lab';
import { oneLine } from '../prompts/text';

export const MAX_COMPETITORS = 5;
const REVIEWS_PER_STORE = 100;
const REVIEWS_PER_APP_FOR_AI = 70;
const LOOKBACK_DAYS = 180;
const RETRY_WAITS_MS = [5_000, 15_000, 30_000];

/** offered: on their store page but not on ours. The other three come from their reviews. */
export type FeatureKind = 'offered' | 'loved' | 'wanted' | 'broken';

/** Proof from a competitor: a review (rating and date set) or a line from their store page. Reviewer names are never stored. */
export interface FeatureEvidence {
  app: string;
  text: string;
  rating?: number;
  date?: string;
}

export interface CompetitorFeature {
  id: string;
  name: string;
  summary: string;
  kind: FeatureKind;
  /** Ready to try in Müşteri Lab. */
  idea: string;
  evidence: FeatureEvidence[];
  /** The line on our own store page that suggests we already have it. */
  ours?: string;
  /** Same feature as one the team already decided on (see FeatureDecision). */
  decisionId?: string;
  /** Our own reviews that ask for the same thing or complain about the lack of it. */
  ownDemand?: FeatureEvidence[];
}

/** What the team said about a feature. Kept across comparisons. */
export interface FeatureDecision {
  id: string;
  status: 'idea' | 'have';
  savedAt: string;
  note: string;
  feature: CompetitorFeature;
}

export interface CompetitorStats {
  key: string;
  name: string;
  icon?: string;
  reviewCount: number;
  avgRating: number | null;
  storeRating: { ios?: number; android?: number };
}

export interface CompetitorReport {
  createdAt: string;
  apps: CompetitorStats[];
  features: CompetitorFeature[];
  /** Some of the AI calls failed, so a section may be missing. */
  incomplete: boolean;
  /** Suggestions that were not there before; only set when the same apps were compared again. */
  added?: number;
}

export interface CompetitorState {
  selected: AppCandidate[];
  report: CompetitorReport | null;
  decisions: FeatureDecision[];
}

const statePath = (projectId: string) => path.join(PROJECTS_DIR, `${projectId}_competitors.json`);

export function readCompetitors(projectId: string): CompetitorState {
  try {
    const data = JSON.parse(fs.readFileSync(statePath(projectId), 'utf-8')) as Partial<CompetitorState>;
    return { selected: data.selected ?? [], report: data.report ?? null, decisions: data.decisions ?? [] };
  } catch (err) {
    // Only a missing file means "nothing yet". A broken one must not be overwritten: it holds saved ideas.
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return { selected: [], report: null, decisions: [] };
    throw err;
  }
}

function writeState(projectId: string, state: CompetitorState): void {
  writeJson(statePath(projectId), state);
}

const newId = () => crypto.randomUUID();

/** Saves a feature of the current report as an idea, or marks it as something we already have. */
export function decideFeature(projectId: string, featureId: string, status: FeatureDecision['status']): CompetitorState | null {
  const state = readCompetitors(projectId);
  const feature = state.report?.features.find((f) => f.id === featureId);
  if (!state.report || !feature) return null;
  const decision: FeatureDecision = { id: newId(), status, savedAt: new Date().toISOString(), note: '', feature: { ...feature, decisionId: undefined } };
  const next: CompetitorState = {
    ...state,
    decisions: [decision, ...state.decisions],
    report: { ...state.report, features: state.report.features.map((f) => (f.id === featureId ? { ...f, decisionId: decision.id } : f)) },
  };
  writeState(projectId, next);
  return next;
}

export function updateDecision(projectId: string, decisionId: string, change: { status?: FeatureDecision['status']; note?: string }): CompetitorState | null {
  const state = readCompetitors(projectId);
  if (!state.decisions.some((d) => d.id === decisionId)) return null;
  const next = { ...state, decisions: state.decisions.map((d) => (d.id === decisionId ? { ...d, ...change } : d)) };
  writeState(projectId, next);
  return next;
}

/** Forgets a decision; the feature shows up among the suggestions again. */
export function removeDecision(projectId: string, decisionId: string): CompetitorState | null {
  const state = readCompetitors(projectId);
  if (!state.decisions.some((d) => d.id === decisionId)) return null;
  const next: CompetitorState = {
    ...state,
    decisions: state.decisions.filter((d) => d.id !== decisionId),
    report: state.report && { ...state.report, features: state.report.features.map((f) => (f.decisionId === decisionId ? { ...f, decisionId: undefined } : f)) },
  };
  writeState(projectId, next);
  return next;
}

/** Apps the stores show as similar. The App Store's order leads: Google's list mixes in unrelated popular apps. */
export async function suggestCompetitors(projectId: string): Promise<AppCandidate[]> {
  const project = getProjectById(projectId);
  if (!project) return [];
  const country = project.country || 'tr';
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const [ios, android]: [StoreAppMatch[], StoreAppMatch[]] = await Promise.all([
    project.iosAppId
      ? appStore
          .similar({ id: Number(project.iosAppId), country })
          .then((l: any[]) => l.map((a) => ({ platform: 'iOS', id: String(a.id), name: a.title, developer: a.developer, icon: a.icon, rating: a.score })))
          .catch(() => [])
      : [],
    project.androidPackageName
      ? gplay
          .similar({ appId: project.androidPackageName, lang: project.language || 'tr', country })
          .then((l: any[]) => l.map((a) => ({ platform: 'Android' as const, id: a.appId, name: a.title, developer: a.developer, icon: a.icon, rating: a.score })))
          .catch(() => [])
      : [],
  ]);
  /* eslint-enable @typescript-eslint/no-explicit-any */
  const own = brandName(project.name).toLocaleLowerCase('tr');
  const paired = pairStoreResults(ios, android).filter(
    (c) => c.ios?.id !== project.iosAppId && c.android?.id !== project.androidPackageName && !c.name.toLocaleLowerCase('tr').startsWith(own),
  );
  const onAppStore = paired.filter((c) => c.ios);
  return (onAppStore.length >= 6 ? onAppStore : [...onAppStore, ...paired.filter((c) => !c.ios)]).slice(0, 18);
}

/** A suggestion often knows only one store: look the app up on the other one by name. */
async function completeStores(app: AppCandidate, country: string): Promise<AppCandidate> {
  if (app.ios && app.android) return app;
  const found = await searchStoreApps(app.name, country).catch(() => ({ ios: [], android: [] }));
  const match = app.ios ? pairStoreResults([app.ios], found.android)[0] : pairStoreResults(found.ios, app.android ? [app.android] : []).find((c) => c.android?.id === app.android?.id);
  return { ...app, ios: app.ios ?? match?.ios ?? null, android: app.android ?? match?.android ?? null };
}

export interface CompactReview extends FeatureEvidence {
  id: string;
  rating: number;
  date: string;
}

async function collectReviews(app: AppCandidate, index: number, country: string, lang: string): Promise<CompactReview[]> {
  const since = new Date(Date.now() - LOOKBACK_DAYS * 86_400_000).toISOString().slice(0, 10);
  const raw = await runScraper({ iosAppId: app.ios?.id ?? '', androidPackageName: app.android?.id ?? '', count: REVIEWS_PER_STORE, country, lang, startDate: since });
  return raw
    .filter((r) => r.text.trim().length > 0)
    .map((r, i) => ({ id: `${index + 1}-${i + 1}`, app: app.name, rating: r.rating, text: r.text.trim(), date: r.date }));
}


const text = { type: Type.STRING };
const list = (items: Schema): Schema => ({ type: Type.ARRAY, items });
const object = (properties: Record<string, Schema>): Schema => ({ type: Type.OBJECT, properties, required: Object.keys(properties) });
const draft = { name: text, summary: text, idea: text };

/** Every answer is `{ items: [...] }`; anything else counts as a failed call, never as "nothing found". */
async function askList<T>(projectId: string, label: string, item: Schema, prompt: string): Promise<T[]> {
  const project = getProjectById(projectId);
  const ask = async () => {
    const answer = await askAi({
      label,
      contents: prompt,
      config: { responseMimeType: 'application/json', responseSchema: object({ items: list(item) }), temperature: 0 },
    });
    const { items } = JSON.parse(answer.text) as { items?: T[] };
    if (!Array.isArray(items)) throw new SyntaxError(`${label}: unexpected answer shape`);
    return items;
  };
  for (let attempt = 0; ; attempt++) {
    try {
      return await ask();
    } catch (err) {
      const status = (err as { status?: number })?.status;
      // Broken JSON now and then (small model), busy model, or too many requests a minute: all pass with a retry.
      const retryable = err instanceof SyntaxError || status === 429 || status === 503;
      if (!retryable || attempt >= RETRY_WAITS_MS.length) throw err;
      if (!(err instanceof SyntaxError)) await new Promise((resolve) => setTimeout(resolve, RETRY_WAITS_MS[attempt]));
    }
  }
}

const REVIEW_KINDS: Record<Exclude<FeatureKind, 'offered'>, { definition: string; pick: (r: CompactReview) => boolean; minEvidence: number }> = {
  loved: { definition: FEATURE_DEFINITIONS.loved, pick: (r) => r.rating >= 4, minEvidence: 1 },
  wanted: { definition: FEATURE_DEFINITIONS.wanted, pick: () => true, minEvidence: 1 },
  // A single complaint is noise; the same complaint twice is a pattern.
  broken: { definition: FEATURE_DEFINITIONS.broken, pick: (r) => r.rating <= 3, minEvidence: 2 },
};

interface Draft {
  name?: string;
  summary?: string;
  idea?: string;
  evidence?: unknown;
}


const clean = (d: Draft) => ({ name: d.name?.trim() ?? '', summary: d.summary?.trim() ?? '', idea: d.idea?.trim() ?? '' });

/** The model mixes up row numbers, so answers name the feature itself, limited to the names we sent. */
const oneOf = (names: string[]): Schema => ({ type: Type.STRING, format: 'enum', enum: [...new Set(names)] });

/**
 * Second look at claimed evidence: models like to pad it. Returns, per claim, the positions of the
 * texts that really are about that feature and fit the definition.
 */
async function confirmEvidence(projectId: string, definition: string, claims: { name: string; summary: string; texts: string[] }[]): Promise<Set<number>[]> {
  const results = await askList<{ feature?: string; supported?: unknown }>(
    projectId,
    'Competitor evidence check',
    object({ feature: oneOf(claims.map((c) => c.name)), supported: list({ type: Type.INTEGER }) }),
    evidenceCheckPrompt(definition, claims),
  );
  return claims.map((c) => new Set(results.filter((r) => r.feature === c.name).flatMap((r) => (Array.isArray(r.supported) ? r.supported : [])).map((n) => Number(n) - 1)));
}

async function featuresFromReviews(projectId: string, kind: Exclude<FeatureKind, 'offered'>, all: CompactReview[]): Promise<CompetitorFeature[]> {
  const { definition, pick, minEvidence } = REVIEW_KINDS[kind];
  const reviews = all.filter(pick);
  if (reviews.length === 0) return [];
  const features = await askList<Draft>(
    projectId,
    `Competitor features (${kind})`,
    object({ ...draft, evidence: list(text) }),
    reviewFeaturesPrompt(definition, minEvidence, reviews),
  );

  const byId = new Map(reviews.map((r) => [r.id, r]));
  const drafts = features
    .map((f) => ({ ...clean(f), ids: [...new Set((Array.isArray(f.evidence) ? f.evidence : []).map(String))].filter((id) => byId.has(id)) }))
    .filter((f) => f.name && f.summary && f.idea && f.ids.length >= minEvidence);
  if (drafts.length === 0) return [];

  const confirmed = await confirmEvidence(projectId, definition, drafts.map((f) => ({ ...f, texts: f.ids.map((id) => byId.get(id)!.text) })));

  return drafts
    .map(({ ids, ...f }, n) => ({
      id: newId(),
      ...f,
      kind,
      evidence: ids
        .filter((_, i) => confirmed[n].has(i))
        .map((id) => {
          const { app, rating, text, date } = byId.get(id)!;
          return { app, rating, text, date };
        }),
    }))
    .filter((f) => f.evidence.length >= minEvidence)
    .sort((a, b) => b.evidence.length - a.evidence.length);
}

/** Features competitors advertise on their store page that ours does not mention. */
async function featuresFromListings(projectId: string, pages: { app: string; description: string }[]): Promise<CompetitorFeature[]> {
  const known = pages.filter((p) => p.description);
  const listing = await getStoreListing(projectId);
  const ours = [listing?.android?.description, listing?.ios?.description].filter(Boolean).join('\n');
  if (known.length === 0 || !ours) return [];
  const features = await askList<Draft & { evidence?: { app?: number; quote?: string }[] }>(
    projectId,
    'Competitor listings',
    object({ ...draft, evidence: list(object({ app: { type: Type.INTEGER }, quote: text })) }),
    listingFeaturesPrompt(ours, known),
  );
  return features
    .map((f) => {
      const evidence = (Array.isArray(f.evidence) ? f.evidence : [])
        .map((e) => ({ page: known[Number(e.app) - 1], quote: oneLine(String(e.quote ?? '')) }))
        // Keep only quotes that are really on that competitor's page
        .filter(({ page, quote }) => page && quote.length >= 8 && oneLine(page.description).toLocaleLowerCase('tr').includes(quote.toLocaleLowerCase('tr')))
        .map(({ page, quote }) => ({ app: page.app, text: quote }));
      return { id: newId(), ...clean(f), kind: 'offered' as const, evidence: evidence.filter((e, i) => evidence.findIndex((x) => x.app === e.app) === i) };
    })
    .filter((f, i, all) => f.name && f.summary && f.idea && f.evidence.length > 0 && all.findIndex((x) => x.name === f.name) === i)
    .sort((a, b) => b.evidence.length - a.evidence.length);
}

/**
 * Links new findings to what we already know: features our own store page mentions (only a quote
 * that is really on the page counts) and features the team already saved or marked as theirs.
 */
async function linkKnown(projectId: string, features: CompetitorFeature[], decisions: FeatureDecision[]): Promise<CompetitorFeature[]> {
  if (features.length === 0) return features;
  const listing = await getStoreListing(projectId);
  const ours = oneLine([listing?.android?.description, listing?.ios?.description, listing?.android?.releaseNotes, listing?.ios?.releaseNotes].filter(Boolean).join(' '));
  const results = await askList<{ feature?: string; quote?: string; known?: string }>(
    projectId,
    'Competitor features vs ours',
    object({ feature: oneOf(features.map((f) => f.name)), quote: text, known: oneOf([NOT_KNOWN, ...decisions.map((d) => d.feature.name)]) }),
    linkKnownPrompt(ours, decisions, features),
  );
  const haystack = ours.toLocaleLowerCase('tr');
  const byName = new Map(results.map((r) => [r.feature, r]));
  return features.map((f) => {
    const r = byName.get(f.name);
    const quote = oneLine(String(r?.quote ?? ''));
    return {
      ...f,
      ours: quote.length >= 8 && haystack.includes(quote.toLocaleLowerCase('tr')) ? quote : undefined,
      decisionId: decisions.find((d) => d.feature.name === r?.known)?.id,
    };
  });
}

/** Finds features that our own users bring up too: the strongest reason to build one. */
async function findOwnDemand(projectId: string, features: CompetitorFeature[]): Promise<CompetitorFeature[]> {
  const own = readProjectReviews(projectId)
    .filter((r) => (r.primary_category === 'FEATURE_REQUEST' || r.rating <= 4) && (r.original_text ?? '').trim().length >= 20)
    .sort((a, b) => Number(b.primary_category === 'FEATURE_REQUEST') - Number(a.primary_category === 'FEATURE_REQUEST'))
    .slice(0, 120);
  if (features.length === 0 || own.length === 0) return features;
  const results = await askList<{ feature?: string; reviews?: unknown }>(
    projectId,
    'Own demand',
    object({ feature: oneOf(features.map((f) => f.name)), reviews: list({ type: Type.INTEGER }) }),
    ownDemandPrompt(features, own),
  );
  const claims = [...new Map(features.map((f) => [f.name, f])).values()]
    .map((f) => ({ ...f, reviews: [...new Set(results.filter((r) => r.feature === f.name).flatMap((r) => (Array.isArray(r.reviews) ? r.reviews : [])).map(Number))].filter((i) => own[i]) }))
    .filter((c) => c.reviews.length > 0);
  if (claims.length === 0) return features;
  const confirmed = await confirmEvidence(
    projectId,
    OWN_DEMAND_DEFINITION,
    claims.map((c) => ({ ...c, texts: c.reviews.map((i) => own[i].original_text!) })),
  );
  const ourName = getProjectById(projectId)?.name ?? '';
  const demand = new Map(
    claims.map((c, n) => [c.name, c.reviews.filter((_, i) => confirmed[n].has(i)).map((i) => ({ app: ourName, rating: own[i].rating, text: own[i].original_text!.trim(), date: own[i].date }))]),
  );
  return features.map((f) => ({ ...f, ownDemand: demand.get(f.name)?.length ? demand.get(f.name) : undefined }));
}

/**
 * Keys are "<App Store id>|<Google Play id>". One half can be missing in one run and found in the next,
 * because the other store is looked up by name, so one shared id is enough.
 */
export function isSameSelection(a: { key: string }[], b: { key: string }[]): boolean {
  const ids = (app: { key: string }) => app.key.split('|').filter(Boolean);
  return a.length === b.length && a.every((x) => b.some((y) => ids(x).some((id) => ids(y).includes(id))));
}

/**
 * The AI does not list exactly the same features every time. When the same apps are compared again,
 * earlier suggestions stay unless the new list has the same one, perhaps under another name.
 */
async function keepEarlier(projectId: string, features: CompetitorFeature[], earlier: CompetitorFeature[]) {
  const sameName = (a: string, b: string) => a.toLocaleLowerCase('tr') === b.toLocaleLowerCase('tr');
  const open = earlier.filter((e) => !features.some((f) => sameName(f.name, e.name)));
  const matches = new Map<string, string>(); // earlier name → new name
  if (open.length > 0 && features.length > 0) {
    const results = await askList<{ earlier?: string; same?: string }>(
      projectId,
      'Earlier suggestions',
      object({ earlier: oneOf(open.map((e) => e.name)), same: oneOf([NOT_KNOWN, ...features.map((f) => f.name)]) }),
      earlierSuggestionsPrompt(open, features),
    );
    for (const { earlier: old, same } of results) if (old && same && same !== NOT_KNOWN) matches.set(old, same);
  }
  const known = new Set([...matches.values(), ...earlier.map((e) => e.name)].map((name) => name.toLocaleLowerCase('tr')));
  return {
    features: [...features, ...open.filter((e) => !matches.has(e.name))],
    added: features.filter((f) => !known.has(f.name.toLocaleLowerCase('tr'))).length,
  };
}

export async function analyzeCompetitors(projectId: string, chosen: AppCandidate[]): Promise<CompetitorState> {
  const project = getProjectById(projectId);
  if (!project) throw new Error(t('Uygulama bulunamadı.'));
  const country = project.country || 'tr';
  const selected = await Promise.all(chosen.slice(0, MAX_COMPETITORS).map((c) => completeStores(c, country)));
  const language = project.language || 'tr';
  const [perApp, pages] = await Promise.all([
    Promise.all(selected.map((c, i) => collectReviews(c, i, country, language))),
    Promise.all(selected.map((c) => fetchStorePages({ iosAppId: c.ios?.id, androidPackageName: c.android?.id, country, language }))),
  ]);
  if (perApp.every((l) => l.length === 0) && pages.every((p) => !p.ios && !p.android)) throw new Error(t('Seçtiğiniz uygulamaların bilgileri alınamadı. Biraz sonra yeniden deneyin.'));

  // Longer reviews say more about features. Praise and complaints are picked separately so neither drowns the other.
  const richest = (list: CompactReview[]) => list.filter((r) => r.text.length >= 20).sort((a, b) => b.text.length - a.text.length).slice(0, REVIEWS_PER_APP_FOR_AI);
  const forAi = perApp.flatMap((l) => [...richest(l.filter((r) => r.rating >= 4)), ...richest(l.filter((r) => r.rating < 4))]);
  // Two at a time: five calls at once run into the per-minute limit of the AI key.
  const first = await Promise.allSettled([
    featuresFromListings(projectId, selected.map((c, i) => ({ app: c.name, description: pages[i].android?.description || pages[i].ios?.description || '' }))),
    featuresFromReviews(projectId, 'wanted', forAi),
  ]);
  const second = await Promise.allSettled([featuresFromReviews(projectId, 'loved', forAi), featuresFromReviews(projectId, 'broken', forAi)]);
  const parts = [...first, ...second];
  const failed = parts.filter((p) => p.status === 'rejected');
  if (failed.length === parts.length) throw failed[0].reason;
  failed.forEach((p) => console.warn('[Competitors] One part failed:', p.reason));
  // A part that failed keeps its previous result when the same apps are compared again.
  const before = readCompetitors(projectId);
  const sameApps = isSameSelection(before.report?.apps ?? [], selected);
  const order: FeatureKind[] = ['offered', 'wanted', 'loved', 'broken'];
  const found = parts.flatMap((p, i) => (p.status === 'fulfilled' ? p.value : sameApps ? (before.report?.features ?? []).filter((f) => f.kind === order[i]) : []));
  let incomplete = failed.length > 0;
  const linked = await linkKnown(projectId, found, before.decisions).catch((err) => {
    console.warn('[Competitors] Could not compare with our own page:', err);
    incomplete = true;
    return found;
  });
  const fresh = await findOwnDemand(projectId, linked).catch((err) => {
    console.warn('[Competitors] Could not look for the same demand in our reviews:', err);
    incomplete = true;
    return linked;
  });

  let features = fresh;
  let added: number | undefined;
  if (sameApps && before.report) {
    // Not `before`: the user may have decided on some of them while this was running.
    const earlier = readCompetitors(projectId).report?.features ?? before.report.features;
    ({ features, added } = await keepEarlier(projectId, fresh, earlier).catch((err) => {
      console.warn('[Competitors] Could not match the earlier suggestions:', err);
      return { features: [...fresh, ...earlier.filter((e) => !fresh.some((f) => f.name === e.name))], added: undefined };
    }));
  }

  const state: CompetitorState = {
    selected,
    // Read again: the user may have saved something while this was running.
    decisions: readCompetitors(projectId).decisions,
    report: {
      createdAt: new Date().toISOString(),
      apps: selected.map((c, i) => ({
        key: c.key,
        name: c.name,
        icon: c.icon,
        reviewCount: perApp[i].length,
        avgRating: perApp[i].length ? perApp[i].reduce((s, r) => s + r.rating, 0) / perApp[i].length : null,
        storeRating: { ios: pages[i].ios?.rating ?? c.ios?.rating, android: pages[i].android?.rating ?? c.android?.rating },
      })),
      features,
      incomplete,
      added,
    },
  };
  writeState(projectId, state);
  return state;
}

/** Apps as sent by the browser: known fields only, valid store ids only. */
export function parseCandidates(value: unknown): AppCandidate[] {
  if (!Array.isArray(value)) return [];
  const str = (x: unknown, max = 200) => (typeof x === 'string' ? x.slice(0, max) : '');
  const store = (x: unknown, platform: 'iOS' | 'Android', valid: RegExp): StoreAppMatch | null => {
    const v = (x ?? {}) as Record<string, unknown>;
    const id = str(v.id);
    return valid.test(id)
      ? { platform, id, name: str(v.name), developer: str(v.developer), icon: str(v.icon, 500) || undefined, rating: typeof v.rating === 'number' ? v.rating : undefined }
      : null;
  };
  return value
    .map((x) => {
      const v = (x ?? {}) as Record<string, unknown>;
      const ios = store(v.ios, 'iOS', /^\d{5,15}$/);
      const android = store(v.android, 'Android', /^[a-zA-Z][\w]*(\.[\w]+)+$/);
      return { key: `${ios?.id ?? ''}|${android?.id ?? ''}`, name: str(v.name), developer: str(v.developer), icon: str(v.icon, 500) || undefined, ios, android };
    })
    .filter((c) => c.name && (c.ios || c.android))
    .slice(0, MAX_COMPETITORS);
}
