import React from 'react';
import type { Platform } from '@/lib/types';
import { formatDelta, type ExecutiveReport as Report, type StoreSection } from '@/lib/executive-report';
import { versionLabel } from '@/lib/review-labels';
import type { StoreListing, StorePage } from '@/lib/store-listing';
import { formatRating, formatRatingCount } from './store-ratings';
import { locale, percent, t } from '@/lib/i18n';

/**
 * Print-only executive report for Genel Bakış: page 1 summarises both stores, then one page
 * per store. Rendered with `hidden print:block`; the interactive screen view is not printed.
 * Classes are dark-first like the rest of the app; printing switches to the light palette.
 */

function Kpi({
  label,
  value,
  delta,
  comparison,
  goodWhenUp = true,
}: {
  label: string;
  value: string;
  delta: string | null;
  comparison: string;
  goodWhenUp?: boolean;
}) {
  const tone =
    !delta || delta === t('değişmedi')
      ? 'text-slate-500'
      : delta.startsWith('+') === goodWhenUp
        ? 'text-emerald-400'
        : 'text-rose-400';
  return (
    <div className="rounded-xl border border-slate-800 px-3 py-2.5">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className="text-xl font-bold text-white mt-0.5">{value}</div>
      {delta && <div className={`text-[11px] mt-0.5 ${tone}`}>{comparison}: {delta}</div>}
    </div>
  );
}

