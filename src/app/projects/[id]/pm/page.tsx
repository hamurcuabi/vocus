'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ChevronDown, Lightbulb, Loader2, MessageSquareQuote, Sparkles, ThumbsUp, TriangleAlert } from 'lucide-react';
import { useOnReviewsChanged } from '@/components/shell/refresh-status';
import type { AnalyzedReview } from '@/lib/types';
import { clusterReviews, neutralTopicName } from '@/lib/clustering';
import { PageHeader } from '@/components/shell/page-header';
import { SavedOpinions, useDeepDives } from '@/components/expert-opinions';
import { PMDeepDiveModal } from '@/components/pm-deep-dive-modal';
import { percent, t } from '@/lib/i18n';

type Tab = 'problems' | 'requests' | 'praise';

interface Topic {
  id: string;
  title: string;
  description: string;
  reviews: AnalyzedReview[];
  criticalCount: number;
  avgRating: number;
  action?: string;
}

interface RequestGroup {
  key: string;
  text: string;
  reviews: AnalyzedReview[];
}

const isNegative = (r: AnalyzedReview) => r.sentiment === 'NEGATIVE' || r.rating <= 2;

function avg(list: AnalyzedReview[]) {
  return list.length ? list.reduce((s, r) => s + r.rating, 0) / list.length : 0;
}

/** Similar requests from different reviews are grouped by their first words. */
function groupRequests(reviews: AnalyzedReview[]): RequestGroup[] {
  const map = new Map<string, RequestGroup>();
  reviews
    .filter((r) => r.primary_category === 'FEATURE_REQUEST' && r.pm_insight?.feature_opportunity?.trim())
    .forEach((r) => {
      const text = r.pm_insight.feature_opportunity!.trim();
      const key = text.toLocaleLowerCase('tr-TR').split(/\s+/).slice(0, 4).join(' ');
      const g = map.get(key);
      if (g) g.reviews.push(r);
      else map.set(key, { key, text, reviews: [r] });
    });
  return Array.from(map.values()).sort((a, b) => b.reviews.length - a.reviews.length);
}

function inboxLink(projectId: string, reviewId: string) {
  return `/projects/${projectId}?status=ALL&r=${encodeURIComponent(reviewId)}`;
}

function Quote({ review, projectId }: { review: AnalyzedReview; projectId: string }) {
  return (
    <Link
      href={inboxLink(projectId, review.review_id)}
      className="block rounded-lg px-3 py-2 hover:bg-slate-800/50 transition-colors group"
    >
      <p className="text-sm text-slate-300 leading-relaxed line-clamp-2 print:line-clamp-none">&ldquo;{review.original_text || review.summary}&rdquo;</p>
      <p className="mt-1 text-xs text-slate-500">
        <span className="text-amber-400">{'★'.repeat(review.rating)}</span> · {review.platform} · {review.user_name || t('Kullanıcı')}
        <span className="ml-2 text-emerald-400 opacity-0 group-hover:opacity-100 transition-opacity">{t('Yorumlarda aç →')}</span>
      </p>
    </Link>
  );
}

