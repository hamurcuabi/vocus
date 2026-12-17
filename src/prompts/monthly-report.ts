import { t } from '../lib/i18n';
import type { MonthlyReportKPIs, ReportPlatform } from '../lib/monthly-reports';
import type { ProjectSettings } from '../lib/types';

const PLATFORM_STORE_NAME: Record<ReportPlatform, string> = {
  get ALL() { return t('App Store ve Google Play'); },
  get iOS() { return t('yalnızca App Store (iOS)'); },
  get Android() { return t('yalnızca Google Play (Android)'); },
};

/**
 * The month's brief for management: headline, health, wins, problems, requests and a plan.
 * Answers in JSON. Used by src/lib/monthly-reports.ts.
 */
export function monthlyBriefPrompt({ project, kpis, platform, appContext, sampleReviews }: {
  project: ProjectSettings;
  kpis: MonthlyReportKPIs;
  platform: ReportPlatform;
  /** What the store pages say about the app, from getAppContext. */
  appContext: string;
  sampleReviews: Record<string, unknown>[];
}): string {
  return `Sen Mobil Ürün Yönetimi ve Voice of Customer (VoC) Direktörüsün.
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
}
