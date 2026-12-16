'use client';

import React, { useEffect, useRef } from 'react';
import { Loader2, MessageCircleReply } from 'lucide-react';
import { AppStoreIcon, GooglePlayIcon } from '@/components/ui/store-icons';
import type { AnalyzedReview } from '@/lib/types';
import { CATEGORY_TONE, categoryLabel, urgencyLabel } from '@/lib/review-labels';
import { locale, t } from '@/lib/i18n';

function Stars({ rating }: { rating: number }) {
  return (
    <span className="text-[11px] tracking-tight" aria-label={t('{0} yıldız', rating)}>
      <span className="text-amber-400">{'★'.repeat(rating)}</span>
      <span className="text-slate-700">{'★'.repeat(Math.max(0, 5 - rating))}</span>
    </span>
  );
}

function dayKey(date?: string) {
  if (!date) return t('Tarihsiz');
  const d = new Date(date);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86400000);
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (same(d, today)) return t('Bugün');
  if (same(d, yesterday)) return t('Dün');
  return d.toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
}

function ReviewRow({
  review,
  selected,
  onSelect,
}: {
  review: AnalyzedReview;
  selected: boolean;
  onSelect: () => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const analyzed = review.is_analyzed && review.analysis_status !== 'PENDING';
  const tone = CATEGORY_TONE[review.primary_category];
  const urgent = (review.urgency_score || 0) >= 4;

  // Keep the keyboard-selected row visible.
  useEffect(() => {
    if (selected) ref.current?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  return (
    <button
      ref={ref}
      type="button"
      onClick={onSelect}
      aria-current={selected ? 'true' : undefined}
      className={`w-full text-left px-4 py-3 border-l-2 transition-colors ${
        selected
          ? 'bg-slate-800/70 border-emerald-400'
          : 'border-transparent hover:bg-slate-800/35'
      }`}
    >
      <div className="flex items-center gap-2 text-xs text-slate-400">
        {review.platform === 'iOS' ? (
          <AppStoreIcon className="w-3.5 h-3.5 shrink-0" aria-label="iOS" />
        ) : (
          <GooglePlayIcon className="w-3.5 h-3.5 shrink-0" aria-label="Android" />
        )}
        <Stars rating={review.rating} />
        <span className="truncate text-slate-300 font-medium">{review.user_name || t('Kullanıcı')}</span>
        <span className="ml-auto flex items-center gap-1.5 shrink-0">
          {review.reply_text && <MessageCircleReply className="w-3.5 h-3.5 text-cyan-400" aria-label={t('Mağazada cevaplandı')} />}
        </span>
      </div>

      <p className={`mt-1.5 text-sm leading-snug line-clamp-2 ${selected ? 'text-slate-50' : 'text-slate-200'}`}>
        {analyzed && review.summary ? review.summary : review.original_text || review.summary}
      </p>

      <div className="mt-2 flex items-center gap-1.5 flex-wrap">
        {analyzed ? (
          <>
            <span className={`inline-flex items-center gap-1 h-5 px-1.5 rounded text-[11px] border ${tone?.chip || ''}`}>
              {categoryLabel(review.primary_category)}
            </span>
            {urgent && (
              <span className="inline-flex items-center h-5 px-1.5 rounded text-[11px] font-semibold border bg-rose-500/10 text-rose-300 border-rose-500/25">
                {urgencyLabel(review.urgency_score)}
              </span>
            )}
          </>
        ) : (
          <span className="inline-flex items-center gap-1 text-[11px] text-amber-300">
            <Loader2 className="w-3 h-3 animate-spin" /> {t('Analiz bekliyor')}
          </span>
        )}
      </div>
    </button>
  );
}

/** Compact, date-grouped list. Selection is controlled by the page (keyboard + click). */
export function ReviewList({
  reviews,
  selectedId,
  onSelect,
  groupByDay = true,
}: {
  reviews: AnalyzedReview[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Day headers only make sense when the list is in date order. */
  groupByDay?: boolean;
}) {
  const groups: { key: string; items: AnalyzedReview[] }[] = [];
  reviews.forEach((r) => {
    const key = groupByDay ? dayKey(r.date) : '';
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(r);
    else groups.push({ key, items: [r] });
  });

  return (
    <div role="list" aria-label={t('Yorumlar')}>
      {groups.map((g) => (
        <section key={`${g.key}-${g.items[0].review_id}`} aria-label={g.key}>
          {g.key && (
          <h3 className="sticky top-0 z-10 px-4 py-1.5 text-[11px] font-semibold text-slate-500 bg-slate-950/90 backdrop-blur border-b border-slate-800/60">
            {g.key}
          </h3>
          )}
          <div className="divide-y divide-slate-800/60">
            {g.items.map((r) => (
              <div role="listitem" key={r.review_id}>
                <ReviewRow review={r} selected={r.review_id === selectedId} onSelect={() => onSelect(r.review_id)} />
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