function TopicCard({
  topic,
  total,
  projectId,
  tone,
}: {
  topic: Topic;
  total: number;
  projectId: string;
  tone: 'problem' | 'praise';
}) {
  const [open, setOpen] = useState(false);
  const share = total ? Math.round((topic.reviews.length / total) * 100) : 0;
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/50">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full text-left p-5 flex items-start gap-4"
      >
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-base font-semibold text-slate-100">{topic.title}</h3>
            {tone === 'problem' && topic.criticalCount > 0 && (
              <span className="text-xs px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-300 border border-rose-500/25">
                {t('{0} kritik', topic.criticalCount)}
              </span>
            )}
          </div>
          <p className="text-sm text-slate-400">{topic.description}</p>
          <div className="flex items-center gap-4 text-xs text-slate-400 flex-wrap">
            <span>
              <strong className="text-slate-200 tabular-nums">{topic.reviews.length}</strong> {t('yorum')}
            </span>
            <span>
              {t('Ortalama')} <strong className="text-slate-200 tabular-nums">{topic.avgRating.toFixed(1)}★</strong>
            </span>
            <span className="flex items-center gap-2 flex-1 min-w-[8rem] max-w-[12rem]">
              <span className="h-1.5 flex-1 rounded-full bg-slate-800 overflow-hidden">
                <span
                  className={`block h-full rounded-full ${tone === 'problem' ? 'bg-rose-400' : 'bg-emerald-400'}`}
                  style={{ width: `${Math.max(share, 3)}%` }}
                />
              </span>
              {percent(share)}
            </span>
          </div>
          {tone === 'problem' && topic.action && (
            <p className="text-sm text-slate-300 border-l-2 border-emerald-500/50 pl-3">
              <span className="text-slate-500">{t('Önerilen aksiyon:')} </span>
              {topic.action}
            </p>
          )}
        </div>
        <ChevronDown className={`w-5 h-5 text-slate-500 shrink-0 mt-1 transition-transform print:hidden ${open ? 'rotate-180' : ''}`} />
      </button>

      {/* Screen: up to 6 when expanded. Paper: always the 3 most urgent, independent of UI state. */}
      <div className={`px-2 pb-3 border-t border-slate-800/80 pt-2 ${open ? '' : 'hidden print:block'}`}>
        {topic.reviews.slice(0, 6).map((r, idx) => (
          <div key={r.review_id} className={idx >= 3 ? 'print:hidden' : ''}>
            <Quote review={r} projectId={projectId} />
          </div>
        ))}
        {topic.reviews.length > 6 && (
          <p className="px-3 pt-1 text-xs text-slate-500 print:hidden">{t('ve')} {t('{0} yorum daha', topic.reviews.length - 6)}</p>
        )}
        {topic.reviews.length > 3 && (
          <p className="hidden print:block px-3 pt-1 text-xs text-slate-500">{t('ve')} {t('{0} yorum daha', topic.reviews.length - 3)}</p>
        )}
      </div>
    </div>
  );
}

