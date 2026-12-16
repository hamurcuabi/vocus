'use client';

import React, { useMemo } from 'react';
import { ArrowDownUp, Search, X } from 'lucide-react';
import type { AnalyzedReview, Platform, PrimaryCategory, UrgencyScore } from '@/lib/types';
import {
  CATEGORY_LABEL,
  CATEGORY_ORDER,
  CATEGORY_TONE,
  URGENCY_LABEL,
  versionLabel,
  isKnownVersion,
} from '@/lib/review-labels';
import {
  EMPTY_FILTERS,
  INBOX_VIEWS,
  activeFilterCount,
  matchingView,
  type InboxFilterState,
  type InboxSort,
} from '@/lib/inbox-filter';
import { MultiSelectFilter, Popover, FilterButton } from './filter-menu';
import { t } from '@/lib/i18n';

const SORT_LABEL: Record<InboxSort, string> = {
  get newest() { return t('En yeni'); },
  get urgent() { return t('En acil'); },
  get lowest() { return t('En düşük puan'); },
};

function countBy<T extends string | number>(reviews: AnalyzedReview[], key: (r: AnalyzedReview) => T) {
  const map = new Map<T, number>();
  reviews.forEach((r) => map.set(key(r), (map.get(key(r)) || 0) + 1));
  return map;
}

