'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { PageHeader, PageTabs, overviewTabs } from '@/components/shell/page-header';
import { AnalyzedReview, ProjectSettings } from '@/lib/types';
import { clusterReviews, ReviewCluster } from '@/lib/clustering';
import { computeOverviewInsights } from '@/lib/overview-insights';
import { buildExecutiveReport } from '@/lib/executive-report';
import { formatRating, formatRatingCount, useStoreListing } from '@/components/store-ratings';
import { ExecutiveReport } from '@/components/executive-report';
import { urgencyLabel } from '@/lib/review-labels';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, Badge } from '@/components/ui/primitives';
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  ShieldAlert,
  Sparkles,
  Lightbulb,
  CheckCircle2,
  AlertTriangle,
  Printer,
  Copy,
  Check,
  Calendar,
  Layers,
  ArrowRight,
  ShieldCheck,
  Star,
  Users,
  Compass,
  Zap,
  Info,
} from 'lucide-react';
import { AppStoreIcon, GooglePlayIcon } from '@/components/ui/store-icons';
import { locale, percent, t } from '@/lib/i18n';

export default function ExecutiveSummaryPage() {
  const params = useParams();
  const projectId = params.id as string;

  const { listing } = useStoreListing(projectId);
  const [project, setProject] = useState<ProjectSettings | null>(null);
  const [reviews, setReviews] = useState<AnalyzedReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [selectedClusterId, setSelectedClusterId] = useState<string | null>(null);

  // Version and Date Filters
  const [selectedVersion, setSelectedVersion] = useState<string>('ALL');
  // The two stores have different users, problems and teams: the overview is always per store.
  // null = not chosen yet, which shows the store with more reviews.
  const [chosenPlatform, setSelectedPlatform] = useState<'iOS' | 'Android' | null>(null);
  const iosReviewCount = reviews.filter(r => r.platform === 'iOS').length;
  const androidReviewCount = reviews.length - iosReviewCount;
  const selectedPlatform: 'iOS' | 'Android' = chosenPlatform ?? (iosReviewCount > androidReviewCount ? 'iOS' : 'Android');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [quickDatePreset, setQuickDatePreset] = useState<'all' | '7d' | '30d' | '90d'>('30d');

  useEffect(() => {
    fetch(`/api/projects/${projectId}/reviews`)
      .then(res => res.json())
      .then(data => {
        setProject(data.project || null);
        setReviews(data.reviews || []);
        setLoading(false);
      })
      .catch(err => {
        console.error('Fetch error:', err);
        setLoading(false);
      });
  }, [projectId]);

  // Unique available versions list
  const availableVersions = useMemo(() => {
    const set = new Set<string>();
    reviews.forEach(r => {
      if (r.app_version && r.app_version !== 'unknown') set.add(r.app_version);
    });
    return Array.from(set).sort().reverse();
  }, [reviews]);

  // Filtered reviews based on Version and Date Range
  const filteredReviews = useMemo(() => {
    let list = reviews;

    list = list.filter(r => r.platform === selectedPlatform);

    // Version filter
    if (selectedVersion !== 'ALL') {
      list = list.filter(r => r.app_version === selectedVersion);
    }

    // Quick presets or custom date filter
    const now = new Date();
    let effectiveStart = startDate;
    let effectiveEnd = endDate;

    if (!startDate && !endDate && quickDatePreset !== 'all') {
      const days = quickDatePreset === '7d' ? 7 : quickDatePreset === '90d' ? 90 : 30;
      const startLimit = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
      effectiveStart = startLimit.toISOString().split('T')[0];
    }

    if (effectiveStart) {
      const startTs = new Date(effectiveStart).getTime();
      list = list.filter(r => r.date ? new Date(r.date).getTime() >= startTs : true);
    }

    if (effectiveEnd) {
      const endTs = new Date(effectiveEnd).setHours(23, 59, 59, 999);
      list = list.filter(r => r.date ? new Date(r.date).getTime() <= endTs : true);
    }

    return list;
  }, [reviews, selectedPlatform, selectedVersion, startDate, endDate, quickDatePreset]);

  // Overall Health Metrics on Filtered Data
  const totalCount = filteredReviews.length;
  const storePage = selectedPlatform === 'iOS' ? listing?.ios : listing?.android;
  const avgRating = totalCount > 0 ? (filteredReviews.reduce((acc, r) => acc + r.rating, 0) / totalCount).toFixed(1) : '0.0';

  const sentimentStats = useMemo(() => {
    if (totalCount === 0) return { pos: 0, neu: 0, neg: 0 };
    const pos = filteredReviews.filter(r => r.sentiment === 'POSITIVE').length;
    const neu = filteredReviews.filter(r => r.sentiment === 'NEUTRAL').length;
    const neg = filteredReviews.filter(r => r.sentiment === 'NEGATIVE').length;
    return {
      pos: Math.round((pos / totalCount) * 100),
      neu: Math.round((neu / totalCount) * 100),
      neg: Math.round((neg / totalCount) * 100),
      posCount: pos,
      neuCount: neu,
      negCount: neg
    };
  }, [filteredReviews, totalCount]);

  // Platform Metrics
  const platformStats = useMemo(() => {
    const iosReviews = filteredReviews.filter(r => r.platform === 'iOS' || (r.platform as string).toLowerCase() === 'ios');
    const androidReviews = filteredReviews.filter(r => r.platform === 'Android' || (r.platform as string).toLowerCase() === 'android');

    const iosAvg = iosReviews.length > 0 ? (iosReviews.reduce((a, b) => a + b.rating, 0) / iosReviews.length).toFixed(1) : '0.0';
    const androidAvg = androidReviews.length > 0 ? (androidReviews.reduce((a, b) => a + b.rating, 0) / androidReviews.length).toFixed(1) : '0.0';

    return {
      ios: {
        count: iosReviews.length,
        pct: totalCount > 0 ? Math.round((iosReviews.length / totalCount) * 100) : 0,
        avg: iosAvg,
        posPct: iosReviews.length > 0 ? Math.round((iosReviews.filter(r => r.sentiment === 'POSITIVE').length / iosReviews.length) * 100) : 0
      },
      android: {
        count: androidReviews.length,
        pct: totalCount > 0 ? Math.round((androidReviews.length / totalCount) * 100) : 0,
        avg: androidAvg,
        posPct: androidReviews.length > 0 ? Math.round((androidReviews.filter(r => r.sentiment === 'POSITIVE').length / androidReviews.length) * 100) : 0
      }
    };
  }, [filteredReviews, totalCount]);

  // Critical P0 / Urgency 4-5
  const criticalReviews = useMemo(() => {
    return filteredReviews.filter(r => r.urgency_score >= 4 || (r.primary_category === 'BUG_CRASH' && r.sentiment === 'NEGATIVE'));
  }, [filteredReviews]);

  // Clusters
  const clusters = useMemo(() => {
    return clusterReviews(filteredReviews);
  }, [filteredReviews]);

  // Top Opportunities
  const opportunities = useMemo(() => {
    return filteredReviews
      .filter(r => r.primary_category === 'FEATURE_REQUEST' && r.pm_insight?.feature_opportunity?.trim());
  }, [filteredReviews]);

  const insights = useMemo(() => computeOverviewInsights(filteredReviews), [filteredReviews]);

  // Printed executive report: same period and version as the screen; stores split inside.
  const executiveReport = useMemo(() => {
    const versioned = selectedVersion === 'ALL' ? reviews : reviews.filter(r => r.app_version === selectedVersion);
    const end = endDate ? new Date(endDate).setHours(23, 59, 59, 999) : Date.now();
    let start: number | null = startDate ? new Date(startDate).getTime() : null;
    if (!startDate && !endDate && quickDatePreset !== 'all') {
      const days = quickDatePreset === '7d' ? 7 : quickDatePreset === '90d' ? 90 : 30;
      start = Date.now() - days * 24 * 60 * 60 * 1000;
    }
    return buildExecutiveReport(versioned, { start, end });
  }, [reviews, selectedVersion, startDate, endDate, quickDatePreset]);

  // Shown only on paper: the screen has the filter strip instead.
  const periodLabel = startDate || endDate
    ? `${startDate || '…'} – ${endDate || '…'}`
    : { all: t('Tüm zamanlar'), '7d': t('Son 7 gün'), '30d': t('Son 30 gün'), '90d': t('Son 90 gün') }[quickDatePreset];
  const versionScopeLabel = selectedVersion === 'ALL' ? t('Tüm sürümler') : t('Sürüm {0}', selectedVersion);
  const scopeLabel = [
    periodLabel,
    selectedPlatform === 'iOS' ? 'App Store' : 'Google Play',
    versionScopeLabel,
    t('{0} yorum', filteredReviews.length),
  ].join(' · ');

  // Top 3 Critical Pain Points
  const topCriticalPainPoints = useMemo(() => {
    return [...criticalReviews]
      .sort((a, b) => b.urgency_score - a.urgency_score)
      .slice(0, 3);
  }, [criticalReviews]);

  // Copy Executive Summary text
  const handleCopySummary = () => {
    const summaryText = t('📊 VoCus Yönetici Özeti: {0} \n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n⭐ Mağaza puanı: {1} · Yazılı yorumların ortalaması: {2} ({3} yorum)\n📈 Duygu Dağılımı: %{4} Pozitif | %{5} Nötr | %{6} Negatif\n📱 Platformlar: iOS: {7}⭐ ({8} yorum) | Android: {9}⭐ ({10} yorum)\n🚨 Kritik / P0 Sorunlar: {11} adet\n\n📌 Öne Çıkan Başlıklar:\n1. En çok şikayet: {12}\n2. Güçlü alanlar: {13}\n3. Talepler: En çok talep edilen özellikler: {14}\n\nRapor detayları için VoCus Paneli: /projects/{15}/summary', project?.name || projectId.toUpperCase(), storePage?.rating !== undefined ? formatRating(storePage.rating) : '—', avgRating, totalCount, sentimentStats.pos, sentimentStats.neu, sentimentStats.neg, platformStats.ios.avg, platformStats.ios.count, platformStats.android.avg, platformStats.android.count, criticalReviews.length, insights.risks.slice(0, 2).map(r => `${r.topic} (${r.reviewCount})`).join(', ') || t('Belirgin şikayet yok'), insights.strengths.map(s => s.topic).join(', ') || '—', insights.requests.slice(0, 2).map(o => o.text).join(', ') || t('Bu dönemde belirgin bir özellik talebi yok'), projectId);

    navigator.clipboard.writeText(summaryText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm">{t('Yönetici özeti oluşturuluyor...')}</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <ExecutiveReport
        report={executiveReport}
        projectName={project?.name || projectId}
        scopeLabel={`${periodLabel} · ${versionScopeLabel}`}
        listing={listing}
      />
      <div className="space-y-8 print:hidden">
        <PageHeader
          title={t('Genel Bakış')}
          description={t('Puan, hacim, kritik riskler ve öne çıkan konular. Ekip ve yönetim için özet.')}
          tabs={<PageTabs tabs={overviewTabs(projectId, 'summary')} />}
          printMeta={
            <>
              <strong className="text-slate-200">{project?.name || projectId}</strong> · {scopeLabel} {t('· Oluşturulma:')}{' '}
              {new Date().toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' })}
            </>
          }
          actions={
            <>
              <button
                onClick={handleCopySummary}
                className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-200 transition-colors"
                title={t('Slack veya e-posta için metin olarak kopyala')}
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-slate-400" />}
                <span>{copied ? t('Kopyalandı') : t('Özeti kopyala')}</span>
              </button>
              <button
                onClick={handlePrint}
                className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-200 transition-colors"
                title={t('Yazdır veya PDF olarak kaydet')}
              >
                <Printer className="w-4 h-4 text-slate-400" />
                <span>{t('Yönetici raporu (PDF)')}</span>
              </button>
            </>
          }
        />

        {reviews.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 py-16 px-6 text-center space-y-3">
            <h2 className="text-lg font-semibold text-slate-100">{t('Özet için henüz yorum yok')}</h2>
            <p className="text-sm text-slate-400 max-w-md mx-auto">
              {t('Yorumlar çekilip analiz edildikçe puan, kritik sorunlar ve kullanıcı talepleri burada özetlenir.')}
            </p>
            <Link
              href={`/projects/${projectId}`}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-lg text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              {t('Yorumlara git')}
            </Link>
          </div>
        ) : (<>
        {/* Store selector: each store is reviewed on its own */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800 w-fit print:hidden" role="radiogroup" aria-label={t('Mağaza')}>
          {([
            ['iOS', 'App Store'],
            ['Android', 'Google Play'],
          ] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={selectedPlatform === value}
              onClick={() => setSelectedPlatform(value)}
              className={`px-3.5 py-1.5 rounded-lg text-sm transition-colors inline-flex items-center gap-1.5 ${
                selectedPlatform === value ? 'bg-slate-100 text-slate-900 font-semibold' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {value === 'iOS' && <AppStoreIcon className="w-4 h-4" />}
              {value === 'Android' && <GooglePlayIcon className="w-4 h-4" />}
              {label}
              <span className="text-xs opacity-60 tabular-nums">
                {value === 'iOS' ? iosReviewCount : androidReviewCount}
              </span>
            </button>
          ))}
        </div>

        {/* Dynamic Filter Strip (Version & Date Range) */}
        <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-lg space-y-3 print:hidden">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
            
            {/* Version Filter */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 min-w-[70px]">
                {t('Versiyon:')}
              </span>
              <div className="flex items-center gap-1 flex-wrap">
                <button
                  onClick={() => setSelectedVersion('ALL')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    selectedVersion === 'ALL'
                      ? 'bg-emerald-500 text-slate-950 font-bold shadow-sm'
                      : 'bg-slate-950 border border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {t('Tüm Sürümler')}
                </button>
                {availableVersions.map((v) => (
                  <button
                    key={v}
                    onClick={() => setSelectedVersion(v)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold transition-all cursor-pointer ${
                      selectedVersion === v
                        ? 'bg-emerald-500 text-slate-950 font-bold shadow-sm'
                        : 'bg-slate-950 border border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    v{v}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Date Range Presets */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 min-w-[70px]">
                {t('Zaman Aralığı:')}
              </span>
              <div className="flex items-center gap-1">
                {(['7d', '30d', '90d', 'all'] as const).map((preset) => (
                  <button
                    key={preset}
                    onClick={() => {
                      setQuickDatePreset(preset);
                      setStartDate('');
                      setEndDate('');
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      quickDatePreset === preset && !startDate && !endDate
                        ? 'bg-indigo-600 text-white font-bold shadow-sm'
                        : 'bg-slate-950 border border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    {preset === '7d' ? t('Son 7 Gün') : preset === '30d' ? t('Son 30 Gün') : preset === '90d' ? t('Son 90 Gün') : t('Tüm Zamanlar')}
                  </button>
                ))}
              </div>
            </div>

          </div>

          {/* Custom Date Pickers & Active Scope Indicator */}
          <div className="pt-2 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] text-slate-500 font-semibold uppercase">{t('Özel Tarih Seçimi:')}</span>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setQuickDatePreset('all');
                  }}
                  className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500/50"
                />
                <span className="text-slate-500">→</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setQuickDatePreset('all');
                  }}
                  className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500/50"
                />
                {(startDate || endDate || selectedVersion !== 'ALL' || quickDatePreset !== '30d') && (
                  <button
                    onClick={() => {
                      setSelectedVersion('ALL');
                      setStartDate('');
                      setEndDate('');
                      setQuickDatePreset('30d');
                    }}
                    className="text-[11px] text-rose-400 hover:text-rose-300 font-semibold underline ml-1 cursor-pointer"
                  >
                    {t('Filtreleri Sıfırla')}
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-400">
              <span>{t('Seçili kapsam:')}</span>
              <span className="font-mono text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                {totalCount} / {selectedPlatform === 'iOS' ? iosReviewCount : androidReviewCount} {t('yorum')}
              </span>
            </div>
          </div>
        </div>

        {/* SECTION 1: High-Level KPI Cards (Göz Yormayan 4 Temel Metrik) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          
          {/* 1. Ortalama Puan & CSAT */}
          <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900/90 to-slate-900/50 border border-slate-800/90 shadow-lg relative overflow-hidden print-unclip">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-400 uppercase tracking-wide">{t('Mağaza puanı')}</span>
              <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400">
                <Star className="w-4 h-4 fill-amber-400" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-white tabular-nums">{storePage?.rating !== undefined ? formatRating(storePage.rating) : '—'}</span>
              <span className="text-sm text-slate-400">{formatRatingCount(storePage)}</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {t('Yazılı yorumların ortalaması')} <strong className="text-slate-200">{formatRating(Number(avgRating))}★</strong>
            </p>
            {/* Mini Sentiment Bar */}
            <div className="mt-3">
              <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                <span className="text-emerald-400">{percent(sentimentStats.pos)} {t('Pozitif')}</span>
                <span className="text-rose-400">{percent(sentimentStats.neg)} {t('Negatif')}</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden flex">
                <div style={{ width: `${sentimentStats.pos}%` }} className="bg-emerald-500 h-full" />
                <div style={{ width: `${sentimentStats.neu}%` }} className="bg-slate-500 h-full" />
                <div style={{ width: `${sentimentStats.neg}%` }} className="bg-rose-500 h-full" />
              </div>
            </div>
          </div>

          {/* 2. Toplam İncelenen Hacim */}
          <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900/90 to-slate-900/50 border border-slate-800/90 shadow-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-400 uppercase tracking-wide">{t('Toplam yorum')}</span>
              <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-400">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-white">{totalCount}</span>
              <span className="text-xs text-slate-400">{t('yorum işlendi')}</span>
            </div>
            <div className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-300 pt-1 border-t border-slate-800/60">
              {selectedPlatform === 'iOS' ? <AppStoreIcon className="w-3 h-3" /> : <GooglePlayIcon className="w-3 h-3 text-emerald-400" />}
              {selectedPlatform === 'iOS' ? 'App Store' : 'Google Play'}
            </div>
          </div>

          {/* 3. Kritik P0 / Risk Sayısı */}
          <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900/90 to-slate-900/50 border border-slate-800/90 shadow-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-400 uppercase tracking-wide">{t('Kritik yorumlar')}</span>
              <div className={`p-1.5 rounded-lg ${criticalReviews.length > 5 ? 'bg-rose-500/10 text-rose-400' : 'bg-amber-500/10 text-amber-400'}`}>
                <ShieldAlert className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className={`text-3xl font-extrabold ${criticalReviews.length > 5 ? 'text-rose-400' : 'text-amber-400'}`}>
                {criticalReviews.length}
              </span>
              <span className="text-xs text-slate-400">{t('aciliyeti yüksek')}</span>
            </div>
            <div className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-400 pt-1 border-t border-slate-800/60">
              {criticalReviews.length > 5 ? (
                <span className="text-rose-400 font-medium flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" /> <span className="hidden print:inline">{t('Müdahale gerektiriyor')}</span><Link href={`/projects/${projectId}?view=critical&status=ALL`} className="underline-offset-2 hover:underline print:hidden">{t('Yorumları incele →')}</Link>
                </span>
              ) : (
                <span className="text-emerald-400 font-medium flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> {t('Yönetilebilir Seviyede')}
                </span>
              )}
            </div>
          </div>

          {/* 4. Roadmap / Fırsat İştahı */}
          <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900/90 to-slate-900/50 border border-slate-800/90 shadow-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-400 uppercase tracking-wide">{t('Özellik talepleri')}</span>
              <div className="p-1.5 rounded-lg bg-teal-500/10 text-teal-400">
                <Lightbulb className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-teal-300">{opportunities.length}</span>
              <span className="text-xs text-slate-400">{t('yorumda yeni özellik isteniyor')}</span>
            </div>
            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-800/60">
              <span className="text-slate-300">{t('Tüm yorumlara oranı')}</span>
              <span className="text-teal-400 font-semibold">{percent(Math.round((opportunities.length / Math.max(totalCount, 1)) * 100))}</span>
            </div>
          </div>

        </div>

        {/* SECTION 2: Three findings computed from the reviews in scope */}
        <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800 shadow-xl">
          <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-white">{t('Bu dönemin özeti')}</h2>
                <p className="text-xs text-slate-400">{t('Seçili')} {t('{0} yorumun AI analizinden derlendi', insights.total)}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-slate-950/40 border border-slate-800/80">
              <div className="flex items-center gap-2 mb-2 text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                <h3 className="text-sm font-semibold">{t('Güçlü alanlar')}</h3>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">
                {t('Olumlu yorum oranı %{0}.', insights.positivePct)}
                {insights.strengths.length > 0 && (
                  <> {t('En çok övülen:')} {insights.strengths.map((st, i) => (
                    <React.Fragment key={st.topic}>{i > 0 && ', '}<strong className="text-slate-100">{st.topic}</strong> ({st.count})</React.Fragment>
                  ))}.</>
                )}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-950/40 border border-slate-800/80">
              <div className="flex items-center gap-2 mb-2 text-rose-400">
                <AlertTriangle className="w-4 h-4" />
                <h3 className="text-sm font-semibold">{t('Öncelikli sorunlar')}</h3>
              </div>
              {insights.risks.length > 0 ? (
                <ul className="text-sm text-slate-300 leading-relaxed space-y-1">
                  {insights.risks.slice(0, 3).map(r => (
                    <li key={r.clusterId}>
                      <strong className="text-slate-100">{r.topic}</strong>: {t('{0} olumsuz yorum', r.reviewCount)}
                      {r.criticalCount > 0 && <>, {t('{0} kritik', r.criticalCount)}</>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-400">{t('Bu dönemde öne çıkan bir sorun yok.')}</p>
              )}
            </div>

            <div className="p-4 rounded-xl bg-slate-950/40 border border-slate-800/80">
              <div className="flex items-center gap-2 mb-2 text-teal-400">
                <Lightbulb className="w-4 h-4" />
                <h3 className="text-sm font-semibold">{t('Kullanıcı talepleri')}</h3>
              </div>
              {insights.requests.length > 0 ? (
                <ul className="text-sm text-slate-300 leading-relaxed space-y-1 list-disc pl-4">
                  {insights.requests.slice(0, 3).map(r => (
                    <li key={r.text}>{r.text}{r.count > 1 && <span className="text-slate-500"> ({t('{0} yorum)', r.count)}</span>}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-400">{t('Bu dönemde yeni özellik isteyen yorum yok.')}</p>
              )}
            </div>
          </div>
        </div>

        {/* SECTION 4: Konu Dağılımı & Öbekler (Clustered Topics Progress Bars) */}
        <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800/80 backdrop-blur-md space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-400" />
                {t('Konulara göre yorumlar')}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {t('Yorumların konu başlıklarına göre dağılımı')}
              </p>
            </div>
            <Link
              href={`/projects/${projectId}`}
              className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 print:hidden"
            >
              {t('Yorumlara git')} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {clusters.slice(0, 5).map(cluster => {
              const clusterPct = totalCount > 0 ? Math.round((cluster.reviewCount / totalCount) * 100) : 0;
              const isSelected = selectedClusterId === cluster.id;

              return (
                <div
                  key={cluster.id}
                  onClick={() => setSelectedClusterId(isSelected ? null : cluster.id)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                    isSelected ? 'bg-slate-800/90 border-emerald-500/40' : 'bg-slate-900/80 border-slate-800/70 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white">{cluster.topic}</span>
                      <span className="text-[11px] text-slate-400">({t('{0} yorum)', cluster.reviewCount)}</span>
                      {cluster.criticalCount > 0 && (
                        <span className="text-[10px] bg-rose-500/15 text-rose-300 border border-rose-500/30 px-1.5 py-0.5 rounded font-medium">
                          {t('{0} Acil', cluster.criticalCount)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-slate-400 text-[11px]">{t('Ort. Puan:')} <strong className="text-slate-200">{cluster.avgRating.toFixed(1)}⭐</strong></span>
                      <span className="font-mono text-emerald-400 font-semibold">{percent(clusterPct)}</span>
                    </div>
                  </div>

                  {/* Horizontal Progress Bar */}
                  <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${Math.max(clusterPct, 4)}%` }}
                      className={`h-full rounded-full transition-all duration-500 ${
                        cluster.criticalCount > 0 ? 'bg-gradient-to-r from-amber-500 to-rose-500' : 'bg-gradient-to-r from-emerald-500 to-teal-400'
                      }`}
                    />
                  </div>

                  {/* Description / Expanded Details */}
                  <p className="text-[11px] text-slate-400 mt-2">
                    {cluster.description}
                  </p>

                  {/* Expanded on screen: every review, most urgent first. On paper: always the 3 most
                      urgent, whatever is expanded on screen, so the PDF does not depend on UI state. */}
                  {cluster.reviews.length > 0 && (() => {
                    const sorted = [...cluster.reviews].sort((x, y) => (y.urgency_score || 0) - (x.urgency_score || 0));
                    return (
                      <ul
                        className={`mt-3 pt-3 border-t border-slate-800/80 space-y-2 ${isSelected ? '' : 'hidden print:block'}`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {sorted.map((r, idx) => (
                          <li key={r.review_id} className={idx >= 3 ? 'print:hidden' : ''}>
                            <Link
                              href={`/projects/${projectId}?status=ALL&r=${encodeURIComponent(r.review_id)}`}
                              className="block text-xs bg-slate-950/40 hover:bg-slate-950/70 p-3 rounded-lg transition-colors"
                            >
                              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 mb-1">
                                <span>
                                  <span className="text-amber-400">{'★'.repeat(r.rating)}</span> · {r.platform === 'iOS' ? 'App Store' : 'Google Play'} · {r.user_name || t('Kullanıcı')}
                                </span>
                                {(r.urgency_score || 0) >= 4 && <span className="text-rose-400 font-medium">{urgencyLabel(r.urgency_score)}</span>}
                              </div>
                              <p className="text-slate-300 leading-relaxed">&ldquo;{r.original_text || r.summary}&rdquo;</p>
                            </Link>
                          </li>
                        ))}
                        {sorted.length > 3 && (
                          <li className="hidden print:block text-[11px] text-slate-500 pl-1">{t('ve')} {t('{0} yorum daha', sorted.length - 3)}</li>
                        )}
                      </ul>
                    );
                  })()}
                </div>
              );
            })}
          </div>
        </div>

        {/* SECTION 5: En Çok Talep Edilen 3 Fırsat & Önümüzdeki Sprint Tavsiyeleri */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          
          {/* Top Opportunities Card */}
          <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800/80 backdrop-blur-md space-y-4">
            <div className="flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-teal-400" />
              <h3 className="text-sm font-bold text-white">{t('Öne çıkan özellik talepleri')}</h3>
            </div>
            <div className="space-y-2.5">
              {opportunities.slice(0, 3).map((item) => (
                <div key={item.review_id} className="p-3 rounded-xl bg-slate-950/50 border border-slate-800/70 text-xs">
                  <p className="text-slate-200 font-medium mb-1">{item.pm_insight?.feature_opportunity}</p>
                  <p className="text-[11px] text-slate-400 line-clamp-2 print:line-clamp-none">
                    &ldquo;{item.original_text}&rdquo; · {item.platform}
                  </p>
                </div>
              ))}
              {opportunities.length === 0 && (
                <p className="text-xs text-slate-500">{t('Bu dönemde yeni özellik isteyen yorum yok.')}</p>
              )}
            </div>
          </div>

          {/* Sprint Action Plan for Team Lead */}
          <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900/80 to-slate-950 border border-slate-800/80 backdrop-blur-md space-y-4">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-bold text-white">{t('Sıradaki işler için öneriler')}</h3>
            </div>
            
            <ol className="space-y-3 text-xs">
              {insights.risks.filter(r => r.action).slice(0, 3).map((r, idx) => (
                <li key={r.clusterId} className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-500/15 text-emerald-400 font-bold flex items-center justify-center text-[10px] shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <div>
                    <strong className="text-slate-200 block">{r.topic}</strong>
                    <span className="text-slate-400 text-[11px]">{r.action}</span>
                  </div>
                </li>
              ))}
              {insights.risks.every(r => !r.action) && (
                <li className="text-slate-500">{t('Önerilecek aksiyon yok: öncelikli bir sorun görünmüyor.')}</li>
              )}
            </ol>

            <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 text-[11px] text-slate-400 flex items-center gap-2">
              <Info className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{t('Öneriler, her konudaki en acil yorumun AI teknik değerlendirmesinden alınır.')}</span>
            </div>
          </div>

        </div>

        </>)}
      </div>
    </div>
  );
}
