import type { PMPersonaDef } from '../lib/pm-personas';
import type { AnalyzedReview } from '../lib/types';

/**
 * One expert's opinion on a review (product, growth, design, engineering or compliance).
 * The expert's role comes from src/lib/pm-personas.ts. Answers in JSON. Used by src/lib/pm-skills.ts.
 */
export function expertReviewPrompt({ persona, review, originalText, opp, businessContext }: {
  persona: PMPersonaDef;
  review: AnalyzedReview;
  originalText: string;
  /** The opportunity found in the analysis, or the summary. */
  opp: string;
  businessContext?: string;
}): string {
  return `${persona.systemPrompt}

İNCELENECEK ÜRÜN GERİ BİLDİRİMİ VE KULLANICI SESİ:
- Uygulama / Platform: ${review.platform} (v${review.app_version || 'N/A'}, Puan: ${review.rating}/5★)
- Kullanıcı Yorumu: "${originalText}"
- Birincil Kategori: ${review.primary_category}
- Mevcut PM Çıkarımı: "${review.pm_insight?.key_takeaway || 'N/A'}"
- Önerilen Fırsat: "${opp}"
${businessContext ? `\nŞİRKET / PROJE BAĞLAMI:\n${businessContext}\n` : ''}

GÖREV:
Yukarıdaki uzmanlık rolünü (persona) birebir üstlenerek bu fikri derinleştir.
Analizini hem üst yönetimin hem de yazılım/tasarım ekiplerinin hemen anlayabileceği, uygulanabilir ve son derece profesyonel bir üslupla hazırla.

Aşağıdaki JSON şemasına harfiyen uyarak yanıt ver:
{
  "featureTitle": "Kısa, çarpıcı özellik/çözüm başlığı (örn: Akıllı Biyometrik Onboarding & Safe-Mode Giriş)",
  "analysisMarkdown": "Markdown formatında detaylı, başlıkları ve maddeleri olan persona analizi (RICE puanlaması, akışlar, hipotezler vb.)",
  "keyActionItems": ["1. Aksiyon adımı", "2. Aksiyon adımı", "3. Aksiyon adımı"],
  "priorityRating": "CRITICAL_P0" | "HIGH_P1" | "MEDIUM_P2" | "LOW_P3"
}`;
}
