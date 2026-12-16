import type { AnalyzedReview, Platform } from './types';
import { computeOverviewInsights, type OverviewInsights } from './overview-insights';
import { isKnownVersion } from './review-labels';
import { t } from './i18n';

/**
 * Numbers and sentences for the printed executive report (Genel Bakış → PDF).
 * One section per store, each compared with the previous period of the same length. There is
 * deliberately no combined section: the stores have different users, problems and teams, so
 * blended numbers mislead. Everything is computed from the reviews: nothing is canned.
 */

export interface ReportPeriod {
  /** Inclusive bounds in ms; start null means "all time" (no previous period then). */
  start: number | null;
  end: number;
  /** Explicit comparison period (e.g. the previous calendar month); default: same length before start. */
  previous?: { start: number; end: number };
  /** How the comparison is named in sentences, e.g. "önceki ay". Default "önceki dönem". */
  previousLabel?: string;
}

export interface StoreMetrics {
  count: number;
  avgRating: number;
  positivePct: number;
  negativePct: number;
  criticalCount: number;
  negativeCount: number;
  /**
   * Share of negative reviews that already have a store reply; null when no store in scope
   * provides reply data (the public App Store feed never includes developer responses).
   */
  negativeReplyPct: number | null;
  /** Stores the reply share was computed over. */
  replyStores: Platform[];
}

export interface StoreSection {
  key: Platform;
  label: string;
  current: StoreMetrics;
  previous: StoreMetrics | null;
  insights: OverviewInsights;
  latestVersion?: { version: string; avgRating: number; count: number };
  praiseQuote?: AnalyzedReview;
  complaintQuote?: AnalyzedReview;
  /** Two or three plain sentences for a manager who reads nothing else. */
  summary: string[];
}

export interface ExecutiveReport {
  stores: Record<Platform, StoreSection>;
}

const STORE_LABEL: Record<Platform, string> = {
  get iOS() { return t('App Store (iOS)'); },
  get Android() { return t('Google Play (Android)'); },
};

function inPeriod(r: AnalyzedReview, p: ReportPeriod) {
  if (!r.date) return p.start === null;
  const t = new Date(r.date).getTime();
  return (p.start === null || t >= p.start) && t <= p.end;
}

export function previousPeriod(p: ReportPeriod): ReportPeriod | null {
  if (p.previous) return { start: p.previous.start, end: p.previous.end };
  if (p.start === null) return null;
  const length = p.end - p.start;
  return { start: p.start - length - 1, end: p.start - 1 };
}

const isNegative = (r: AnalyzedReview) => r.sentiment === 'NEGATIVE' || r.rating <= 2;

function metrics(list: AnalyzedReview[], replyStores: Platform[]): StoreMetrics {
  const count = list.length;
  const pct = (n: number, of = count) => (of ? Math.round((n / of) * 100) : 0);
  const negatives = list.filter(isNegative);
  const replyable = negatives.filter((r) => replyStores.includes(r.platform));
  return {
    count,
    avgRating: count ? Number((list.reduce((s, r) => s + r.rating, 0) / count).toFixed(1)) : 0,
    positivePct: pct(list.filter((r) => r.sentiment === 'POSITIVE').length),
    negativePct: pct(list.filter((r) => r.sentiment === 'NEGATIVE').length),
    criticalCount: list.filter((r) => (r.urgency_score || 0) >= 4).length,
    negativeCount: negatives.length,
    negativeReplyPct: replyable.length ? pct(replyable.filter((r) => r.reply_text).length, replyable.length) : null,
    replyStores,
  };
}

/** A quote a manager can read in one breath: real sentence, not a novel. */
function pickQuote(list: AnalyzedReview[], score: (r: AnalyzedReview) => number) {
  const readable = list.filter((r) => {
    const len = (r.original_text || '').trim().length;
    return len >= 40 && len <= 320;
  });
  return [...(readable.length ? readable : list)].sort((a, b) => score(b) - score(a))[0];
}

function latestVersion(list: AnalyzedReview[]) {
  const versions = Array.from(new Set(list.map((r) => r.app_version).filter(isKnownVersion))).sort((a, b) =>
    b.localeCompare(a, undefined, { numeric: true }),
  );
  const v = versions[0];
  if (!v) return undefined;
  const items = list.filter((r) => r.app_version === v);
  const count = items.length;
  return { version: v, count, avgRating: count ? Number((items.reduce((sum, r) => sum + r.rating, 0) / count).toFixed(1)) : 0 };
}

