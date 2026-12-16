import { getGeminiKey } from './app-settings';
import { getAppContext } from './store-listing';
import fs from 'fs';
import { DATA_DIR, PROJECTS_DIR } from './data-dir';
import path from 'path';
import { geminiGenerate } from './gemini';
import { computeOverviewInsights } from './overview-insights';
import { categoryLabel } from './review-labels';
import { AnalyzedReview, ProjectSettings } from './types';
import { readProjectReviews, getProjectById } from './storage';
import { t } from './i18n';


function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(PROJECTS_DIR)) fs.mkdirSync(PROJECTS_DIR, { recursive: true });
}

export interface MonthlyReportKPIs {
  month: string; // "2026-10"
  monthLabel: string; // "Ekim 2026"
  previousMonth?: string; // "2026-09"
  previousMonthLabel?: string; // "Eylül 2026"

  reviewCount: number;
  reviewCountPrev: number;
  reviewCountDeltaPct: number;

  avgRating: number;
  avgRatingPrev: number;
  avgRatingDelta: number;

  sentimentBreakdown: {
    positive: number;
    neutral: number;
    negative: number;
    positivePct: number;
    neutralPct: number;
    negativePct: number;
  };
  sentimentDeltaPosPct: number;

  criticalIssuesCount: number;
  criticalIssuesPrev: number;
  criticalIssuesDeltaPct: number;

  solvedCount: number;
  solvedRatePct: number;

  platformBreakdown: {
    ios: { count: number; avgRating: number };
    android: { count: number; avgRating: number };
  };

  topCategories: {
    category: string;
    count: number;
    pct: number;
    avgRating: number;
  }[];

  versionHealth: {
    version: string;
    count: number;
    avgRating: number;
  }[];

  weeklyDistribution: {
    weekLabel: string;
    count: number;
    avgRating: number;
    criticalCount: number;
  }[];
}

export interface MonthlyExecutiveBrief {
  executiveHeadline: string;
  healthVerdict: 'EXCELLENT' | 'IMPROVING' | 'STABLE' | 'NEEDS_ATTENTION' | 'CRITICAL';
  verdictSummary: string;

  topWins: {
    title: string;
    impact: string;
    quote?: string;
  }[];

  topFrictionPoints: {
    title: string;
    affectedArea: string;
    churnRisk: 'HIGH' | 'MEDIUM' | 'LOW';
    quote?: string;
  }[];

  topFeatureOpportunities: {
    title: string;
    suggestedAction: string;
    userDemandLevel: string;
  }[];

  strategicActionPlan: {
    step: number;
    priority: 'P0' | 'P1' | 'P2';
    team: 'Product' | 'Mobile iOS/Android' | 'Backend / Core' | 'CX / Support';
    action: string;
    expectedOutcome: string;
  }[];

  rawMarkdown?: string;
  generatedAt: string;
  isAiGenerated: boolean;
}

export type ReportPlatform = 'ALL' | 'iOS' | 'Android';

export function parseReportPlatform(value: unknown): ReportPlatform {
  return value === 'iOS' || value === 'Android' ? value : 'ALL';
}

/**
 * Store to show when the caller did not pick one: the store with more reviews in that month.
 * Reports are read per store; the combined 'ALL' report stays available to the API only.
 */
export function defaultReportPlatform(reviews: AnalyzedReview[], month?: string): 'iOS' | 'Android' {
  const target = month || getAvailableMonths(reviews)[0];
  const inMonth = reviews.filter(r => (r.date || '').slice(0, 7) === target);
  const ios = inMonth.filter(r => r.platform === 'iOS').length;
  return ios > inMonth.length - ios ? 'iOS' : 'Android';
}

const PLATFORM_STORE_NAME: Record<ReportPlatform, string> = {
  get ALL() { return t('App Store ve Google Play'); },
  get iOS() { return t('yalnızca App Store (iOS)'); },
  get Android() { return t('yalnızca Google Play (Android)'); },
};

