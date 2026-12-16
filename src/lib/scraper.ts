import { t } from './i18n';
import gplay from 'google-play-scraper';
// @ts-expect-error -- package ships without type definitions
import appStore from 'app-store-scraper';
import { RawReview } from './types';

export interface ScrapeOptions {
  iosAppId: string;
  androidPackageName: string;
  count?: number;
  country?: string;
  lang?: string;
  startDate?: string; // YYYY-MM-DD
  endDate?: string;   // YYYY-MM-DD
}

export async function fetchAppIcon(iosAppId?: string, androidPackageName?: string, country: string = 'tr'): Promise<string | null> {
  // 1. Try iOS App Store
  if (iosAppId) {
    try {
      const app = await appStore.app({ id: iosAppId, country });
      if (app?.icon) return app.icon;
    } catch (e: any) {
      console.warn(`[Scraper] Could not fetch App Store icon for ${iosAppId}:`, e.message);
    }
  }

  // 2. Try Google Play Store
  if (androidPackageName) {
    try {
      const app = await gplay.app({ appId: androidPackageName, lang: 'tr', country });
      if (app?.icon) return app.icon;
    } catch (e: any) {
      console.warn(`[Scraper] Could not fetch Google Play icon for ${androidPackageName}:`, e.message);
    }
  }

  return null;
}

export async function runScraper(options: ScrapeOptions): Promise<RawReview[]> {
  const {
    iosAppId,
    androidPackageName,
    count = 50,
    country = 'tr',
    lang = 'tr',
    startDate,
    endDate
  } = options;

  const startTimestamp = startDate ? new Date(startDate).getTime() : 0;
  const endTimestamp = endDate ? new Date(endDate).setHours(23, 59, 59, 999) : Infinity;

  const results: RawReview[] = [];
  // A store that could not be read is not the same as a store with no reviews.
  const stores = [androidPackageName, iosAppId].filter(Boolean).length;
  let failedStores = 0;

  // 1. Android Play Store
  if (androidPackageName) try {
    const gplayReviews = await gplay.reviews({
      appId: androidPackageName,
      sort: 2, // NEWEST
      num: Math.max(count, 50),
      lang: lang,
      country: country
    });

    const formattedAndroid: RawReview[] = (gplayReviews.data || []).map((r: any) => ({
      review_id: `android_${r.id || Math.random().toString(36).substring(7)}`,
      platform: 'Android',
      app_name: '',
      app_id: androidPackageName,
      user_name: r.userName || 'Android User',
      rating: r.score || 3,
      date: r.date ? new Date(r.date).toISOString() : new Date().toISOString(),
      title: r.title || undefined,
      text: r.text || '',
      app_version: r.version || 'unknown',
      reply_text: r.replyText || undefined,
      reply_date: r.replyDate ? new Date(r.replyDate).toISOString() : undefined
    }));

    // Filter by date range
    const filteredAndroid = formattedAndroid.filter(r => {
      const t = new Date(r.date).getTime();
      return t >= startTimestamp && t <= endTimestamp;
    }).slice(0, count);

    results.push(...filteredAndroid);
  } catch (err: any) {
    failedStores++;
    console.error(`Scrape Android error:`, err.message || err);
  }

  // 2. iOS App Store (Fetch multi-page to guarantee coverage across date filters)
  if (iosAppId) try {
    const rawIosList: any[] = [];
    let pagesRead = 0;
    const maxPages = Math.min(Math.ceil(count / 40) + 1, 5); // Fetch up to 5 pages (up to 250 reviews)

    for (let page = 1; page <= maxPages; page++) {
      try {
        const pageReviews = await appStore.reviews({
          id: iosAppId,
          sort: appStore.sort?.RECENT || 'mostRecent',
          page,
          country: country
        });
        pagesRead++;
        if (pageReviews && pageReviews.length > 0) {
          rawIosList.push(...pageReviews);
          const oldestOnPage = pageReviews[pageReviews.length - 1];
          if (oldestOnPage?.updated && new Date(oldestOnPage.updated).getTime() < startTimestamp) {
            break;
          }
        }
      } catch (pageErr) {
        // Continue to check other pages even if one intermittently times out
      }
    }

    if (pagesRead === 0) throw new Error('No page of App Store reviews could be read');

    const formattedIos: RawReview[] = rawIosList.map((r: any) => ({
      review_id: `ios_${r.id || Math.random().toString(36).substring(7)}`,
      platform: 'iOS',
      app_name: '',
      app_id: iosAppId,
      user_name: r.userName || 'iOS User',
      rating: r.score || 3,
      date: r.updated ? new Date(r.updated).toISOString() : new Date().toISOString(),
      title: r.title || undefined,
      text: r.text || '',
      app_version: r.version || 'unknown'
    }));

    // Filter by date range
    const filteredIos = formattedIos.filter(r => {
      const t = new Date(r.date).getTime();
      return t >= startTimestamp && t <= endTimestamp;
    }).slice(0, count);

    results.push(...filteredIos);
  } catch (err: any) {
    failedStores++;
    console.error(`Scrape iOS error:`, err.message || err);
  }

  if (stores > 0 && failedStores === stores) throw new Error(t('Mağazalara ulaşılamadı. Biraz sonra yeniden deneyin.'));
  return results;
}
