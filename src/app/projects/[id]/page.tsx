'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { Cpu, Inbox, Loader2, RefreshCw, SearchX } from 'lucide-react';
import type { AnalyzedReview, ReviewStatus } from '@/lib/types';
import { STATUS_LABEL, STATUS_ORDER } from '@/lib/review-labels';
import {
  EMPTY_FILTERS,
  INBOX_VIEWS,
  applyInboxFilters,
  filterIgnoringStatus,
  type InboxFilterState,
} from '@/lib/inbox-filter';
import { InboxFilters } from '@/components/inbox/inbox-filters';
import { ReviewList } from '@/components/inbox/review-list';
import { ShortcutsHelp } from '@/components/inbox/shortcuts-help';
import { ReviewDetail } from '@/components/inbox/review-detail';
import { useToast } from '@/components/toast-provider';
import { errorMessage } from '@/lib/utils';
import { t } from '@/lib/i18n';

const STATUS_SHORTCUTS: Record<string, ReviewStatus> = { o: 'OPEN', i: 'REVIEWED', e: 'SOLVED', x: 'IGNORED' };

interface InboxData {
  reviews: AnalyzedReview[];
}

async function fetchInbox(projectId: string): Promise<InboxData> {
  try {
    const res = await fetch(`/api/projects/${projectId}/reviews`);
    const data = await res.json();
    return { reviews: data.reviews || [] };
  } catch (err) {
    console.error('Fetch project reviews error:', err);
    return { reviews: [] };
  }
}

/** Deep links: ?view=critical opens a ready-made view, ?status=ALL a status tab, ?q= a search. */
function filtersFromUrl(): InboxFilterState {
  if (typeof window === 'undefined') return EMPTY_FILTERS;
  const qs = new URLSearchParams(window.location.search);
  let f = EMPTY_FILTERS;
  const view = INBOX_VIEWS.find((v) => v.id === qs.get('view'));
  if (view) f = view.apply(f);
  const status = qs.get('status') as ReviewStatus | 'ALL' | null;
  if (status && (status === 'ALL' || STATUS_ORDER.includes(status))) f = { ...f, status };
  const q = qs.get('q');
  if (q) f = { ...f, query: q };
  return f;
}

function isTypingTarget(el: EventTarget | null) {
  const node = el as HTMLElement | null;
  if (!node) return false;
  return node.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(node.tagName);
}