/** Cache key: the plain month for both stores (keeps existing reports), month:platform otherwise. */
function reportCacheKey(month: string, platform: ReportPlatform) {
  return platform === 'ALL' ? month : `${month}:${platform}`;
}

export interface MonthlyReport {
  projectId: string;
  month: string;
  /** Which store the report covers; missing on reports saved before store filtering existed. */
  platform?: ReportPlatform;
  monthLabel: string;
  kpis: MonthlyReportKPIs;
  brief: MonthlyExecutiveBrief;
  highlightedReviews: {
    positive: AnalyzedReview[];
    critical: AnalyzedReview[];
    opportunities: AnalyzedReview[];
  };
}

const TR_MONTHS: Record<string, string> = {
  get '01'() { return t('Ocak'); },
  get '02'() { return t('Şubat'); },
  get '03'() { return t('Mart'); },
  get '04'() { return t('Nisan'); },
  get '05'() { return t('Mayıs'); },
  get '06'() { return t('Haziran'); },
  get '07'() { return t('Temmuz'); },
  get '08'() { return t('Ağustos'); },
  get '09'() { return t('Eylül'); },
  get '10'() { return t('Ekim'); },
  get '11'() { return t('Kasım'); },
  get '12'() { return t('Aralık'); }
};

export function formatMonthLabel(monthKey: string): string {
  // monthKey: "YYYY-MM"
  const [year, month] = monthKey.split('-');
  if (!year || !month) return monthKey;
  const name = TR_MONTHS[month] || month;
  return `${name} ${year}`;
}

export function getPreviousMonthKey(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  let year = parseInt(yearStr, 10);
  let month = parseInt(monthStr, 10);
  if (isNaN(year) || isNaN(month)) return '';
  month -= 1;
  if (month < 1) {
    month = 12;
    year -= 1;
  }
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function getAvailableMonths(reviews: AnalyzedReview[]): string[] {
  const set = new Set<string>();
  reviews.forEach(r => {
    if (r.date) {
      const key = r.date.slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(key)) {
        set.add(key);
      }
    }
  });

  // If no date found, fallback to current month
  if (set.size === 0) {
    const nowKey = new Date().toISOString().slice(0, 7);
    set.add(nowKey);
  }

  return Array.from(set).sort().reverse();
}

