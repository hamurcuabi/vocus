'use client';

import React, { useState } from 'react';
import {
  ArrowLeft,
  Lightbulb,
  Loader2,
  MessageCircleReply,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { AppStoreIcon, GooglePlayIcon } from '@/components/ui/store-icons';
import type { AnalyzedReview, ReviewStatus } from '@/lib/types';
import {
  CATEGORY_TONE,
  ISSUE_TYPE_LABEL,
  STATUS_LABEL,
  STATUS_ORDER,
  URGENCY_TONE,
  categoryLabel,
  urgencyLabel,
  versionLabel,
} from '@/lib/review-labels';
import { formatDate, formatFeatureSet } from '@/lib/utils';
import { ReplyAssistant } from './reply-assistant';
import { SavedOpinions, useDeepDives } from '../expert-opinions';
import { PMDeepDiveModal } from '../pm-deep-dive-modal';
import { t } from '@/lib/i18n';

type Tab = 'reply' | 'product' | 'tech';

const STATUS_KEY: Record<ReviewStatus, string> = { OPEN: 'o', REVIEWED: 'i', SOLVED: 'e', IGNORED: 'x' };

export function ReviewDetail({
  review,
  projectId,
  onStatusChange,
  onBack,
}: {
  review: AnalyzedReview;
  projectId: string;
  onStatusChange: (id: string, status: ReviewStatus) => void;
  /** Shown on mobile, where the detail covers the list. */
  onBack?: () => void;
}) {
  const [tab, setTab] = useState<Tab>('reply');
  const [deepDiveOpen, setDeepDiveOpen] = useState(false);
  const { dives, add: addDive } = useDeepDives(projectId);
  const opinions = Object.values(dives[review.review_id] ?? {});
  const status = review.status || 'OPEN';
  const analyzed = review.is_analyzed && review.analysis_status !== 'PENDING';

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'reply', label: t('Cevapla'), icon: <MessageCircleReply className="w-4 h-4" /> },
    { id: 'product', label: t('Ürün'), icon: <Lightbulb className="w-4 h-4" /> },
    { id: 'tech', label: t('Teknik'), icon: <Wrench className="w-4 h-4" /> },
  ];

  return (
    <article className="flex flex-col h-full" aria-label={t('Yorum detayı')}>
      {/* Header: who, where, when + workflow status */}
      <header className="px-5 py-4 border-b border-slate-800/80 space-y-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="lg:hidden inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-slate-100 -ml-1"
          >
            <ArrowLeft className="w-4 h-4" /> {t('Yorumlar')}
          </button>
        )}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm">
              <span className="font-semibold text-slate-100 truncate">{review.user_name || t('Kullanıcı')}</span>
              <span className="text-amber-400 text-xs" aria-label={t('{0} yıldız', review.rating)}>
                {'★'.repeat(review.rating)}
                <span className="text-slate-700">{'★'.repeat(Math.max(0, 5 - review.rating))}</span>
              </span>
            </div>
            <div className="mt-1 flex items-center gap-2 text-xs text-slate-400 flex-wrap">
              <span className="inline-flex items-center gap-1">
                {review.platform === 'iOS' ? <AppStoreIcon className="w-3.5 h-3.5" /> : <GooglePlayIcon className="w-3.5 h-3.5" />}
                {review.platform === 'iOS' ? 'App Store' : 'Google Play'}
              </span>
              <span>·</span>
              <span>{versionLabel(review.app_version)}</span>
              <span>·</span>
              <span>{formatDate(review.date)}</span>
              {review.is_edited && (
                <>
                  <span>·</span>
                  <span className="text-amber-300">{t('Kullanıcı yorumu güncelledi')}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-900 border border-slate-800 w-fit" role="radiogroup" aria-label={t('Durum')}>
          {STATUS_ORDER.map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={status === s}
              onClick={() => onStatusChange(review.review_id, s)}
              title={`${STATUS_LABEL[s]} (${STATUS_KEY[s].toUpperCase()})`}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                status === s
                  ? s === 'SOLVED'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : s === 'IGNORED'
                      ? 'bg-slate-700 text-slate-200'
                      : s === 'REVIEWED'
                        ? 'bg-cyan-500/20 text-cyan-300'
                        : 'bg-amber-500/20 text-amber-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {STATUS_LABEL[s]}
            </button>
          ))}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto">
        {/* The review itself */}
        <section className="px-5 py-4 space-y-3">
          <p className="text-[15px] leading-relaxed text-slate-100 whitespace-pre-line">
            {review.original_text || review.summary}
          </p>

          {review.reply_text && (
            <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-3">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                <span className="inline-flex items-center gap-1.5 text-cyan-300 font-medium">
                  <MessageCircleReply className="w-3.5 h-3.5" /> {t('Mağazadaki cevabınız')}
                </span>
                {review.reply_date && <span>{formatDate(review.reply_date)}</span>}
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">{review.reply_text}</p>
            </div>
          )}

          {/* AI reading */}
          {analyzed ? (
            <div className="rounded-xl border border-slate-800 p-3 space-y-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className={`inline-flex items-center h-6 px-2 rounded-md text-xs border ${CATEGORY_TONE[review.primary_category]?.chip || ''}`}>
                  {categoryLabel(review.primary_category)}
                </span>
                <span className={`inline-flex items-center h-6 px-2 rounded-md text-xs border ${URGENCY_TONE[review.urgency_score] || ''}`}>
                  {t('Aciliyet:')} {urgencyLabel(review.urgency_score)}
                </span>
              </div>
              {review.summary && (
                <p className="text-sm text-slate-300 leading-relaxed">
                  <Sparkles className="inline w-3.5 h-3.5 text-emerald-400 mr-1 -mt-0.5" />
                  {review.summary}
                </p>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-800 p-3 text-sm text-slate-400 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-amber-400" /> {t('AI analizi bekleniyor. Kategori, aciliyet ve öneriler birazdan burada.')}
            </div>
          )}
        </section>

        {/* Action tabs */}
        <section className="border-t border-slate-800/80">
          <div className="px-5 flex items-center gap-5 border-b border-slate-800/80" role="tablist">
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
              </button>
            ))}
          </div>

          <div className="px-5 py-4" role="tabpanel">
            {tab === 'reply' && (
              <ReplyAssistant
                key={review.review_id}
                review={review}
                projectId={projectId}
                onPublished={() => onStatusChange(review.review_id, 'SOLVED')}
              />
            )}

            {tab === 'product' &&
              (analyzed ? (
                <div className="space-y-4">
                  <div>
                    <h4 className="text-xs font-semibold text-slate-500 mb-1">{t('Ne anlatıyor')}</h4>
                    <p className="text-sm text-slate-200 leading-relaxed">{review.pm_insight?.key_takeaway || review.summary}</p>
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-slate-500 mb-1">{t('Ürün fırsatı')}</h4>
                    {review.pm_insight?.feature_opportunity ? (
                      <p className="text-sm text-slate-200 leading-relaxed">{review.pm_insight.feature_opportunity}</p>
                    ) : (
                      <p className="text-sm text-slate-500">{t('Bu yorumda doğrudan bir ürün talebi yok.')}</p>
                    )}
                  </div>
                  <SavedOpinions list={opinions} />
                  <button
                    type="button"
                    onClick={() => setDeepDiveOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/25"
                  >
                    <Sparkles className="w-4 h-4" /> {opinions.length > 0 ? t('Başka uzmana sor') : t('Uzman görüşü al')}
                  </button>
                </div>
              ) : (
                <p className="text-sm text-slate-500">{t('Analiz tamamlanınca ürün çıkarımı burada görünecek.')}</p>
              ))}

            {tab === 'tech' &&
              (analyzed ? (
                <div className="space-y-4">
                  <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-2.5 text-sm">
                    <dt className="text-slate-500">{t('Sorun tipi')}</dt>
                    <dd className="text-slate-200">{ISSUE_TYPE_LABEL[review.dev_insight.issue_type] || review.dev_insight.issue_type}</dd>
                    <dt className="text-slate-500">{t('Ürün alanı')}</dt>
                    <dd className="text-slate-200">{formatFeatureSet(review.dev_insight.suspected_component)}</dd>
                    {review.dev_insight.reproduction_hint && (
                      <>
                        <dt className="text-slate-500">{t('Nasıl tetiklenir')}</dt>
                        <dd className="text-slate-300 leading-relaxed">{review.dev_insight.reproduction_hint}</dd>
                      </>
                    )}
                    {review.dev_insight.recommended_action && (
                      <>
                        <dt className="text-slate-500">{t('Öneri')}</dt>
                        <dd className="text-slate-200 leading-relaxed">{review.dev_insight.recommended_action}</dd>
                      </>
                    )}
                  </dl>
                </div>
              ) : (
                <p className="text-sm text-slate-500">{t('Analiz tamamlanınca teknik değerlendirme burada görünecek.')}</p>
              ))}
          </div>
        </section>
      </div>

      <PMDeepDiveModal isOpen={deepDiveOpen} onClose={() => setDeepDiveOpen(false)} review={review} projectId={projectId} dives={dives} onSaved={addDive} />
    </article>
  );
}
