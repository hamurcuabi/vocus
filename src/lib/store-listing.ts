import fs from 'fs';
import { writeJson } from './write-json';
import { PROJECTS_DIR } from './data-dir';
import path from 'path';
import gplay from 'google-play-scraper';
// @ts-expect-error -- package ships without type definitions
import appStore from 'app-store-scraper';
import { getProjectById } from './storage';
import type { ProjectSettings } from './types';

/** What an app's public store page says about it. */
export interface StorePage {
  title: string;
  category?: string;
  description: string;
  releaseNotes?: string;
  version?: string;
  rating?: number;
  /** How many people rated the app, with or without writing a review. */
  ratingCount?: number;
  screenshots: string[];
}

export interface StoreListing {
  fetchedAt: string;
  ios: StorePage | null;
  android: StorePage | null;
}

const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const MAX_SCREENSHOTS = 10;

const listingPath = (projectId: string) => path.join(PROJECTS_DIR, `${projectId}_store_listing.json`);

const plainText = (html?: string) =>
  (html ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .trim();

/* eslint-disable @typescript-eslint/no-explicit-any */
const toPage = (a: any, category?: string, notes?: string, ratingCount?: number): StorePage => ({
  ratingCount,
  title: a.title,
  category,
  description: plainText(a.description),
  releaseNotes: plainText(notes) || undefined,
  version: a.version,
  rating: a.score || undefined, // 0 means nobody has rated it yet
  screenshots: (a.screenshots ?? []).filter((s: unknown) => typeof s === 'string' && s.startsWith('https://')).slice(0, MAX_SCREENSHOTS),
});
/* eslint-enable @typescript-eslint/no-explicit-any */

function readCached(projectId: string): StoreListing | null {
  try {
    return JSON.parse(fs.readFileSync(listingPath(projectId), 'utf-8'));
  } catch {
    return null;
  }
}

interface StoreIds {
  iosAppId?: string;
  androidPackageName?: string;
  country?: string;
  language?: string;
}

/** Reads the public store pages of any app. `undefined` = the store did not answer, `null` = not on that store. */
export async function fetchStorePages({ iosAppId, androidPackageName, country = 'tr', language = 'tr' }: StoreIds) {
  const failed = (store: string) => (err: Error) => {
    console.warn(`[Store listing] ${store} page unavailable (${iosAppId || androidPackageName}): ${err.message}`);
    return undefined;
  };
  const [ios, android]: [StorePage | null | undefined, StorePage | null | undefined] = await Promise.all([
    iosAppId
      ? appStore
          .app({ id: iosAppId, country })
          .then((a: { primaryGenre?: string; releaseNotes?: string; reviews?: number }) => toPage(a, a.primaryGenre, a.releaseNotes, a.reviews))
          .catch(failed('App Store'))
      : null,
    androidPackageName
      ? gplay
          .app({ appId: androidPackageName, lang: language, country })
          .then((a) => toPage(a, a.genre, a.recentChanges, a.ratings))
          .catch(failed('Google Play'))
      : null,
  ]);
  return { ios, android };
}

async function fetchListing(project: ProjectSettings, previous: StoreListing | null): Promise<StoreListing> {
  const { ios, android } = await fetchStorePages(project);
  // A store that fails now keeps what it said last time.
  const listing: StoreListing = {
    fetchedAt: new Date().toISOString(),
    ios: ios === undefined ? (previous?.ios ?? null) : ios,
    android: android === undefined ? (previous?.android ?? null) : android,
  };
  if (ios !== undefined || android !== undefined) writeJson(listingPath(project.id), listing);
  return listing;
}

/** Store page of a project, refreshed at most once a day. */
export async function getStoreListing(projectId: string): Promise<StoreListing | null> {
  const project = getProjectById(projectId);
  if (!project) return null;
  const cached = readCached(projectId);
  if (cached && Date.now() - Date.parse(cached.fetchedAt) < MAX_AGE_MS) return cached;
  return fetchListing(project, cached);
}

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max).replace(/\s+\S*$/, '')}…` : text);

/**
 * What the AI should know about the app before reading its reviews. Comes from the store page,
 * so nobody has to write or maintain it. Empty when the page cannot be read.
 */
export async function getAppContext(projectId: string): Promise<string> {
  const listing = await getStoreListing(projectId).catch(() => null);
  const page = listing?.android ?? listing?.ios; // Google Play answers in the project's language
  if (!page) return '';
  return [
    `Uygulama: ${page.title}${page.category ? ` (${page.category})` : ''}`,
    page.description && `Mağaza açıklaması: ${clip(page.description, 900)}`,
    page.releaseNotes && `Son sürüm notu${page.version ? ` (${page.version})` : ''}: ${clip(page.releaseNotes, 500)}`,
  ]
    .filter(Boolean)
    .join('\n');
}