export function formatDelta(current: number, previous: number | undefined, unit: '' | '%' | 'puan' = '', digits = 0) {
  if (previous === undefined) return null;
  const d = Number((current - previous).toFixed(digits));
  if (d === 0) return t('değişmedi');
  const sign = d > 0 ? '+' : '−';
  const abs = Math.abs(d).toFixed(digits);
  return unit === 'puan' ? t('{0}{1} puan', sign, abs) : `${sign}${abs}${unit}`;
}

function summarize(
  label: string,
  cur: StoreMetrics,
  prev: StoreMetrics | null,
  insights: OverviewInsights,
  previousLabel: string,
): string[] {
  if (cur.count === 0) return [t('{0} için bu dönemde yorum yok.', label)];
  const lines: string[] = [];
  const ratingDelta = prev && prev.count ? formatDelta(cur.avgRating, prev.avgRating, '', 1) : null;
  // Sentences avoid case suffixes after numbers ("%47'si", "7'si"): they depend on how the
  // number is read aloud and are easy to get wrong.
  lines.push(
    t('{0} yorum, ortalama puan {1}★', cur.count, cur.avgRating) +
      (ratingDelta ? ` (${previousLabel}: ${ratingDelta})` : '') +
      t('. Olumlu oran %{0}, olumsuz oran %{1}.', cur.positivePct, cur.negativePct),
  );
  if (cur.count < 5) {
    lines.push(t('Bu dönemde yalnızca {0} yorum var; oranlar ve değişimler tek tek yorumlardan kolayca etkilenir.', cur.count));
  }
  const top = insights.risks[0];
  if (top) {
    lines.push(
      t('En büyük sorun: {0} ({1} olumsuz yorum{2}).', top.topic, top.reviewCount, top.criticalCount ? t(', bunlardan {0} kritik', top.criticalCount) : ''),
    );
  }
  if (cur.negativeCount > 0) {
    if (cur.negativeReplyPct === null) {
      lines.push(t('Mağaza cevap oranı ölçülemiyor: App Store, geliştirici cevaplarını herkese açık kaynakta paylaşmıyor.'));
    } else {
      lines.push(t('Mağazada cevaplanan olumsuz yorum oranı: %{0}.', cur.negativeReplyPct));
    }
  }
  return lines;
}

function section(key: Platform, reviews: AnalyzedReview[], period: ReportPeriod): StoreSection {
  const scoped = reviews.filter((r) => r.platform === key);
  // A store "has reply data" if any of its reviews ever came with a reply.
  const replyStores: Platform[] = scoped.some((r) => r.reply_text) ? [key] : [];
  const current = scoped.filter((r) => inPeriod(r, period));
  const prevPeriod = previousPeriod(period);
  const previousList = prevPeriod ? scoped.filter((r) => inPeriod(r, prevPeriod)) : [];
  const previous = prevPeriod && previousList.length ? metrics(previousList, replyStores) : null;
  const cur = metrics(current, replyStores);
  const insights = computeOverviewInsights(current);
  return {
    key,
    label: STORE_LABEL[key],
    current: cur,
    previous,
    insights,
    latestVersion: latestVersion(current),
    praiseQuote: pickQuote(
      current.filter((r) => r.sentiment === 'POSITIVE' && r.rating >= 4),
      // Real praise beats a 5-star review that is mostly a feature request.
      (r) => (r.primary_category === 'PRAISE' ? 10 : 0) + r.rating,
    ),
    complaintQuote: pickQuote(
      current.filter(isNegative),
      (r) => (r.urgency_score || 0) * 10 - r.rating,
    ),
    summary: summarize(STORE_LABEL[key], cur, previous, insights, period.previousLabel || t('önceki dönem')),
  };
}

/** `reviews`: all reviews after the version filter, any date; the period picks the dates. */
export function buildExecutiveReport(reviews: AnalyzedReview[], period: ReportPeriod): ExecutiveReport {
  return {
    stores: { iOS: section('iOS', reviews, period), Android: section('Android', reviews, period) },
  };
}

/**
 * Calendar month "2026-12" as a report period compared with the month before. UTC bounds, like
 * the monthly report on the server (it buckets by the ISO date string), so both count the same.
 */
export function monthPeriod(month: string): ReportPeriod {
  const [y, m] = month.split('-').map(Number);
  const start = Date.UTC(y, m - 1, 1);
  const end = Date.UTC(y, m, 1) - 1;
  const prevStart = Date.UTC(y, m - 2, 1);
  return { start, end, previous: { start: prevStart, end: start - 1 }, previousLabel: t('önceki ay') };
}