export default function InboxPage() {
  const params = useParams();
  const projectId = params.id as string;
  const { showError, showSuccess } = useToast();

  const [reviews, setReviews] = useState<AnalyzedReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<InboxFilterState>(filtersFromUrl);
  // The id the user picked plus its position: when that review leaves the list (e.g. marked
  // solved while viewing "Açık"), the review that moved into its position is shown instead.
  const [selection, setSelection] = useState<{ id: string | null; index: number }>(() => ({
    id: typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('r'),
    index: 0,
  }));
  /** Mobile only: the detail panel covers the list while a review is open. */
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  // Fetch + analysis state
  const [isFetching, setIsFetching] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const applyList = useCallback(({ reviews: list }: InboxData) => {
    setReviews(list);
    setPendingCount(list.filter((r) => !r.is_analyzed || r.analysis_status === 'PENDING').length);
    setLoading(false);
  }, []);

  const loadData = useCallback(async () => {
    applyList(await fetchInbox(projectId));
  }, [projectId, applyList]);

  // A freshly added app (?onboarding=1 from the add-app wizard) starts fetching on its own.
  const startFetchRef = useRef<() => void>(() => {});
  useEffect(() => {
    let cancelled = false;
    fetchInbox(projectId).then((data) => {
      if (cancelled) return;
      applyList(data);
      const url = new URL(window.location.href);
      if (url.searchParams.get('onboarding') === '1') {
        url.searchParams.delete('onboarding');
        window.history.replaceState(null, '', url);
        if (data.reviews.length === 0) startFetchRef.current();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [projectId, applyList]);

  const visible = useMemo(() => applyInboxFilters(reviews, filters), [reviews, filters]);
  const statusCounts = useMemo(() => {
    const base = filterIgnoringStatus(reviews, filters);
    const counts: Record<string, number> = { ALL: base.length };
    STATUS_ORDER.forEach((s) => (counts[s] = base.filter((r) => (r.status || 'OPEN') === s).length));
    return counts;
  }, [reviews, filters]);

  const foundIndex = visible.findIndex((r) => r.review_id === selection.id);
  const selectedIndex = foundIndex >= 0 ? foundIndex : Math.min(selection.index, visible.length - 1);
  const selected = selectedIndex >= 0 ? visible[selectedIndex] : null;
  const select = useCallback(
    (index: number) => {
      const r = visible[index];
      if (r) setSelection({ id: r.review_id, index });
    },
    [visible],
  );

  // Reflect the open review in the URL so it can be shared.
  const selectedId = selected?.review_id;
  useEffect(() => {
    if (!selectedId) return;
    const url = new URL(window.location.href);
    url.searchParams.set('r', selectedId);
    window.history.replaceState(null, '', url);
  }, [selectedId]);

  const handleStatusChange = useCallback(
    async (reviewId: string, newStatus: ReviewStatus) => {
      const previous = reviews.find((r) => r.review_id === reviewId)?.status || 'OPEN';
      if (previous === newStatus) return;
      setReviews((prev) => prev.map((r) => (r.review_id === reviewId ? { ...r, status: newStatus } : r)));
      try {
        const res = await fetch(`/api/projects/${projectId}/reviews`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ review_id: reviewId, status: newStatus }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.error || t('Durum kaydedilemedi.'));
        showSuccess(t('{0} olarak işaretlendi', STATUS_LABEL[newStatus]), '');
      } catch (err) {
        setReviews((prev) => prev.map((r) => (r.review_id === reviewId ? { ...r, status: previous } : r)));
        showError(t('Durum güncellenemedi'), errorMessage(err));
      }
    },
    [projectId, reviews, showError, showSuccess],
  );

  // Analysis runs in 25-review batches until nothing is pending.
  const runAnalysis = useCallback(async () => {
    setIsAnalyzing(true);
    try {
      for (;;) {
        const res = await fetch(`/api/projects/${projectId}/analyze-batch`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ batchSize: 25 }),
        });
        const data = await res.json();
        if (!data.success) {
          showError(t('Analiz durdu'), data.error || t('Analiz sırasında bir hata oluştu.'));
          break;
        }
        setPendingCount(data.remainingPending);
        await loadData();
        if (data.completed || !data.remainingPending) break;
      }
    } catch (err) {
      showError(t('Analiz durdu'), errorMessage(err));
    } finally {
      setIsAnalyzing(false);
    }
  }, [projectId, loadData, showError]);

  const handleFetch = async () => {
    setIsFetching(true);
    setStatusMsg(t('Mağazalardan yeni yorumlar çekiliyor…'));
    try {
      const res = await fetch(`/api/projects/${projectId}/fetch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || t('Yorumlar çekilemedi.'));
      setStatusMsg(data.message || null);
      if (data.reviews) setReviews(data.reviews);
      else await loadData();
      // New reviews are analysed right away: nobody should have to press a second button.
      if (data.pendingCount > 0) {
        setPendingCount(data.pendingCount);
        runAnalysis();
      }
    } catch (err) {
      setStatusMsg(null);
      showError(t('Yorumlar çekilemedi'), errorMessage(err));
    } finally {
      setIsFetching(false);
    }
  };

  useEffect(() => {
    startFetchRef.current = handleFetch;
  });

  // Keyboard: j/k or arrows move, o/i/e/x set status, "/" focuses search, Esc closes mobile detail.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '/' && !isTypingTarget(e.target)) {
        e.preventDefault();
        searchRef.current?.focus();
        return;
      }
      if (isTypingTarget(e.target) || visible.length === 0) return;
      const idx = Math.max(0, selectedIndex);
      if (e.key === 'j' || e.key === 'ArrowDown') {
        e.preventDefault();
        select(Math.min(idx + 1, visible.length - 1));
      } else if (e.key === 'k' || e.key === 'ArrowUp') {
        e.preventDefault();
        select(Math.max(idx - 1, 0));
      } else if (STATUS_SHORTCUTS[e.key] && selected) {
        handleStatusChange(selected.review_id, STATUS_SHORTCUTS[e.key]);
      } else if (e.key === 'Escape') {
        setMobileDetailOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, selectedIndex, selected, select, handleStatusChange]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh] text-sm text-slate-400 gap-2">
        <Loader2 className="w-4 h-4 animate-spin" /> {t('Yorumlar yükleniyor…')}
      </div>
    );
  }

  const busy = isFetching || isAnalyzing;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-white">{t('Yorumlar')}</h1>
          <p className="text-sm text-slate-400 mt-1">
            {t('{0} yorum ·', reviews.length)} {t('{0} açık', statusCounts.OPEN ?? 0)}
            {pendingCount > 0 && t(' · {0} analiz bekliyor', pendingCount)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isAnalyzing ? (
            <span className="inline-flex items-center gap-2 h-9 px-3 rounded-lg text-sm text-amber-300 bg-amber-500/10 border border-amber-500/25">
              <Loader2 className="w-4 h-4 animate-spin" /> {t('Analiz ediliyor (')}{pendingCount})
            </span>
          ) : (
            pendingCount > 0 && (
              <button
                type="button"
                onClick={runAnalysis}
                disabled={busy}
                className="inline-flex items-center gap-2 h-9 px-3 rounded-lg text-sm font-medium bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-60"
              >
                <Cpu className="w-4 h-4" /> {t('{0} yorumu analiz et', pendingCount)}
              </button>
            )
          )}
          <button
            type="button"
            onClick={handleFetch}
            disabled={busy}
            className="inline-flex items-center gap-2 h-9 px-3 rounded-lg text-sm font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
            {isFetching ? t('Çekiliyor…') : t('Yeni yorumları çek')}
          </button>
        </div>
      </div>

      {statusMsg && !isFetching && (
        <div className="text-sm text-slate-300 flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-slate-900/70 border border-slate-800">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg(null)} className="text-xs text-slate-500 hover:text-slate-200">
            {t('Kapat')}
          </button>
        </div>
      )}

      {reviews.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 py-16 px-6 text-center space-y-3">
          <Inbox className="w-10 h-10 mx-auto text-slate-600" />
          <h2 className="text-lg font-semibold text-slate-100">{isFetching ? t('Yorumlar mağazalardan çekiliyor…') : t('Henüz yorum yok')}</h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            {t('App Store ve Google Play’deki yorumları çekin. Her yorum otomatik olarak sınıflandırılır, aciliyeti belirlenir ve cevap taslağı hazırlanabilir hale gelir.')}
          </p>
          <button
            type="button"
            onClick={handleFetch}
            disabled={busy}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} /> {t('Yorumları çek')}
          </button>
        </div>
      ) : (
        <>
          <InboxFilters reviews={reviews} filters={filters} onChange={setFilters} searchRef={searchRef} />

          <div className="rounded-2xl border border-slate-800/80 bg-slate-950/40 overflow-hidden lg:grid lg:grid-cols-[minmax(320px,400px)_1fr] lg:h-[calc(100vh-15rem)] lg:min-h-[520px]">
            {/* List pane */}
            <div className="flex flex-col min-h-0 lg:border-r border-slate-800/80">
              <div className="flex items-center gap-4 px-4 border-b border-slate-800/80 overflow-x-auto overflow-y-hidden" role="tablist" aria-label={t('Durum')}>
                {[...STATUS_ORDER, 'ALL' as const].map((s) => (
                  <button
                    key={s}
                    type="button"
                    role="tab"
                    aria-selected={filters.status === s}
                    onClick={() => setFilters({ ...filters, status: s })}
                    className={`-mb-px py-2.5 text-sm whitespace-nowrap border-b-2 transition-colors ${
                      filters.status === s ? 'border-emerald-400 text-slate-50 font-semibold' : 'border-transparent text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {s === 'ALL' ? t('Tümü') : STATUS_LABEL[s]}{' '}
                    <span className="text-xs text-slate-500 tabular-nums">{statusCounts[s] ?? 0}</span>
                  </button>
                ))}
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto">
                {visible.length === 0 ? (
                  <div className="py-14 px-6 text-center space-y-2">
                    <SearchX className="w-8 h-8 mx-auto text-slate-600" />
                    <p className="text-sm text-slate-300">{t('Bu filtrelere uyan yorum yok.')}</p>
                    <button
                      type="button"
                      onClick={() => setFilters({ ...EMPTY_FILTERS, status: 'ALL' })}
                      className="text-sm text-emerald-400 hover:text-emerald-300"
                    >
                      {t('Tüm yorumları göster')}
                    </button>
                  </div>
                ) : (
                  <ReviewList
                    reviews={visible}
                    groupByDay={filters.sort === 'newest' && !filters.query.trim()}
                    selectedId={selected?.review_id ?? null}
                    onSelect={(id) => {
                      select(visible.findIndex((r) => r.review_id === id));
                      setMobileDetailOpen(true);
                    }}
                  />
                )}
              </div>

              <div className="hidden lg:flex items-center px-2 py-1.5 border-t border-slate-800/80">
                <ShortcutsHelp />
              </div>
            </div>

            {/* Detail pane: side by side on desktop, full screen sheet on mobile */}
            <div
              className={`min-h-0 bg-slate-950 lg:bg-transparent ${
                mobileDetailOpen ? 'fixed inset-0 z-50 lg:static lg:z-auto' : 'hidden lg:block'
              }`}
            >
              {selected ? (
                <ReviewDetail
                  key={selected.review_id}
                  review={selected}
                  projectId={projectId}
                  onStatusChange={handleStatusChange}
                  onBack={() => setMobileDetailOpen(false)}
                />
              ) : (
                <div className="h-full flex items-center justify-center text-sm text-slate-500">{t('Bir yorum seçin')}</div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