export default function InsightsPage() {
  const params = useParams();
  const projectId = params.id as string;
  const [reviews, setReviews] = useState<AnalyzedReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('problems');
  const [deepDive, setDeepDive] = useState<AnalyzedReview | null>(null);
  const { dives, add: addDive } = useDeepDives(projectId);

  const [version, setVersion] = useState(0);
  useOnReviewsChanged(() => setVersion((v) => v + 1));

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/projects/${projectId}/reviews`)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        setReviews((data.reviews || []).filter((r: AnalyzedReview) => r.is_analyzed !== false));
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, version]);

  const { problems, praise, requests, negativeCount, positiveCount } = useMemo(() => {
    const negatives = reviews.filter(isNegative);
    const positives = reviews.filter((r) => r.sentiment === 'POSITIVE');

    const toTopics = (list: AnalyzedReview[], withAction: boolean, neutral = false): Topic[] =>
      clusterReviews(list)
        .filter((c) => c.reviews.length > 0)
        .map((c) => {
          const sorted = [...c.reviews].sort((a, b) => (b.urgency_score || 0) - (a.urgency_score || 0));
          return {
            id: c.id,
            title: neutral ? neutralTopicName(c) : c.topic,
            description: c.description,
            reviews: sorted,
            criticalCount: c.criticalCount,
            avgRating: avg(c.reviews),
            action: withAction ? sorted[0]?.dev_insight?.recommended_action : undefined,
          };
        });

    return {
      problems: toTopics(negatives, true)
        .filter((t) => t.id !== 'positive_praise')
        .sort((a, b) => b.criticalCount - a.criticalCount || b.reviews.length - a.reviews.length)
        // The catch-all bucket goes last: it is not a topic anyone can act on.
        .sort((a, b) => Number(a.id === 'other_general') - Number(b.id === 'other_general')),
      praise: toTopics(positives, false, true).filter((t) => t.id !== 'crash_freeze').sort((a, b) => b.reviews.length - a.reviews.length),
      requests: groupRequests(reviews),
      negativeCount: negatives.length,
      positiveCount: positives.length,
    };
  }, [reviews]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh] text-sm text-slate-400 gap-2">
        <Loader2 className="w-4 h-4 animate-spin" /> {t('İçgörüler hazırlanıyor…')}
      </div>
    );
  }

  const requestReviewCount = requests.reduce((s, g) => s + g.reviews.length, 0);
  const tabs: { id: Tab; label: string; count: number; icon: React.ReactNode }[] = [
    { id: 'problems', label: t('Sorunlar'), count: problems.length, icon: <TriangleAlert className="w-4 h-4" /> },
    { id: 'requests', label: t('Talepler'), count: requests.length, icon: <Lightbulb className="w-4 h-4" /> },
    { id: 'praise', label: t('Övgüler'), count: praise.length, icon: <ThumbsUp className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('İçgörüler')}
        description={t('Yorumlar konu konu gruplandı: kullanıcıyı ne kaybettiriyor, ne istiyor, neyi seviyor.')}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
          <p className="text-xs text-slate-400">{t('Olumsuz yorum')}</p>
          <p className="mt-1 text-2xl font-bold text-slate-100 tabular-nums">{negativeCount}</p>
          <p className="text-xs text-slate-500 mt-0.5">{t('{0} konuda toplandı', problems.length)}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
          <p className="text-xs text-slate-400">{t('Özellik talebi')}</p>
          <p className="mt-1 text-2xl font-bold text-slate-100 tabular-nums">{requestReviewCount}</p>
          <p className="text-xs text-slate-500 mt-0.5">{t('{0} farklı talep', requests.length)}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
          <p className="text-xs text-slate-400">{t('Olumlu yorum')}</p>
          <p className="mt-1 text-2xl font-bold text-slate-100 tabular-nums">{positiveCount}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {t('tüm yorumlara oranı %{0}', reviews.length ? Math.round((positiveCount / reviews.length) * 100) : 0)}
          </p>
        </div>
      </div>

      <div className="border-b border-slate-800/80 flex items-center gap-6" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`-mb-px py-2.5 inline-flex items-center gap-1.5 text-sm border-b-2 transition-colors ${
              tab === t.id ? 'border-emerald-400 text-slate-50 font-semibold' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {t.icon}
            {t.label}
            <span className="text-xs text-slate-500 tabular-nums">{t.count}</span>
          </button>
        ))}
      </div>

      {tab === 'problems' && (
        <div className="space-y-3" role="tabpanel">
          {problems.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">{t('Olumsuz yorum yok. Kullanıcıların şikayet ettiği bir konu görünmüyor.')}</p>
          ) : (
            problems.map((t) => <TopicCard key={t.id} topic={t} total={negativeCount} projectId={projectId} tone="problem" />)
          )}
        </div>
      )}

      {tab === 'requests' && (
        <div className="space-y-3" role="tabpanel">
          {requests.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">{t('Henüz yeni özellik isteyen yorum yok.')}</p>
          ) : (
            requests.map((g) => (
              <div key={g.key} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <p className="text-base font-medium text-slate-100 leading-snug">{g.text}</p>
                  <span className="shrink-0 text-xs px-2 py-1 rounded-lg bg-amber-500/10 text-amber-300 border border-amber-500/25">
                    {t('{0} yorum', g.reviews.length)}
                  </span>
                </div>
                <div className="-mx-3">
                  {g.reviews.slice(0, 3).map((r) => (
                    <Quote key={r.review_id} review={r} projectId={projectId} />
                  ))}
                </div>
                <SavedOpinions list={g.reviews.flatMap((r) => Object.values(dives[r.review_id] ?? {}))} />
                <button
                  type="button"
                  onClick={() => setDeepDive(g.reviews.find((r) => dives[r.review_id]) ?? g.reviews[0])}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/25"
                >
                  <Sparkles className="w-4 h-4" /> {g.reviews.some((r) => dives[r.review_id]) ? t('Başka uzmana sor') : t('Fikri derinleştir')}
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'praise' && (
        <div className="space-y-3" role="tabpanel">
          <p className="text-sm text-slate-400 flex items-center gap-2">
            <MessageSquareQuote className="w-4 h-4" /> {t('Mağaza sayfası, kampanya ve sunumlarda kullanılabilecek gerçek kullanıcı cümleleri.')}
          </p>
          {praise.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">{t('Henüz olumlu yorum yok.')}</p>
          ) : (
            praise.map((t) => <TopicCard key={t.id} topic={t} total={positiveCount} projectId={projectId} tone="praise" />)
          )}
        </div>
      )}

      <PMDeepDiveModal isOpen={!!deepDive} onClose={() => setDeepDive(null)} review={deepDive} projectId={projectId} dives={dives} onSaved={addDive} />
    </div>
  );
}