export function InboxFilters({
  reviews,
  filters,
  onChange,
  searchRef,
}: {
  /** All reviews of the project: option counts come from here. */
  reviews: AnalyzedReview[];
  filters: InboxFilterState;
  onChange: (next: InboxFilterState) => void;
  searchRef?: React.RefObject<HTMLInputElement | null>;
}) {
  const set = <K extends keyof InboxFilterState>(key: K, value: InboxFilterState[K]) => onChange({ ...filters, [key]: value });

  const options = useMemo(() => {
    const byPlatform = countBy(reviews, (r) => r.platform);
    const byCategory = countBy(reviews, (r) => r.primary_category);
    const byUrgency = countBy(reviews, (r) => r.urgency_score);
    const byVersion = countBy(reviews, (r) => r.app_version);
    return {
      platforms: (['iOS', 'Android'] as Platform[]).map((p) => ({
        value: p,
        label: p === 'iOS' ? t('App Store (iOS)') : t('Google Play (Android)'),
        count: byPlatform.get(p) || 0,
      })),
      categories: CATEGORY_ORDER.filter((c) => byCategory.get(c)).map((c) => ({
        value: c,
        label: CATEGORY_LABEL[c],
        count: byCategory.get(c) || 0,
        dot: CATEGORY_TONE[c].dot,
      })),
      urgencies: ([5, 4, 3, 2, 1] as UrgencyScore[]).map((u) => ({
        value: u,
        label: `${URGENCY_LABEL[u]} (${u}/5)`,
        count: byUrgency.get(u) || 0,
      })),
      versions: Array.from(byVersion.keys())
        .filter(isKnownVersion)
        .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
        .map((v) => ({ value: v, label: versionLabel(v), count: byVersion.get(v) || 0 })),
    };
  }, [reviews]);

  const currentView = matchingView(filters);
  const filterCount = activeFilterCount(filters);

  // Chips for every active filter value, each removable on its own.
  const chips: { key: string; label: string; remove: () => void }[] = [
    ...filters.platforms.map((p) => ({
      key: `p-${p}`,
      label: p,
      remove: () => set('platforms', filters.platforms.filter((x) => x !== p)),
    })),
    ...filters.categories.map((c) => ({
      key: `c-${c}`,
      label: CATEGORY_LABEL[c as PrimaryCategory],
      remove: () => set('categories', filters.categories.filter((x) => x !== c)),
    })),
    ...filters.urgencies.map((u) => ({
      key: `u-${u}`,
      label: t('Aciliyet: {0}', URGENCY_LABEL[u]),
      remove: () => set('urgencies', filters.urgencies.filter((x) => x !== u)),
    })),
    ...filters.versions.map((v) => ({
      key: `v-${v}`,
      label: versionLabel(v),
      remove: () => set('versions', filters.versions.filter((x) => x !== v)),
    })),
    ...(filters.startDate || filters.endDate
      ? [
          {
            key: 'date',
            label: `${filters.startDate || '…'} → ${filters.endDate || '…'}`,
            remove: () => onChange({ ...filters, startDate: '', endDate: '' }),
          },
        ]
      : []),
    ...(filters.unansweredOnly
      ? [{ key: 'unanswered', label: t('Cevapsız, 3★ ve altı'), remove: () => set('unansweredOnly', false) }]
      : []),
  ];

  return (
    <div className="space-y-3">
      {/* Ready-made views */}
      <div className="flex items-center gap-1.5 overflow-x-auto overflow-y-hidden pb-0.5 -mx-1 px-1" role="tablist" aria-label={t('Hazır görünümler')}>
        {INBOX_VIEWS.map((v) => {
          const active = currentView === v.id;
          return (
            <button
              key={v.id}
              type="button"
              role="tab"
              aria-selected={active}
              title={v.description}
              onClick={() => onChange(v.apply(filters))}
              className={`shrink-0 px-3 h-8 rounded-full text-sm transition-colors ${
                active
                  ? 'bg-slate-100 text-slate-900 font-semibold'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
              }`}
            >
              {v.label}
            </button>
          );
        })}
      </div>

      {/* Search + filter menus + sort */}
      <div className="flex flex-col lg:flex-row gap-2">
        <label className="relative flex-1 min-w-0">
          <span className="sr-only">{t('Yorumlarda ara')}</span>
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchRef}
            type="search"
            value={filters.query}
            onChange={(e) => set('query', e.target.value)}
            placeholder={t('Yorumlarda ara: “giriş yapamıyorum”, “kart gelmedi”…  ( / )')}
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-slate-900/70 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500/40"
          />
        </label>

        {/* Wraps instead of scrolling: a scroll container would clip the dropdowns. */}
        <div className="flex items-center gap-2 flex-wrap">
          <MultiSelectFilter label={t('Platform')} options={options.platforms} selected={filters.platforms} onChange={(v) => set('platforms', v)} />
          <MultiSelectFilter label={t('Kategori')} options={options.categories} selected={filters.categories} onChange={(v) => set('categories', v)} />
          <MultiSelectFilter label={t('Aciliyet')} options={options.urgencies} selected={filters.urgencies} onChange={(v) => set('urgencies', v)} />
          <MultiSelectFilter
            label={t('Sürüm')}
            options={options.versions}
            selected={filters.versions}
            onChange={(v) => set('versions', v)}
            emptyText={t('Sürüm bilgisi olan yorum yok')}
          />
          <Popover
            width="w-64"
            trigger={({ open, toggle }) => (
              <FilterButton label={t('Tarih')} count={filters.startDate || filters.endDate ? 1 : 0} open={open} onClick={toggle} />
            )}
          >
            {(close) => (
              <div className="p-1.5 space-y-2.5">
                <div className="grid grid-cols-3 gap-1">
                  {[7, 30, 90].map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => {
                        const start = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
                        onChange({ ...filters, startDate: start, endDate: '' });
                        close();
                      }}
                      className="px-2 py-1.5 rounded-lg text-xs text-slate-300 bg-slate-800/70 hover:bg-slate-800"
                    >
                      {t('Son')} {t('{0} gün', days)}
                    </button>
                  ))}
                </div>
                <label className="block text-xs text-slate-400">
                  {t('Başlangıç')}
                  <input
                    type="date"
                    value={filters.startDate}
                    onChange={(e) => set('startDate', e.target.value)}
                    className="mt-1 w-full h-8 px-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-slate-100"
                  />
                </label>
                <label className="block text-xs text-slate-400">
                  {t('Bitiş')}
                  <input
                    type="date"
                    value={filters.endDate}
                    onChange={(e) => set('endDate', e.target.value)}
                    className="mt-1 w-full h-8 px-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-slate-100"
                  />
                </label>
              </div>
            )}
          </Popover>

          <Popover
            align="right"
            width="w-44"
            trigger={({ open, toggle }) => (
              <button
                type="button"
                onClick={toggle}
                aria-expanded={open}
                aria-label={t('Sıralama: {0}', SORT_LABEL[filters.sort])}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm border border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700 hover:text-slate-100 whitespace-nowrap"
              >
                <ArrowDownUp className="w-3.5 h-3.5 opacity-70" />
                {SORT_LABEL[filters.sort]}
              </button>
            )}
          >
            {(close) =>
              (Object.keys(SORT_LABEL) as InboxSort[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    set('sort', s);
                    close();
                  }}
                  className={`w-full text-left px-2.5 py-2 rounded-lg text-sm hover:bg-slate-800 ${
                    filters.sort === s ? 'text-emerald-300 font-semibold' : 'text-slate-200'
                  }`}
                >
                  {SORT_LABEL[s]}
                </button>
              ))
            }
          </Popover>
        </div>
      </div>

      {filterCount > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap">
          {chips.map((c) => (
            <span
              key={c.key}
              className="inline-flex items-center gap-1 h-7 pl-2.5 pr-1 rounded-full text-xs bg-slate-800/80 text-slate-200 border border-slate-700/60"
            >
              {c.label}
              <button
                type="button"
                onClick={c.remove}
                aria-label={t('{0} filtresini kaldır', c.label)}
                className="p-0.5 rounded-full hover:bg-slate-700 text-slate-400 hover:text-slate-100"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={() => onChange({ ...EMPTY_FILTERS, status: filters.status, query: filters.query })}
            className="text-xs text-slate-400 hover:text-slate-100 px-2"
          >
            {t('Filtreleri temizle')}
          </button>
        </div>
      )}
    </div>
  );
}
