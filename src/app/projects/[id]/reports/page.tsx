'use client';

import { useState, useEffect, useMemo } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { PageHeader, PageTabs, overviewTabs } from '@/components/shell/page-header';
import { categoryLabel, versionLabel } from '@/lib/review-labels';
import type { ReportPlatform } from '@/lib/monthly-reports';
import type { AnalyzedReview } from '@/lib/types';
import { buildExecutiveReport, monthPeriod } from '@/lib/executive-report';
import { useOnReviewsChanged } from '@/components/shell/refresh-status';
import { useStoreListing } from '@/components/store-ratings';
import { ExecutiveReport } from '@/components/executive-report';
import {
  Calendar,
  Sparkles,
  TrendingUp,
  TrendingDown,
  AlertTriangle, Copy,
  Check,
  Printer,
  RefreshCw,
  Star,
  ChevronRight,
  ShieldAlert, Target,
  Users,
  Compass,
  Layers,
  ThumbsUp
} from 'lucide-react';
import { AppStoreIcon, GooglePlayIcon } from '@/components/ui/store-icons';
import { Card } from '@/components/ui/primitives';
import { useToast } from '@/components/toast-provider';
import { MonthlyReport } from '@/lib/monthly-reports';
import { locale, percent, t } from '@/lib/i18n';

const TEAM_LABEL: Record<string, string> = {
  get Product() { return t('Ürün'); },
  get 'Mobile iOS/Android'() { return t('Mobil'); },
  get 'Backend / Core'() { return t('Backend'); },
  get 'CX / Support'() { return t('Müşteri deneyimi'); },
};
const RISK_LABEL: Record<string, string> = { get HIGH() { return t('Yüksek risk'); }, get MEDIUM() { return t('Orta risk'); }, get LOW() { return t('Düşük risk'); } };

