import type { AnalyzedReview, Platform, PrimaryCategory, ReviewStatus, UrgencyScore } from './types';
import { computeSemanticScore } from './semantic-search';
import { t } from './i18n';

export type InboxSort = 'newest' | 'urgent' | 'lowest';

export interface InboxFilterState {
  query: string;
  status: ReviewStatus | 'ALL';
  platforms: Platform[];
  categories: PrimaryCategory[];
  urgencies: UrgencyScore[];
  versions: string[];
  startDate: string;
  endDate: string;
  /** Reviews without a store reply yet. */
  unansweredOnly: boolean;
  sort: InboxSort;
}

export const EMPTY_FILTERS: InboxFilterState = {
  query: '',
  status: 'OPEN',
  platforms: [],
  categories: [],
  urgencies: [],
  versions: [],
  startDate: '',
  endDate: '',
  unansweredOnly: false,
  sort: 'newest',
};

export interface InboxView {
  id: string;
  label: string;
  description: string;
  apply: (base: InboxFilterState) => InboxFilterState;
}

/** Ready-made views: the questions people bring to the inbox most often. */
export const INBOX_VIEWS: InboxView[] = [
  {
    id: 'all',
    get label() { return t('Tümü'); },
    get description() { return t('Filtresiz, en yeni yorumlar'); },
    apply: (b) => ({ ...EMPTY_FILTERS, status: b.status }),
  },
  {
    id: 'critical',
    get label() { return t('Kritik'); },
    get description() { return t('Aciliyeti yüksek ve kritik yorumlar'); },
    apply: (b) => ({ ...EMPTY_FILTERS, status: b.status, urgencies: [5, 4], sort: 'urgent' }),
  },
  {
    id: 'bugs',
    get label() { return t('Hatalar'); },
    get description() { return t('Hata, çökme ve performans şikayetleri'); },
    apply: (b) => ({ ...EMPTY_FILTERS, status: b.status, categories: ['BUG_CRASH', 'PERFORMANCE'], sort: 'urgent' }),
  },
  {
    id: 'requests',
    get label() { return t('Talepler'); },
    get description() { return t('Yeni özellik istekleri'); },
    apply: (b) => ({ ...EMPTY_FILTERS, status: b.status, categories: ['FEATURE_REQUEST'] }),
  },
  {
    id: 'unanswered',
    get label() { return t('Cevapsız olumsuzlar'); },
    get description() { return t('3 yıldız ve altı, mağazada henüz cevap verilmemiş'); },
    apply: (b) => ({ ...EMPTY_FILTERS, status: b.status, unansweredOnly: true, sort: 'lowest' }),
  },
];

/** Which ready-made view the current filters equal, if any (status is shared by all views). */
export function matchingView(f: InboxFilterState): string | null {
  const view = INBOX_VIEWS.find((v) => sameFilters(v.apply(f), f));
  return view ? view.id : null;
}

function sameFilters(a: InboxFilterState, b: InboxFilterState) {
  const arr = (x: unknown[], y: unknown[]) => x.length === y.length && x.every((v) => y.includes(v));
  return (
    a.query === b.query &&
    a.status === b.status &&
    arr(a.platforms, b.platforms) &&
    arr(a.categories, b.categories) &&
    arr(a.urgencies, b.urgencies) &&
    arr(a.versions, b.versions) &&
    a.startDate === b.startDate &&
    a.endDate === b.endDate &&
    a.unansweredOnly === b.unansweredOnly &&
    a.sort === b.sort
  );
}

export function activeFilterCount(f: InboxFilterState) {
  return (
    f.platforms.length +
    f.categories.length +
    f.urgencies.length +
    f.versions.length +
    (f.startDate || f.endDate ? 1 : 0) +
    (f.unansweredOnly ? 1 : 0)
  );
}

function matchesText(r: AnalyzedReview, q: string) {
  const needle = q.toLocaleLowerCase('tr-TR');
  return [r.original_text, r.summary, r.user_name, r.pm_insight?.key_takeaway, r.dev_insight?.recommended_action]
    .some((t) => (t || '').toLocaleLowerCase('tr-TR').includes(needle));
}

/** Everything except status, so status tabs can show counts for the current filter set. */
export function filterIgnoringStatus(reviews: AnalyzedReview[], f: InboxFilterState): AnalyzedReview[] {
  const startTs = f.startDate ? new Date(f.startDate).getTime() : -Infinity;
  const endTs = f.endDate ? new Date(f.endDate).setHours(23, 59, 59, 999) : Infinity;
  const q = f.query.trim();

  return reviews.filter((r) => {
    if (f.platforms.length && !f.platforms.includes(r.platform)) return false;
    if (f.categories.length && !f.categories.includes(r.primary_category)) return false;
    if (f.urgencies.length && !f.urgencies.includes(r.urgency_score)) return false;
    if (f.versions.length && !f.versions.includes(r.app_version)) return false;
    if (f.unansweredOnly && (r.reply_text || r.rating > 3)) return false;
    if (r.date) {
      const ts = new Date(r.date).getTime();
      if (ts < startTs || ts > endTs) return false;
    }
    // Plain substring first (exact, predictable); semantic score catches synonyms and stems.
    if (q && !matchesText(r, q) && computeSemanticScore(q, r) <= 0) return false;
    return true;
  });
}

export function applyInboxFilters(reviews: AnalyzedReview[], f: InboxFilterState): AnalyzedReview[] {
  const list = filterIgnoringStatus(reviews, f).filter((r) => f.status === 'ALL' || (r.status || 'OPEN') === f.status);
  const q = f.query.trim();
  const time = (r: AnalyzedReview) => (r.date ? new Date(r.date).getTime() : 0);

  return [...list].sort((a, b) => {
    if (q) {
      const diff = computeSemanticScore(q, b) - computeSemanticScore(q, a);
      if (diff) return diff;
    }
    if (f.sort === 'urgent') {
      const diff = (b.urgency_score || 0) - (a.urgency_score || 0);
      if (diff) return diff;
    }
    if (f.sort === 'lowest') {
      const diff = a.rating - b.rating;
      if (diff) return diff;
    }
    return time(b) - time(a);
  });
}