export function computeMonthlyKPIs(reviews: AnalyzedReview[], targetMonth: string): MonthlyReportKPIs {
  const prevMonth = getPreviousMonthKey(targetMonth);

  const monthReviews = reviews.filter(r => (r.date || '').slice(0, 7) === targetMonth);
  const prevReviews = reviews.filter(r => (r.date || '').slice(0, 7) === prevMonth);

  const reviewCount = monthReviews.length;
  const reviewCountPrev = prevReviews.length;
  const reviewCountDeltaPct = reviewCountPrev > 0
    ? Math.round(((reviewCount - reviewCountPrev) / reviewCountPrev) * 100)
    : 0;

  const avgRating = reviewCount > 0
    ? Number((monthReviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount).toFixed(2))
    : 0;
  const avgRatingPrev = reviewCountPrev > 0
    ? Number((prevReviews.reduce((sum, r) => sum + r.rating, 0) / reviewCountPrev).toFixed(2))
    : 0;
  const avgRatingDelta = Number((avgRating - avgRatingPrev).toFixed(2));

  // Sentiment
  const posCount = monthReviews.filter(r => r.sentiment === 'POSITIVE').length;
  const neuCount = monthReviews.filter(r => r.sentiment === 'NEUTRAL').length;
  const negCount = monthReviews.filter(r => r.sentiment === 'NEGATIVE').length;

  const posPct = reviewCount > 0 ? Math.round((posCount / reviewCount) * 100) : 0;
  const neuPct = reviewCount > 0 ? Math.round((neuCount / reviewCount) * 100) : 0;
  const negPct = reviewCount > 0 ? Math.round((negCount / reviewCount) * 100) : 0;

  const prevPosCount = prevReviews.filter(r => r.sentiment === 'POSITIVE').length;
  const prevPosPct = reviewCountPrev > 0 ? Math.round((prevPosCount / reviewCountPrev) * 100) : 0;
  const sentimentDeltaPosPct = posPct - prevPosPct;

  // Critical issues (urgency >= 4 or bug with negative sentiment)
  const isCritical = (r: AnalyzedReview) => r.urgency_score >= 4 || (r.primary_category === 'BUG_CRASH' && r.sentiment === 'NEGATIVE');
  const criticalIssuesCount = monthReviews.filter(isCritical).length;
  const criticalIssuesPrev = prevReviews.filter(isCritical).length;
  const criticalIssuesDeltaPct = criticalIssuesPrev > 0
    ? Math.round(((criticalIssuesCount - criticalIssuesPrev) / criticalIssuesPrev) * 100)
    : 0;

  // Solved count
  const solvedCount = monthReviews.filter(r => r.status === 'SOLVED').length;
  const solvedRatePct = reviewCount > 0 ? Math.round((solvedCount / reviewCount) * 100) : 0;

  // Platform
  const ios = monthReviews.filter(r => r.platform === 'iOS');
  const android = monthReviews.filter(r => r.platform === 'Android');
  const platformBreakdown = {
    ios: {
      count: ios.length,
      avgRating: ios.length > 0 ? Number((ios.reduce((s, r) => s + r.rating, 0) / ios.length).toFixed(2)) : 0
    },
    android: {
      count: android.length,
      avgRating: android.length > 0 ? Number((android.reduce((s, r) => s + r.rating, 0) / android.length).toFixed(2)) : 0
    }
  };

  // Categories
  const catMap: Record<string, { count: number; ratingSum: number }> = {};
  monthReviews.forEach(r => {
    const cat = r.primary_category || 'OTHER';
    if (!catMap[cat]) catMap[cat] = { count: 0, ratingSum: 0 };
    catMap[cat].count++;
    catMap[cat].ratingSum += r.rating;
  });

  const topCategories = Object.entries(catMap)
    .map(([category, val]) => ({
      category,
      count: val.count,
      pct: reviewCount > 0 ? Math.round((val.count / reviewCount) * 100) : 0,
      avgRating: val.count > 0 ? Number((val.ratingSum / val.count).toFixed(1)) : 0
    }))
    .sort((a, b) => b.count - a.count);

  // Versions
  const verMap: Record<string, { count: number; ratingSum: number }> = {};
  monthReviews.forEach(r => {
    const ver = r.app_version && r.app_version !== 'unknown' ? r.app_version : 'unknown';
    if (!verMap[ver]) verMap[ver] = { count: 0, ratingSum: 0 };
    verMap[ver].count++;
    verMap[ver].ratingSum += r.rating;
  });

  const versionHealth = Object.entries(verMap)
    .map(([version, val]) => ({
      version,
      count: val.count,
      avgRating: val.count > 0 ? Number((val.ratingSum / val.count).toFixed(1)) : 0
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  // Weekly breakdown (1-7, 8-14, 15-21, 22-end)
  const weekBuckets = [
    { label: '1 - 7 ' + (TR_MONTHS[targetMonth.split('-')[1]] || ''), min: 1, max: 7, count: 0, ratingSum: 0, critical: 0 },
    { label: '8 - 14 ' + (TR_MONTHS[targetMonth.split('-')[1]] || ''), min: 8, max: 14, count: 0, ratingSum: 0, critical: 0 },
    { label: '15 - 21 ' + (TR_MONTHS[targetMonth.split('-')[1]] || ''), min: 15, max: 21, count: 0, ratingSum: 0, critical: 0 },
    { label: '22 - 31 ' + (TR_MONTHS[targetMonth.split('-')[1]] || ''), min: 22, max: 31, count: 0, ratingSum: 0, critical: 0 }
  ];

  monthReviews.forEach(r => {
    if (r.date) {
      const day = parseInt(r.date.slice(8, 10), 10);
      const b = weekBuckets.find(bucket => day >= bucket.min && day <= bucket.max);
      if (b) {
        b.count++;
        b.ratingSum += r.rating;
        if (isCritical(r)) b.critical++;
      }
    }
  });

  const weeklyDistribution = weekBuckets.map(b => ({
    weekLabel: b.label,
    count: b.count,
    avgRating: b.count > 0 ? Number((b.ratingSum / b.count).toFixed(1)) : 0,
    criticalCount: b.critical
  }));

  return {
    month: targetMonth,
    monthLabel: formatMonthLabel(targetMonth),
    previousMonth: prevMonth,
    previousMonthLabel: formatMonthLabel(prevMonth),
    reviewCount,
    reviewCountPrev,
    reviewCountDeltaPct,
    avgRating,
    avgRatingPrev,
    avgRatingDelta,
    sentimentBreakdown: {
      positive: posCount,
      neutral: neuCount,
      negative: negCount,
      positivePct: posPct,
      neutralPct: neuPct,
      negativePct: negPct
    },
    sentimentDeltaPosPct,
    criticalIssuesCount,
    criticalIssuesPrev,
    criticalIssuesDeltaPct,
    solvedCount,
    solvedRatePct,
    platformBreakdown,
    topCategories,
    versionHealth,
    weeklyDistribution
  };
}

export function getHighlightedReviewsForMonth(reviews: AnalyzedReview[], targetMonth: string) {
  const monthReviews = reviews.filter(r => (r.date || '').slice(0, 7) === targetMonth);

  // Praised = positive and well rated, longest first: "iyi" says less than a real sentence.
  const positive = monthReviews
    .filter(r => r.rating >= 4 && r.sentiment === 'POSITIVE')
    .sort((a, b) => (b.original_text || '').length - (a.original_text || '').length)
    .slice(0, 4);

  const critical = monthReviews
    .filter(r => r.urgency_score >= 4 || (r.primary_category === 'BUG_CRASH' && r.sentiment === 'NEGATIVE'))
    .sort((a, b) => b.urgency_score - a.urgency_score)
    .slice(0, 4);

  // Only reviews that actually ask for something: the AI writes an "opportunity" for every review.
  const opportunities = monthReviews
    .filter(r => r.primary_category === 'FEATURE_REQUEST' && r.pm_insight?.feature_opportunity?.trim())
    .slice(0, 4);

  return { positive, critical, opportunities };
}

// Storage for saved monthly reports
export function getProjectMonthlyReportsPath(projectId: string): string {
  ensureDirs();
  return path.join(PROJECTS_DIR, `${projectId}_monthly_reports.json`);
}

export function readProjectMonthlyReports(projectId: string): Record<string, MonthlyReport> {
  ensureDirs();
  const filePath = getProjectMonthlyReportsPath(projectId);
  if (fs.existsSync(filePath)) {
    try {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    } catch {
      return {};
    }
  }
  return {};
}

export function saveProjectMonthlyReport(projectId: string, report: MonthlyReport): void {
  ensureDirs();
  const reports = readProjectMonthlyReports(projectId);
  reports[reportCacheKey(report.month, report.platform || 'ALL')] = report;
  const filePath = getProjectMonthlyReportsPath(projectId);
  fs.writeFileSync(filePath, JSON.stringify(reports, null, 2), 'utf-8');
}

// AI Monthly Executive Brief Generator
export async function generateMonthlyExecutiveBrief(
  project: ProjectSettings,
  kpis: MonthlyReportKPIs,
  monthReviews: AnalyzedReview[],
  platform: ReportPlatform = 'ALL'
): Promise<MonthlyExecutiveBrief> {
  const apiKey = project.aiApiKey || getGeminiKey();

  const sampleReviews = monthReviews.slice(0, 20).map(r => ({
    rating: r.rating,
    sentiment: r.sentiment,
    category: r.primary_category,
    urgency: r.urgency_score,
    text: r.original_text || r.summary,
    pm_takeaway: r.pm_insight?.key_takeaway,
    feature_opp: r.pm_insight?.feature_opportunity
  }));

  const appContext = await getAppContext(project.id);
  const prompt = `Sen Mobil Ürün Yönetimi ve Voice of Customer (VoC) Direktörüsün.
Aşağıdaki aylık mobil uygulama kullanıcı geri bildirimi ve telemetri verilerini inceleyerek üst düzey yöneticiler (C-Level, VP of Product, Engineering Lead) için profesyonel bir AYLIK YÖNETİCİ BÜLTENİ (Monthly Executive Brief) hazırla.

PROJE BİLGİLERİ:
- Uygulama: ${project.name}
- Kapsam: ${PLATFORM_STORE_NAME[platform]} yorumları${platform !== 'ALL' ? ' (diğer mağazadan hiç söz etme, platform karşılaştırması yapma)' : ''}
- Rapor Dönemi: ${kpis.monthLabel}
- Karşılaştırılan Önceki Dönem: ${kpis.previousMonthLabel}
${appContext}

METRİKLER (MoM Karşılaştırmalı):
- Toplam Yorum Hacmi: ${kpis.reviewCount} (Önceki Ay: ${kpis.reviewCountPrev}, Değişim: %${kpis.reviewCountDeltaPct > 0 ? '+' : ''}${kpis.reviewCountDeltaPct})
- Ortalama Mağaza Puanı: ${kpis.avgRating}★ / 5.0 (Önceki Ay: ${kpis.avgRatingPrev}★, Fark: ${kpis.avgRatingDelta > 0 ? '+' : ''}${kpis.avgRatingDelta})
- Duygu Dağılımı: %${kpis.sentimentBreakdown.positivePct} Pozitif (%${kpis.sentimentDeltaPosPct > 0 ? '+' : ''}${kpis.sentimentDeltaPosPct} MoM), %${kpis.sentimentBreakdown.neutralPct} Nötr, %${kpis.sentimentBreakdown.negativePct} Negatif
- Kritik Hata & Çökme Sayısı (Urgency 4-5): ${kpis.criticalIssuesCount} adet (%${kpis.criticalIssuesDeltaPct > 0 ? '+' : ''}${kpis.criticalIssuesDeltaPct} MoM)
- Çözüm/Yanıtlanma Oranı: %${kpis.solvedRatePct}
- Platform Dağılımı: iOS: ${kpis.platformBreakdown.ios.avgRating}★ (${kpis.platformBreakdown.ios.count} yorum) | Android: ${kpis.platformBreakdown.android.avgRating}★ (${kpis.platformBreakdown.android.count} yorum)
- Baskın Kategoriler: ${kpis.topCategories.map(c => `${c.category} (%${c.pct})`).join(', ')}

ÖRNEK KULLANICI SESİ:
${JSON.stringify(sampleReviews, null, 2)}

Aşağıdaki JSON şemasına harfiyen uyarak yanıt ver:
{
  "executiveHeadline": "Çarpıcı ve profesyonel bir aylık özet manşeti (örn: 'Kimlik Doğrulama Sürtünmeleri CSAT'ı Baskılarken, Yeni Tasarım Memnuniyeti %18 Artırdı')",
  "healthVerdict": "EXCELLENT" | "IMPROVING" | "STABLE" | "NEEDS_ATTENTION" | "CRITICAL",
  "verdictSummary": "2-3 cümlelik üst düzey yönetici sağlık özeti.",
  "topWins": [
    {
      "title": "Kazanım Başlığı (örn: 'Hızlı Transfer Memnuniyeti')",
      "impact": "Kullanıcıların bu ay en çok övdüğü veya memnun kaldığı etki alanı.",
      "quote": "Kullanıcı alıntısı örneği"
    }
  ],
  "topFrictionPoints": [
    {
      "title": "Sürtünme / Churn Tehlikesi Başlığı (örn: 'NFC ile Kimlik Okuma Hatası')",
      "affectedArea": "Etkilenen modül (örn: 'Onboarding & KYC')",
      "churnRisk": "HIGH" | "MEDIUM" | "LOW",
      "quote": "Kullanıcı şikayet alıntısı"
    }
  ],
  "topFeatureOpportunities": [
    {
      "title": "Talep Edilen Özellik Başlığı",
      "suggestedAction": "PM ekibi için önerilen eylem",
      "userDemandLevel": "${t('Yüksek')} / ${t('Orta')} / ${t('Artışta')}"
    }
  ],
  "strategicActionPlan": [
    {
      "step": 1,
      "priority": "P0" | "P1" | "P2",
      "team": "Product" | "Mobile iOS/Android" | "Backend / Core" | "CX / Support",
      "action": "Gelecek ay için somut yapılması gereken aksiyon",
      "expectedOutcome": "Beklenen ölçülebilir sonuç"
    }
  ]
}`;

  if (apiKey) {
    try {
      const model = project.aiModel || 'gemini-2.5-flash';
      const response = await geminiGenerate({
        apiKey,
        label: 'Monthly Reports',
        model,
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: { responseMimeType: 'application/json' }
      });

      const parsed = JSON.parse(response.text || '{}');
      if (parsed.executiveHeadline && parsed.healthVerdict) {
        return {
          executiveHeadline: parsed.executiveHeadline,
          healthVerdict: parsed.healthVerdict,
          verdictSummary: parsed.verdictSummary || '',
          topWins: parsed.topWins || [],
          topFrictionPoints: parsed.topFrictionPoints || [],
          topFeatureOpportunities: parsed.topFeatureOpportunities || [],
          strategicActionPlan: parsed.strategicActionPlan || [],
          generatedAt: new Date().toISOString(),
          isAiGenerated: true
        };
      }
    } catch (err: any) {
      console.warn('[Monthly Reports] Gemini generation failed, using statistical synthesis:', err.message);
    }
  }

  // Intelligent fallback offline synthesis based on computed metrics
  const verdict: MonthlyExecutiveBrief['healthVerdict'] =
    kpis.avgRating >= 4.0 ? 'EXCELLENT'
    : kpis.avgRating >= 3.0 ? (kpis.avgRatingDelta >= 0 ? 'IMPROVING' : 'STABLE')
    : kpis.criticalIssuesCount > 10 ? 'CRITICAL'
    : 'NEEDS_ATTENTION';

  // Statistical brief: every line is computed from this month's reviews, nothing canned.
  const insights = computeOverviewInsights(monthReviews);
  const topCat = categoryLabel(kpis.topCategories[0]?.category);
  const bestQuote = monthReviews.find(r => r.rating === 5 && (r.original_text || '').length > 20)?.original_text;
  const risks = insights.risks.slice(0, 3);
  const requests = insights.requests.slice(0, 3);

  const actionPlan: MonthlyExecutiveBrief['strategicActionPlan'] = [];
  risks.filter(r => r.action).slice(0, 2).forEach(r => {
    actionPlan.push({
      step: actionPlan.length + 1,
      priority: r.criticalCount > 0 ? 'P0' : 'P1',
      team: 'Mobile iOS/Android',
      action: `${r.topic}: ${r.action}`,
      expectedOutcome: t('Bu konudaki {0} olumsuz yorumun gelecek ay azalması.', r.reviewCount)
    });
  });
  if (requests[0]) {
    actionPlan.push({
      step: actionPlan.length + 1,
      priority: 'P2',
      team: 'Product',
      action: t('"{0}" talebi için kapsam ve kullanıcı hikayesi çıkarılması.', requests[0].text),
      expectedOutcome: t('Talebin yol haritasında değerlendirilmesi.')
    });
  }
  const unanswered = monthReviews.filter(r => r.rating <= 2 && !r.reply_text).length;
  if (unanswered > 0) {
    actionPlan.push({
      step: actionPlan.length + 1,
      priority: 'P2',
      team: 'CX / Support',
      action: t('Mağazada cevaplanmamış {0} olumsuz yoruma cevap verilmesi.', unanswered),
      expectedOutcome: t('Kullanıcıların puanlarını güncelleme olasılığının artması.')
    });
  }

  return {
    executiveHeadline: t('{0}: ortalama {1}★, {2} yorum', kpis.monthLabel, kpis.avgRating, kpis.reviewCount),
    healthVerdict: verdict,
    verdictSummary: t('{0} boyunca {1} yorum analiz edildi. Ortalama puan {2}/5; en çok yorum "{3}" kategorisinde.', kpis.monthLabel, kpis.reviewCount, kpis.avgRating, topCat),
    topWins: insights.strengths.slice(0, 2).map((st, i) => ({
      title: st.topic,
      impact: t('{0} olumlu yorumda öne çıktı.', st.count),
      ...(i === 0 && bestQuote ? { quote: bestQuote } : {})
    })),
    topFrictionPoints: risks.map(r => ({
      title: r.topic,
      affectedArea: t('{0} olumsuz yorum{1}', r.reviewCount, r.criticalCount ? t(', {0} kritik', r.criticalCount) : ''),
      churnRisk: r.criticalCount >= 3 ? 'HIGH' : r.criticalCount > 0 ? 'MEDIUM' : 'LOW',
      quote: r.quote || ''
    })),
    topFeatureOpportunities: requests.map(r => ({
      title: r.text,
      suggestedAction: r.count > 1 ? t('{0} farklı yorumda istendi; yol haritasında değerlendirin.', r.count) : t('Tek yorumda istendi; benzer talepleri izleyin.'),
      userDemandLevel: r.count >= 3 ? t('Yüksek') : r.count === 2 ? t('Orta') : t('Düşük')
    })),
    strategicActionPlan: actionPlan,
    generatedAt: new Date().toISOString(),
    isAiGenerated: false
  };
}

// Full monthly report pipeline
export async function getOrGenerateMonthlyReport(
  projectId: string,
  targetMonth?: string,
  forceRegenerate: boolean = false,
  platform: ReportPlatform = 'ALL'
): Promise<MonthlyReport> {
  const project = getProjectById(projectId) || {
    id: projectId,
    name: projectId.toUpperCase(),
    description: '',
    iosAppId: '',
    androidPackageName: '',
    country: 'tr',
    language: 'tr',
    aiProvider: 'gemini',
    ingestion: { frequency: 'daily', defaultDateRangeDays: 30, defaultFetchCount: 50 },
    createdAt: '',
    updatedAt: ''
  };

  // A store report is computed from that store's reviews only, previous month included.
  const allReviews = readProjectReviews(projectId);
  const reviews = platform === 'ALL' ? allReviews : allReviews.filter(r => r.platform === platform);
  const availableMonths = getAvailableMonths(allReviews);
  const selectedMonth = targetMonth || availableMonths[0] || new Date().toISOString().slice(0, 7);
  const cacheKey = reportCacheKey(selectedMonth, platform);

  // Check cached report
  const cachedReports = readProjectMonthlyReports(projectId);
  if (!forceRegenerate && cachedReports[cacheKey]) {
    // Recompute real-time KPIs to guarantee fresh review counts while retaining saved AI brief
    const freshKpis = computeMonthlyKPIs(reviews, selectedMonth);
    const highlighted = getHighlightedReviewsForMonth(reviews, selectedMonth);
    const report: MonthlyReport = {
      ...cachedReports[cacheKey],
      platform,
      kpis: freshKpis,
      highlightedReviews: highlighted
    };
    return report;
  }

  // Generate new report
  const kpis = computeMonthlyKPIs(reviews, selectedMonth);
  const monthReviews = reviews.filter(r => (r.date || '').slice(0, 7) === selectedMonth);
  const brief = await generateMonthlyExecutiveBrief(project, kpis, monthReviews, platform);
  const highlightedReviews = getHighlightedReviewsForMonth(reviews, selectedMonth);

  const newReport: MonthlyReport = {
    projectId,
    month: selectedMonth,
    platform,
    monthLabel: kpis.monthLabel,
    kpis,
    brief,
    highlightedReviews
  };

  saveProjectMonthlyReport(projectId, newReport);
  return newReport;
}