export default function MonthlyReportsPage() {
  const params = useParams();
  const projectId = params.id as string;
  const { showSuccess, showError, showInfo } = useToast();

  const { listing } = useStoreListing(projectId);
  const [loading, setLoading] = useState(true);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [report, setReport] = useState<MonthlyReport | null>(null);
  const [availableMonths, setAvailableMonths] = useState<string[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'brief' | 'analytics' | 'quotes'>('brief');
  const [projectName, setProjectName] = useState('');
  // Always one store: until the user picks, the server chooses the store with more reviews.
  const [platform, setPlatform] = useState<ReportPlatform | 'auto'>('auto');

  // App name for the printed header.
  useEffect(() => {
    fetch(`/api/projects/${projectId}/settings`)
      .then(r => r.json())
      .then(d => setProjectName(d.project?.name || ''))
      .catch(() => {});
  }, [projectId]);

  // The printed report covers both stores for the selected month, whatever store is on screen.
  const [allReviews, setAllReviews] = useState<AnalyzedReview[]>([]);
  const [version, setVersion] = useState(0);
  useOnReviewsChanged(() => setVersion((v) => v + 1));
  useEffect(() => {
    fetch(`/api/projects/${projectId}/reviews`)
      .then(r => r.json())
      .then(d => setAllReviews(d.reviews || []))
      .catch(() => {});
  }, [projectId, version]);
  const executiveReport = useMemo(
    () => (selectedMonth ? buildExecutiveReport(allReviews, monthPeriod(selectedMonth)) : null),
    [allReviews, selectedMonth]
  );

  const loadReport = async (month?: string, store: ReportPlatform | 'auto' = platform) => {
    try {
      setLoading(true);
      const qs = new URLSearchParams();
      if (month) qs.set('month', month);
      qs.set('platform', store);
      const url = `/api/projects/${projectId}/monthly-reports${qs.toString() ? `?${qs}` : ''}`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.success && data.report) {
        setReport(data.report);
        setAvailableMonths(data.availableMonths || []);
        setSelectedMonth(data.report.month);
        if (data.report.platform && data.report.platform !== 'ALL') setPlatform(data.report.platform);
      } else {
        showError(t('Hata'), data.error || t('Aylık rapor yüklenemedi.'));
      }
    } catch (err: any) {
      showError(t('Bağlantı Hatası'), err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [projectId, version]);

  const handleSelectMonth = (month: string) => {
    if (month === selectedMonth) return;
    setSelectedMonth(month);
    loadReport(month);
  };

  // A store's report is built from that store's reviews only (first open may take a moment: AI).
  const handleSelectPlatform = (store: ReportPlatform) => {
    if (store === platform) return;
    setPlatform(store);
    loadReport(selectedMonth || undefined, store);
  };

  const handleRegenerateBrief = async () => {
    try {
      setIsRegenerating(true);
      const res = await fetch(`/api/projects/${projectId}/monthly-reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          month: selectedMonth,
          platform,
          regenerate: true
        })
      });
      const data = await res.json();
      if (res.ok && data.success && data.report) {
        setReport(data.report);
        showSuccess(t('Bülten Yenilendi'), t('{0} dönemi AI bülteni başarıyla güncellendi.', data.report.monthLabel));
      } else {
        showError(t('Yenileme Başarısız'), data.error || t('AI bülteni oluşturulamadı.'));
      }
    } catch (err: any) {
      showError(t('Hata'), err.message);
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleCopyBrief = () => {
    if (!report) return;
    const { kpis, brief } = report;

    const text = t('📊 VoCus Aylık Yönetici Bülteni: {0}\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n📢 Manşet: {1}\n⭐ Genel Sağlık Durumu: {2}\n📝 Durum Özeti: {3}\n\n📈 TEMEL METRİKLER (önceki ayla karşılaştırmalı):\n• Toplam Yorum Hacmi: {4} (Önceki Ay: {5}, Değişim: %{6}{7})\n• Yorumların ortalama puanı: {8}★ / 5.0 (Fark: {9}{10}★)\n• Memnuniyet Dağılımı: %{11} Pozitif | %{12} Nötr | %{13} Negatif\n• Kritik Hata & Çökme (P0/P1): {14} adet (%{15}{16} önceki aya göre)\n• Çözüm Oranı: %{17}\n\n🏆 AYIN KAZANIMLARI:\n{18}\n\n🚨 KRİTİK SÜRTÜNME ALANLARI:\n{19}\n\n💡 TALEP EDİLEN ÜRÜN FIRSATLARI:\n{20}\n\n🎯 GELECEK AY STRATEJİK AKSİYON PLANI:\n{21}\n\n🔗 VoCus Detaylı Rapor: /projects/{22}/reports?month={23}', report.monthLabel, brief.executiveHeadline, brief.healthVerdict, brief.verdictSummary, kpis.reviewCount, kpis.reviewCountPrev, kpis.reviewCountDeltaPct > 0 ? '+' : '', kpis.reviewCountDeltaPct, kpis.avgRating, kpis.avgRatingDelta > 0 ? '+' : '', kpis.avgRatingDelta, kpis.sentimentBreakdown.positivePct, kpis.sentimentBreakdown.neutralPct, kpis.sentimentBreakdown.negativePct, kpis.criticalIssuesCount, kpis.criticalIssuesDeltaPct > 0 ? '+' : '', kpis.criticalIssuesDeltaPct, kpis.solvedRatePct, brief.topWins.map(w => `• ${w.title}: ${w.impact}`).join('\n'), brief.topFrictionPoints.map(f => `• [${RISK_LABEL[f.churnRisk] || f.churnRisk}] ${f.title} (${f.affectedArea})`).join('\n'), brief.topFeatureOpportunities.map(o => t('• {0} ({1} Talep)', o.title, o.userDemandLevel)).join('\n'), brief.strategicActionPlan.map(s => t('{0}. [{1} - {2}] {3} ➔ Hedef: {4}', s.step, s.priority, TEAM_LABEL[s.team] || s.team, s.action, s.expectedOutcome)).join('\n'), projectId, selectedMonth);

    navigator.clipboard.writeText(text);
    setCopied(true);
    showSuccess(t('Kopyalandı'), t('Aylık bülten Slack, Teams veya e-posta için panoya kopyalandı.'));
    setTimeout(() => setCopied(false), 2500);
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading && !report) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="relative w-12 h-12">
          <div className="absolute inset-0 rounded-full border-4 border-amber-500/20"></div>
          <div className="absolute inset-0 rounded-full border-4 border-amber-500 border-t-transparent animate-spin"></div>
        </div>
        <p className="text-xs uppercase tracking-widest text-slate-400 font-mono">
          {t('Aylık Yönetici Raporları Derleniyor...')}
        </p>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="p-8 text-center text-slate-400 space-y-4">
        <p>{t('Aylık rapor verisi bulunamadı.')}</p>
        <Link href={`/projects/${projectId}`} className="text-amber-400 underline text-sm">
          {t('Projeye Geri Dön')}
        </Link>
      </div>
    );
  }

  const { kpis, brief, highlightedReviews } = report;

  // Verdict style mapping
  const verdictConfig = {
    EXCELLENT: { text: t('Çok iyi'), bg: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300' },
    IMPROVING: { text: t('İyiye gidiyor'), bg: 'bg-teal-500/15 border-teal-500/40 text-teal-300' },
    STABLE: { text: t('Dengeli'), bg: 'bg-blue-500/15 border-blue-500/40 text-blue-300' },
    NEEDS_ATTENTION: { text: t('Dikkat Gerektiriyor'), bg: 'bg-amber-500/15 border-amber-500/40 text-amber-300' },
    CRITICAL: { text: t('Kritik: kullanıcı kaybı riski'), bg: 'bg-rose-500/15 border-rose-500/40 text-rose-300' }
  }[brief.healthVerdict] || { text: t('Dengeli'), bg: 'bg-slate-800 border-slate-700 text-slate-300' };

  return (
    <div>
    {executiveReport && (
      <ExecutiveReport
        report={executiveReport}
        projectName={projectName || projectId}
        title={t('{0} aylık raporu', report.monthLabel)}
        scopeLabel={t('{0} · önceki ayla karşılaştırmalı', report.monthLabel)}
        comparison={t('Önceki ay')}
        listing={listing}
      />
    )}
    <div className="space-y-8 pb-12 print:hidden">
      <PageHeader
        title={t('Genel Bakış')}
        description={t('Ay ay karşılaştırmalı rapor: hacim, puan, kritik hatalar ve gelecek ayın aksiyon planı.')}
        tabs={<PageTabs tabs={overviewTabs(projectId, 'reports')} />}
        printMeta={
          <>
            <strong className="text-slate-200">{projectName || projectId}</strong> · {report.monthLabel} {t('aylık raporu ·')}{' '}
            {platform === 'iOS' ? 'App Store' : 'Google Play'} {t('· Oluşturulma:')}{' '}
            {new Date().toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' })}
          </>
        }
      />

      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800 w-fit print:hidden" role="radiogroup" aria-label={t('Mağaza')}>
        {([
          ['iOS', 'App Store'],
          ['Android', 'Google Play'],
        ] as const).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={platform === value}
            onClick={() => handleSelectPlatform(value)}
            className={`px-3.5 py-1.5 rounded-lg text-sm transition-colors inline-flex items-center gap-1.5 ${
              platform === value ? 'bg-slate-100 text-slate-900 font-semibold' : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            {value === 'iOS' && <AppStoreIcon className="w-4 h-4" />}
            {value === 'Android' && <GooglePlayIcon className="w-4 h-4" />}
            {label}
          </button>
        ))}
      </div>

      {/* Top Header & Month Selector */}
      <div className="relative overflow-hidden print-unclip rounded-2xl border border-slate-800/80 bg-slate-900/60 backdrop-blur-xl p-5 sm:p-6 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/20 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-amber-400" />
                {t('Aylık rapor')}
              </span>
              <span className="text-xs text-slate-400">
                • {kpis.previousMonthLabel ? t('{0} Karşılaştırmalı', kpis.previousMonthLabel) : t('Dönemsel')}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight flex items-center gap-3">
              <span>{report.monthLabel} {t('Raporu')}</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 max-w-2xl">
              {t('Mağaza yorumları, sürüm sağlığı ve kullanıcı kaybı sinyalleri; önceki ayla karşılaştırmalı.')}
            </p>
          </div>

          {/* Right Action Tools */}
          <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap print:hidden">
            {/* AI Regenerate Button */}
            <button
              onClick={handleRegenerateBrief}
              disabled={isRegenerating}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 transition-all cursor-pointer shadow-sm disabled:opacity-50"
              title={t('Bu ayın özetini AI ile yeniden üretir')}
            >
              <RefreshCw className={`w-3.5 h-3.5 text-amber-400 ${isRegenerating ? 'animate-spin' : ''}`} />
              <span>{isRegenerating ? t('Analiz Yapılıyor...') : t('AI Bültenini Yenile')}</span>
            </button>

            {/* Copy Button */}
            <button
              onClick={handleCopyBrief}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-all cursor-pointer shadow-sm"
              title={t('Slack, Teams veya E-posta için kopyala')}
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
              <span>{copied ? t('Kopyalandı!') : t('Bülteni Kopyala')}</span>
            </button>

            {/* Print / PDF Button */}
            <button
              onClick={handlePrint}
              className="p-2 rounded-xl text-xs text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-all cursor-pointer shrink-0"
              title={t('İki mağazayı ayrı sayfalarda içeren yönetici raporunu PDF olarak kaydet')}
            >
              <span className="inline-flex items-center gap-1.5 px-1">
                <Printer className="w-4 h-4 text-slate-400" />
                {t('Yönetici raporu (PDF)')}
              </span>
            </button>
          </div>
        </div>

        {/* Month Selector Pills Bar */}
        <div className="mt-5 pt-4 border-t border-slate-800/80 flex items-center justify-between gap-3 flex-wrap print:hidden">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-slate-400 flex items-center gap-1.5 mr-1">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              {t('Dönem Seçimi:')}
            </span>
            {availableMonths.map(m => {
              const isActive = m === selectedMonth;
              const [y, mm] = m.split('-');
              const shortLabel = `${m === selectedMonth ? '📍 ' : ''}${report.month === m ? report.monthLabel : m}`;
              return (
                <button
                  key={m}
                  onClick={() => handleSelectMonth(m)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20 scale-[1.02]'
                      : 'bg-slate-950/80 border border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                  }`}
                >
                  <span>{shortLabel}</span>
                  {isActive && <span className="w-1.5 h-1.5 rounded-full bg-slate-950" />}
                </button>
              );
            })}
          </div>

          <div className="text-xs text-slate-400 font-mono">
            {brief.isAiGenerated ? (
              <span className="inline-flex items-center gap-1.5 text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-md text-[11px]">
                <Sparkles className="w-3 h-3 text-amber-400" />
                {t('AI ile hazırlandı')}
              </span>
            ) : (
              <span className="text-slate-500 text-[11px]">{t('Verilerden otomatik derlendi')}</span>
            )}
          </div>
        </div>
      </div>

      {/* MoM COMPARATIVE KPI CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Card 1: Review Volume */}
        <Card className="p-4 sm:p-5 border-slate-800 bg-slate-900/60 flex flex-col justify-between">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>{t('Toplam yorum')}</span>
              <Users className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-white">
              {kpis.reviewCount}
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
            <span className="text-slate-400">{t('Önceki Ay:')} {kpis.reviewCountPrev}</span>
            <span className={`font-bold font-mono flex items-center gap-0.5 ${
              kpis.reviewCountDeltaPct >= 0 ? 'text-emerald-400' : 'text-slate-400'
            }`}>
              {kpis.reviewCountDeltaPct >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {kpis.reviewCountDeltaPct > 0 ? '+' : ''}{kpis.reviewCountDeltaPct}%
            </span>
          </div>
        </Card>

        {/* Card 2: Average Rating */}
        <Card className="p-4 sm:p-5 border-slate-800 bg-slate-900/60 flex flex-col justify-between">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>{t('Yorumların ortalama puanı')}</span>
              <Star className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-white flex items-baseline gap-1.5">
              <span>{kpis.avgRating.toFixed(1)}</span>
              <span className="text-xs text-slate-400 font-normal">/ 5.0</span>
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
            <span className="text-slate-400">{t('Önceki:')} {kpis.avgRatingPrev.toFixed(1)}★</span>
            <span className={`font-bold font-mono flex items-center gap-0.5 ${
              kpis.avgRatingDelta > 0 ? 'text-emerald-400' : kpis.avgRatingDelta < 0 ? 'text-rose-400' : 'text-slate-400'
            }`}>
              {kpis.avgRatingDelta > 0 ? `+${kpis.avgRatingDelta}` : kpis.avgRatingDelta}★
            </span>
          </div>
        </Card>

        {/* Card 3: Positive Sentiment Share */}
        <Card className="p-4 sm:p-5 border-slate-800 bg-slate-900/60 flex flex-col justify-between">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>{t('Olumlu yorum')}</span>
              <ThumbsUp className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-emerald-400">
              {percent(kpis.sentimentBreakdown.positivePct)}
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
            <span className="text-slate-400">{t('Negatif')}: {percent(kpis.sentimentBreakdown.negativePct)}</span>
            <span className={`font-bold font-mono ${
              kpis.sentimentDeltaPosPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}>
              {kpis.sentimentDeltaPosPct > 0 ? '+' : ''}{kpis.sentimentDeltaPosPct}%
            </span>
          </div>
        </Card>

        {/* Card 4: Critical P0 Issues */}
        <Card className="p-4 sm:p-5 border-slate-800 bg-slate-900/60 flex flex-col justify-between">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>{t('Kritik hata / çökme')}</span>
              <ShieldAlert className="w-4 h-4 text-rose-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-rose-400">
              {kpis.criticalIssuesCount}
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
            <span className="text-slate-400">{t('Çözüm: %{0}', kpis.solvedRatePct)}</span>
            <span className={`font-bold font-mono ${
              kpis.criticalIssuesDeltaPct <= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}>
              {kpis.criticalIssuesDeltaPct > 0 ? '+' : ''}{kpis.criticalIssuesDeltaPct}%
            </span>
          </div>
        </Card>
      </div>

      {/* EXECUTIVE BRIEF HERO BOX */}
      <Card className="overflow-hidden print-unclip border-amber-500/30 bg-gradient-to-b from-slate-900/90 to-slate-950/90 shadow-2xl">
        <div className="p-6 border-b border-slate-800/80 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-400" />
              <h2 className="text-lg font-bold text-white">{t('Ayın özeti')}</h2>
            </div>
            <span className={`px-3 py-1 rounded-full text-xs font-extrabold border ${verdictConfig.bg}`}>
              {verdictConfig.text}
            </span>
          </div>

          <div className="text-base sm:text-lg font-semibold text-slate-100 leading-snug">
            &ldquo;{brief.executiveHeadline}&rdquo;
          </div>

          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/80">
            {brief.verdictSummary}
          </p>
        </div>

        {/* 4-GRID INSIGHTS: Wins, Pain Points, Opportunities, Strategic Actions */}
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-950/40">
          
          {/* Box 1: Ayın Kazanımları (Wins) */}
          <div className="p-4 rounded-xl border border-emerald-500/20 bg-emerald-950/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                <ThumbsUp className="w-4 h-4 text-emerald-400" />
                {t('Ayın kazanımları')}
              </span>
              <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">
                {t('Memnuniyet')}
              </span>
            </div>
            <div className="space-y-2.5 text-xs">
              {brief.topWins.map((win, idx) => (
                <div key={idx} className="p-3 rounded-lg bg-slate-900/80 border border-slate-800/80 space-y-1">
                  <div className="font-bold text-slate-200">{win.title}</div>
                  <p className="text-slate-300 leading-relaxed">{win.impact}</p>
                  {win.quote && (
                    <div className="text-[11px] text-emerald-400/90 italic pt-1 border-t border-slate-800">
                      &ldquo;{win.quote}&rdquo;
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Box 2: Kritik Sürtünme & Churn Tehlikesi */}
          <div className="p-4 rounded-xl border border-rose-500/20 bg-rose-950/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-400" />
                {t('Kullanıcıyı kaybettiren sorunlar')}
              </span>
              <span className="text-[10px] font-mono text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded">
                {t('Sürtünme')}
              </span>
            </div>
            <div className="space-y-2.5 text-xs">
              {brief.topFrictionPoints.map((fric, idx) => (
                <div key={idx} className="p-3 rounded-lg bg-slate-900/80 border border-slate-800/80 space-y-1">
                  <div className="flex items-center justify-between">
                    <div className="font-bold text-slate-200">{fric.title}</div>
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">
                      {RISK_LABEL[fric.churnRisk] || fric.churnRisk}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300">{fric.affectedArea}</div>
                  {fric.quote && (
                    <div className="text-[11px] text-rose-400/90 italic pt-1 border-t border-slate-800">
                      &ldquo;{fric.quote}&rdquo;
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Box 3: En Çok İstenen Özellikler (Opportunities) */}
          <div className="p-4 rounded-xl border border-cyan-500/20 bg-cyan-950/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-cyan-400" />
                {t('Kullanıcı talepleri')}
              </span>
              <span className="text-[10px] font-mono text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded">
                {t('Yol Haritası')}
              </span>
            </div>
            <div className="space-y-2.5 text-xs">
              {brief.topFeatureOpportunities.map((opp, idx) => (
                <div key={idx} className="p-3 rounded-lg bg-slate-900/80 border border-slate-800/80 space-y-1">
                  <div className="flex items-center justify-between">
                    <div className="font-bold text-cyan-200">{opp.title}</div>
                    <span className="text-[9px] font-medium text-cyan-300 bg-cyan-500/15 px-1.5 py-0.5 rounded">
                      {opp.userDemandLevel}
                    </span>
                  </div>
                  <p className="text-slate-300 leading-relaxed">{opp.suggestedAction}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Box 4: Gelecek Ay Stratejik Aksiyon Planı */}
          <div className="p-4 rounded-xl border border-amber-500/20 bg-amber-950/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <Target className="w-4 h-4 text-amber-400" />
                {t('Gelecek ayın aksiyon planı')}
              </span>
              <span className="text-[10px] font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded">
                {t('Aksiyonlar')}
              </span>
            </div>
            <div className="space-y-2.5 text-xs">
              {brief.strategicActionPlan.map((act, idx) => (
                <div key={idx} className="p-3 rounded-lg bg-slate-900/80 border border-slate-800/80 space-y-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-300 font-bold flex items-center justify-center text-[10px]">
                        {act.step}
                      </span>
                      <span className="font-bold text-slate-200">{TEAM_LABEL[act.team] || act.team}</span>
                    </div>
                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                      act.priority === 'P0' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' : 'bg-amber-500/20 text-amber-300'
                    }`}>
                      {act.priority}
                    </span>
                  </div>
                  <p className="text-slate-300 leading-relaxed">{act.action}</p>
                  <div className="text-[10px] text-slate-400 pt-1 border-t border-slate-800">
                    {t('Beklenen Sonuç:')} <strong className="text-emerald-400">{act.expectedOutcome}</strong>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>
      </Card>

      {/* HAFTALIK GRAFİK & PLATFORM/SÜRÜM DETAYLARI */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Haftalık Trend Dağılımı (lg:col-span-2) */}
        <Card className="lg:col-span-2 p-5 border-slate-800 bg-slate-900/60 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-indigo-400" />
              <h3 className="text-sm font-bold text-white">{t('{0}: haftalık yorum sayısı ve puan', report.monthLabel)}</h3>
            </div>
            <span className="text-xs text-slate-400 font-mono">{t('Dönemsel Hacim')}</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {kpis.weeklyDistribution.map((w, idx) => (
              <div key={idx} className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800/80 space-y-2">
                <div className="text-xs font-semibold text-slate-400 truncate">{w.weekLabel}</div>
                <div className="flex items-baseline justify-between">
                  <span className="text-xl font-bold text-white">{w.count} <span className="text-xs text-slate-500 font-normal">{t('yorum')}</span></span>
                  <span className="text-xs font-bold text-amber-400">{w.avgRating}★</span>
                </div>
                {/* Visual bar */}
                <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                  <div
                    className="bg-amber-400 h-1.5 rounded-full"
                    style={{ width: `${Math.min(100, Math.round((w.count / (kpis.reviewCount || 1)) * 100 * 2))}%` }}
                  />
                </div>
                <div className="text-[10px] text-slate-400 flex items-center justify-between pt-1">
                  <span>{t('Kritik Hata:')}</span>
                  <span className={w.criticalCount > 0 ? 'text-rose-400 font-bold' : 'text-slate-500'}>
                    {w.criticalCount}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Platform Split: only meaningful when both stores are in the report */}
          {platform === 'ALL' && (
          <div className="mt-4 pt-3 border-t border-slate-800/80 grid grid-cols-2 gap-4">
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <AppStoreIcon className="w-4 h-4 text-slate-200" />
                <div>
                  <div className="text-xs font-bold text-slate-200">App Store</div>
                  <div className="text-[10px] text-slate-400">{t('{0} Yorum', kpis.platformBreakdown.ios.count)}</div>
                </div>
              </div>
              <div className="text-sm font-bold text-amber-400">
                {kpis.platformBreakdown.ios.avgRating}★
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <GooglePlayIcon className="w-4 h-4 text-emerald-400" />
                <div>
                  <div className="text-xs font-bold text-slate-200">Google Play</div>
                  <div className="text-[10px] text-slate-400">{t('{0} Yorum', kpis.platformBreakdown.android.count)}</div>
                </div>
              </div>
              <div className="text-sm font-bold text-amber-400">
                {kpis.platformBreakdown.android.avgRating}★
              </div>
            </div>
          </div>
          )}
        </Card>

        {/* Sürüm & Kategori Dağılımı (lg:col-span-1) */}
        <Card className="p-5 border-slate-800 bg-slate-900/60 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-teal-400" />
              <h3 className="text-sm font-bold text-white">{t('Baskın Kategoriler')}</h3>
            </div>
            <span className="text-xs text-slate-400">{t('Hacim Payı')}</span>
          </div>

          <div className="space-y-2.5">
            {kpis.topCategories.slice(0, 5).map((cat, idx) => (
              <div key={idx} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-300">{categoryLabel(cat.category)}</span>
                  <span className="text-slate-400 font-mono">{percent(cat.pct)} ({cat.count})</span>
                </div>
                <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                  <div
                    className="bg-indigo-500 h-1.5 rounded-full"
                    style={{ width: `${cat.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Sürüm Sağlığı */}
          {kpis.versionHealth.length > 0 && (
            <div className="pt-3 border-t border-slate-800 space-y-2">
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                {t('Aktif Sürüm Karnesi')}
              </div>
              <div className="space-y-1.5">
                {kpis.versionHealth.slice(0, 3).map((ver, idx) => (
                  <div key={idx} className="flex items-center justify-between text-xs p-2 rounded-lg bg-slate-950/60 border border-slate-800">
                    <span className="font-mono text-slate-300">{versionLabel(ver.version)}</span>
                    <span className="text-slate-400 text-[11px]">{t('{0} yorum', ver.count)}</span>
                    <span className="font-bold text-amber-400">{ver.avgRating}★</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

      </div>

      {/* AYIN ÖNE ÇIKAN KULLANICI SESİ  */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-amber-400" />
            <h3 className="text-base font-bold text-white">{t('Ayın Temsili Kullanıcı Sesleri (')}{report.monthLabel})</h3>
          </div>
          <Link
            href={`/projects/${projectId}/pm`}
            className="text-xs text-amber-400 hover:text-amber-300 font-medium flex items-center gap-1 print:hidden"
          >
            <span>{t('İçgörülerde incele')}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Sütun 1: En Çok Beğenilenler */}
          <div className="p-4 rounded-xl border border-emerald-500/20 bg-slate-900/60 space-y-3">
            <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5 uppercase tracking-wider">
              <ThumbsUp className="w-3.5 h-3.5" /> {t('Övgüler')}
            </span>
            <div className="space-y-2.5">
              {highlightedReviews.positive.map(r => (
                <div key={r.review_id} className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 text-xs text-slate-300 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] text-slate-500">
                    <span>{r.user_name || t('Gizli')}</span>
                    <span className="text-amber-400">{'★'.repeat(r.rating)}</span>
                  </div>
                  <p className="italic leading-relaxed">&ldquo;{r.original_text || r.summary}&rdquo;</p>
                </div>
              ))}
            </div>
          </div>

          {/* Sütun 2: Kritik Acı Noktaları */}
          <div className="p-4 rounded-xl border border-rose-500/20 bg-slate-900/60 space-y-3">
            <span className="text-xs font-bold text-rose-400 flex items-center gap-1.5 uppercase tracking-wider">
              <AlertTriangle className="w-3.5 h-3.5" /> {t('Kritik şikayetler')}
            </span>
            <div className="space-y-2.5">
              {highlightedReviews.critical.map(r => (
                <div key={r.review_id} className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 text-xs text-slate-300 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] text-slate-500">
                    <span>{categoryLabel(r.primary_category)}</span>
                    <span className="text-rose-400 font-bold">{t('Aciliyet:')} {r.urgency_score}/5</span>
                  </div>
                  <p className="italic leading-relaxed">&ldquo;{r.original_text || r.summary}&rdquo;</p>
                  {r.pm_insight?.key_takeaway && (
                    <div className="text-[10px] text-amber-300/90 pt-1 border-t border-slate-800">
                      {t('Ürün notu:')} {r.pm_insight.key_takeaway}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Sütun 3: Yol Haritası Fırsatları */}
          <div className="p-4 rounded-xl border border-cyan-500/20 bg-slate-900/60 space-y-3">
            <span className="text-xs font-bold text-cyan-400 flex items-center gap-1.5 uppercase tracking-wider">
              <Compass className="w-3.5 h-3.5" /> {t('Özellik talepleri')}
            </span>
            <div className="space-y-2.5">
              {highlightedReviews.opportunities.map(r => (
                <div key={r.review_id} className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 text-xs text-slate-300 space-y-1.5">
                  <div className="text-[10px] font-bold text-cyan-300">
                    🎯 {r.pm_insight?.feature_opportunity}
                  </div>
                  <p className="italic text-[11px] text-slate-400 leading-relaxed">&ldquo;{r.original_text || r.summary}&rdquo;</p>
                </div>
              ))}
            </div>
          </div>

        </div>
      </div>
    </div>
    </div>
  );
}
