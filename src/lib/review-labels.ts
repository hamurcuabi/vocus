import type { PrimaryCategory, ReviewStatus, Sentiment, UrgencyScore, DevInsight } from './types';
import { t } from './i18n';

/**
 * Single source of user-facing names for review enums. Raw values (BUG_CRASH, PRAISE, ...) must
 * never reach the UI: render through these maps.
 */

export const CATEGORY_LABEL: Record<PrimaryCategory, string> = {
  get BUG_CRASH() { return t('Hata / Çökme'); },
  get FEATURE_REQUEST() { return t('Özellik talebi'); },
  get UX_UI_ISSUE() { return t('Kullanım / Arayüz'); },
  get PERFORMANCE() { return t('Performans'); },
  get PAYMENT_SUBSCRIPTION() { return t('Ödeme / Abonelik'); },
  get PRAISE() { return t('Memnuniyet'); },
  get SPAM_IRRELEVANT() { return t('Alakasız'); },
};

/** Tailwind classes for a category dot / chip, dark-first (the light theme flips them). */
export const CATEGORY_TONE: Record<PrimaryCategory, { dot: string; chip: string }> = {
  BUG_CRASH: { dot: 'bg-rose-400', chip: 'bg-rose-500/10 text-rose-300 border-rose-500/25' },
  FEATURE_REQUEST: { dot: 'bg-amber-400', chip: 'bg-amber-500/10 text-amber-300 border-amber-500/25' },
  UX_UI_ISSUE: { dot: 'bg-violet-400', chip: 'bg-violet-500/10 text-violet-300 border-violet-500/25' },
  PERFORMANCE: { dot: 'bg-cyan-400', chip: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/25' },
  PAYMENT_SUBSCRIPTION: { dot: 'bg-blue-400', chip: 'bg-blue-500/10 text-blue-300 border-blue-500/25' },
  PRAISE: { dot: 'bg-emerald-400', chip: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25' },
  SPAM_IRRELEVANT: { dot: 'bg-slate-500', chip: 'bg-slate-800 text-slate-400 border-slate-700' },
};

export const CATEGORY_ORDER: PrimaryCategory[] = [
  'BUG_CRASH',
  'PERFORMANCE',
  'UX_UI_ISSUE',
  'PAYMENT_SUBSCRIPTION',
  'FEATURE_REQUEST',
  'PRAISE',
  'SPAM_IRRELEVANT',
];

export const STATUS_LABEL: Record<ReviewStatus, string> = {
  get OPEN() { return t('Açık'); },
  get REVIEWED() { return t('İncelendi'); },
  get SOLVED() { return t('Çözüldü'); },
  get IGNORED() { return t('Yok sayıldı'); },
};

export const STATUS_ORDER: ReviewStatus[] = ['OPEN', 'REVIEWED', 'SOLVED', 'IGNORED'];

export const URGENCY_LABEL: Record<UrgencyScore, string> = {
  get 5() { return t('Kritik'); },
  get 4() { return t('Yüksek'); },
  get 3() { return t('Orta'); },
  get 2() { return t('Düşük'); },
  get 1() { return t('Bilgi'); },
};

export const URGENCY_TONE: Record<UrgencyScore, string> = {
  5: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  4: 'bg-orange-500/10 text-orange-300 border-orange-500/25',
  3: 'bg-amber-500/10 text-amber-300 border-amber-500/25',
  2: 'bg-slate-800 text-slate-300 border-slate-700',
  1: 'bg-slate-800/60 text-slate-400 border-slate-700/60',
};

export const SENTIMENT_LABEL: Record<Sentiment, string> = {
  get POSITIVE() { return t('Olumlu'); },
  get NEUTRAL() { return t('Nötr'); },
  get NEGATIVE() { return t('Olumsuz'); },
};

export const ISSUE_TYPE_LABEL: Record<DevInsight['issue_type'], string> = {
  get Crash() { return t('Çökme'); },
  get 'Functional Bug'() { return t('İşlevsel hata'); },
  get 'Visual Bug'() { return t('Görsel hata'); },
  get Performance() { return t('Performans'); },
  get None() { return t('Teknik sorun yok'); },
};

export function categoryLabel(cat?: string): string {
  return (cat && CATEGORY_LABEL[cat as PrimaryCategory]) || t('Sınıflandırılmadı');
}

export function urgencyLabel(score?: number): string {
  return (score && URGENCY_LABEL[score as UrgencyScore]) || '—';
}

/** "unknown" / empty versions are shown as "Sürüm yok" instead of "vunknown". */
export function versionLabel(version?: string): string {
  if (!version || version === 'unknown') return t('Sürüm yok');
  return version.startsWith('v') ? version : `v${version}`;
}

export function isKnownVersion(version?: string): version is string {
  return !!version && version !== 'unknown';
}