function KpiRow({ s, comparison }: { s: StoreSection; comparison: string }) {
  const p = s.previous && s.previous.count ? s.previous : undefined;
  return (
    <div className="space-y-1.5">
    <div className="grid grid-cols-4 gap-3">
      <Kpi label={t('Yorumların ortalaması')} value={`${s.current.avgRating}★`} delta={formatDelta(s.current.avgRating, p?.avgRating, '', 1)} comparison={comparison} />
      <Kpi label={t('Yorum sayısı')} value={String(s.current.count)} delta={formatDelta(s.current.count, p?.count)} comparison={comparison} />
      <Kpi label={t('Olumlu yorum')} value={percent(s.current.positivePct)} delta={formatDelta(s.current.positivePct, p?.positivePct, 'puan')} comparison={comparison} />
      <Kpi
        label={t('Kritik yorum')}
        value={String(s.current.criticalCount)}
        delta={formatDelta(s.current.criticalCount, p?.criticalCount)}
        comparison={comparison}
        goodWhenUp={false}
      />
    </div>
    {!p && <p className="text-[11px] text-slate-500">{t('{0} için veri olmadığından karşılaştırma yapılamadı.', comparison)}</p>}
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="text-sm font-semibold text-white border-b border-slate-800 pb-1.5 mb-2.5">{children}</h3>;
}

function Summary({ lines }: { lines: string[] }) {
  return (
    <ul className="space-y-1 text-[12px] text-slate-200 leading-relaxed list-disc pl-5">
      {lines.map((l) => (
        <li key={l}>{l}</li>
      ))}
    </ul>
  );
}

function IssuesTable({ s }: { s: StoreSection }) {
  const risks = s.insights.risks.slice(0, 3);
  if (risks.length === 0) return <p className="text-[13px] text-slate-400">{t('Bu dönemde öne çıkan bir sorun yok.')}</p>;
  return (
    <table className="w-full text-[11px] border-collapse">
      <thead>
        <tr className="text-left text-slate-400">
          <th className="font-medium py-1 pr-3 w-[30%]">{t('Konu')}</th>
          <th className="font-medium py-1 pr-3 whitespace-nowrap">{t('Olumsuz')}</th>
          <th className="font-medium py-1 pr-3 whitespace-nowrap">{t('Kritik')}</th>
          <th className="font-medium py-1">{t('Önerilen aksiyon')}</th>
        </tr>
      </thead>
      <tbody>
        {risks.map((r) => (
          <tr key={r.clusterId} className="border-t border-slate-800 align-top">
            <td className="py-1.5 pr-3 font-medium text-slate-100">{r.topic}</td>
            <td className="py-1.5 pr-3 tabular-nums text-slate-200">{r.reviewCount}</td>
            <td className="py-1.5 pr-3 tabular-nums text-slate-200">{r.criticalCount}</td>
            <td className="py-1.5 text-slate-300 leading-snug">{r.action || '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Quote({ label, text, meta }: { label: string; text?: string; meta?: string }) {
  if (!text) return null;
  return (
    <div className="rounded-xl border border-slate-800 px-3 py-2">
      <div className="text-[11px] text-slate-400 mb-1">{label}</div>
      <p className="text-[11px] text-slate-200 italic leading-relaxed">&ldquo;{text}&rdquo;</p>
      {meta && <div className="text-[11px] text-slate-500 mt-1">{meta}</div>}
    </div>
  );
}

function StorePage({
  s,
  header,
  comparison,
  first = false,
}: {
  s: StoreSection;
  header: React.ReactNode;
  comparison: string;
  first?: boolean;
}) {
  return (
    <section className={`${first ? '' : 'break-before-page'} space-y-4`}>
      {header}
      <h2 className="text-xl font-bold text-white">{s.label}</h2>
      {s.current.count === 0 ? (
        <p className="text-[13px] text-slate-400">{t('Bu mağaza için seçili dönemde yorum yok.')}</p>
      ) : (
        <>
          <KpiRow s={s} comparison={comparison} />
          <div>
            <SectionTitle>{t('Özet')}</SectionTitle>
            <Summary lines={s.summary} />
          </div>
          <div>
            <SectionTitle>{t('Öne çıkan sorunlar')}</SectionTitle>
            <IssuesTable s={s} />
          </div>
          <div className="grid grid-cols-2 gap-5">
            <div>
              <SectionTitle>{t('Kullanıcı talepleri')}</SectionTitle>
              {s.insights.requests.length ? (
                <ul className="space-y-1.5 text-[12px] text-slate-200 leading-snug list-disc pl-4">
                  {s.insights.requests.slice(0, 3).map((r) => (
                    <li key={r.text}>
                      {r.text}
                      {r.count > 1 && <span className="text-slate-500"> ({t('{0} yorum)', r.count)}</span>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[12px] text-slate-400">{t('Yeni özellik isteyen yorum yok.')}</p>
              )}
            </div>
            <div>
              <SectionTitle>{t('Övülen alanlar')}</SectionTitle>
              {s.insights.strengths.length ? (
                <ul className="space-y-1.5 text-[12px] text-slate-200 list-disc pl-4">
                  {s.insights.strengths.map((st) => (
                    <li key={st.topic}>
                      {st.topic} <span className="text-slate-500">({t('{0} yorum)', st.count)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[12px] text-slate-400">{t('Belirgin bir övgü teması yok.')}</p>
              )}
              {s.latestVersion && (
                <p className="text-[12px] text-slate-300 mt-3">
                  {t('Son sürüm')} {versionLabel(s.latestVersion.version)}: {s.latestVersion.avgRating}★ ({t('{0} yorum)', s.latestVersion.count)}
                </p>
              )}
            </div>
          </div>
          <div>
            <SectionTitle>{t('Kullanıcıların sözleri')}</SectionTitle>
            <div className="grid grid-cols-2 gap-3">
              <Quote
                label={t('Memnun bir kullanıcı')}
                text={s.praiseQuote?.original_text}
                meta={s.praiseQuote ? `${'★'.repeat(s.praiseQuote.rating)} · ${s.praiseQuote.user_name || t('Kullanıcı')}` : undefined}
              />
              <Quote
                label={t('Şikayetçi bir kullanıcı')}
                text={s.complaintQuote?.original_text}
                meta={s.complaintQuote ? `${'★'.repeat(s.complaintQuote.rating)} · ${s.complaintQuote.user_name || t('Kullanıcı')}` : undefined}
              />
            </div>
          </div>
        </>
      )}
    </section>
  );
}

const storeRating = (page?: StorePage | null) =>
  page?.rating === undefined ? '—' : [`${formatRating(page.rating)}★`, formatRatingCount(page)].filter(Boolean).join(' · ');

function ComparisonTable({ report, listing }: { report: Report; listing?: StoreListing | null }) {
  const { iOS, Android } = report.stores;
  const rows: [string, (s: StoreSection) => string][] = [
    [t('Yorum sayısı'), (s) => String(s.current.count)],
    ...(listing ? ([[t('Mağaza puanı (bugün)'), (s) => storeRating(s.key === 'iOS' ? listing.ios : listing.android)]] as [string, (s: StoreSection) => string][]) : []),
    [t('Yorumların ortalaması'), (s) => `${s.current.avgRating}★`],
    [t('Olumlu yorum'), (s) => percent(s.current.positivePct)],
    [t('Kritik yorum'), (s) => String(s.current.criticalCount)],
    [t('Cevaplanan olumsuz yorum'), (s) => (s.current.negativeReplyPct === null ? t('Ölçülemiyor¹') : s.current.negativeCount ? percent(s.current.negativeReplyPct) : '—')],
    [t('En büyük sorun'), (s) => s.insights.risks[0]?.topic || '—'],
    [t('Son sürüm'), (s) => (s.latestVersion ? `${versionLabel(s.latestVersion.version)} · ${s.latestVersion.avgRating}★` : '—')],
  ];
  return (
    <table className="w-full text-[12px] border-collapse">
      <thead>
        <tr className="text-left text-slate-400">
          <th className="font-medium py-1 pr-3" />
          <th className="font-medium py-1 pr-3">App Store</th>
          <th className="font-medium py-1">Google Play</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, value]) => (
          <tr key={label} className="border-t border-slate-800 align-top">
            <td className="py-1.5 pr-3 text-slate-400">{label}</td>
            <td className="py-1.5 pr-3 text-slate-100">{value(iOS)}</td>
            <td className="py-1.5 text-slate-100">{value(Android)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ReplyFootnote({ report }: { report: Report }) {
  const missing = (['iOS', 'Android'] as Platform[]).filter((p) => report.stores[p].current.negativeReplyPct === null && report.stores[p].current.negativeCount > 0);
  if (!missing.length) return null;
  return (
    <p className="text-[10px] text-slate-500 mt-1.5">
      {t('¹ App Store, geliştirici cevaplarını herkese açık kaynakta paylaşmıyor. Ölçmek için Ayarlar’dan App Store Connect API bağlanmalı.')}
    </p>
  );
}

function StoreActions({ s }: { s: StoreSection }) {
  const actions = s.insights.risks.filter((r) => r.action).slice(0, 3);
  return (
    <div>
      <div className="text-[13px] font-semibold text-white mb-1.5">{s.label}</div>
      {s.current.count === 0 ? (
        <p className="text-[12px] text-slate-400">{t('Bu dönemde yorum yok.')}</p>
      ) : actions.length ? (
        <ol className="space-y-1.5 text-[12px] text-slate-200 leading-snug list-decimal pl-5">
          {actions.map((r) => (
            <li key={r.clusterId}>
              <span className="font-semibold text-slate-100">{r.topic}:</span> {r.action}
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-[12px] text-slate-400">{t('Öncelikli bir sorun görünmüyor.')}</p>
      )}
    </div>
  );
}

export function ExecutiveReport({
  report,
  projectName,
  scopeLabel,
  title = t('Kullanıcı geri bildirimi raporu'),
  comparison = t('Önceki dönem'),
  listing,
}: {
  report: Report;
  projectName: string;
  /** Period and version, e.g. "Son 30 gün · Tüm sürümler". */
  scopeLabel: string;
  /** Running header title, e.g. "Aralık 2026 aylık raporu". */
  title?: string;
  /** Name of the comparison period in KPI captions, e.g. "Önceki ay". */
  comparison?: string;
  /** Store page data; adds today's real store rating to the comparison. */
  listing?: StoreListing | null;
}) {
  const created = new Date().toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' });
  const header = (
    <div className="flex items-baseline justify-between border-b-2 border-slate-700 pb-2">
      <div className="text-sm font-semibold text-white">{projectName} · {title}</div>
      <div className="text-[11px] text-slate-400">
        {scopeLabel} · {created}
      </div>
    </div>
  );

  // Page 1 puts the stores side by side (never blended); then one page per store.
  return (
    <div className="hidden print:block">
      <section className="space-y-5">
        {header}
        <div>
          <h1 className="text-2xl font-bold text-white">{t('Yönetici özeti')}</h1>
          <p className="text-[12px] text-slate-400 mt-1">
            {t('App Store ve Google Play ayrı değerlendirilir: kullanıcıları, sorunları ve çözecek ekipler farklıdır.')}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-5">
          {(['iOS', 'Android'] as Platform[]).map((p) => (
            <div key={p} className="rounded-xl border border-slate-800 p-3 space-y-2">
              <div className="text-[13px] font-semibold text-white">{report.stores[p].label}</div>
              <Summary lines={report.stores[p].summary} />
            </div>
          ))}
        </div>
        <div>
          <SectionTitle>{t('Mağaza karşılaştırması')}</SectionTitle>
          <ComparisonTable report={report} listing={listing} />
          <ReplyFootnote report={report} />
        </div>
        <div>
          <SectionTitle>{t('Öncelikli aksiyonlar')}</SectionTitle>
          <div className="grid grid-cols-2 gap-5">
            <StoreActions s={report.stores.iOS} />
            <StoreActions s={report.stores.Android} />
          </div>
        </div>
      </section>
      <StorePage s={report.stores.iOS} header={header} comparison={comparison} />
      <StorePage s={report.stores.Android} header={header} comparison={comparison} />
    </div>
  );
}
