import { getGeminiKey } from './app-settings';
import { geminiGenerate } from './gemini';
import { AnalyzedReview, AIProvider } from './types';
import { PM_PERSONAS, PMPersonaId, PMPersonaDef, DeepDiveResponse } from './pm-personas';

export { PM_PERSONAS };
export type { PMPersonaId, PMPersonaDef, DeepDiveResponse };

export async function executePMDeepDive(
  review: AnalyzedReview,
  personaId: PMPersonaId,
  config?: { provider?: AIProvider; apiKey?: string; model?: string; businessContext?: string }
): Promise<DeepDiveResponse> {
  const persona = PM_PERSONAS[personaId] || PM_PERSONAS.lead_pm;
  const originalText = review.original_text || review.summary;
  const opp = review.pm_insight?.feature_opportunity || review.summary || 'Özellik iyileştirmesi';

  const prompt = `${persona.systemPrompt}

İNCELENECEK ÜRÜN GERİ BİLDİRİMİ VE KULLANICI SESİ:
- Uygulama / Platform: ${review.platform} (v${review.app_version || 'N/A'}, Puan: ${review.rating}/5★)
- Kullanıcı Yorumu: "${originalText}"
- Birincil Kategori: ${review.primary_category}
- Mevcut PM Çıkarımı: "${review.pm_insight?.key_takeaway || 'N/A'}"
- Önerilen Fırsat: "${opp}"
${config?.businessContext ? `\nŞİRKET / PROJE BAĞLAMI:\n${config.businessContext}\n` : ''}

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

  const provider = config?.provider || 'gemini';
  const apiKey = config?.apiKey || getGeminiKey();

  if (apiKey) {
    try {
      const model = config?.model || 'gemini-2.5-flash';
      const response = await geminiGenerate({
        apiKey,
        label: 'PM Skills',
        model,
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: { responseMimeType: 'application/json' }
      });

      const parsed = JSON.parse(response.text || '{}');
      if (parsed.analysisMarkdown) {
        return {
          personaId: persona.id,
          personaName: persona.name,
          personaTitle: persona.title,
          personaAvatar: persona.avatar,
          featureTitle: parsed.featureTitle || opp,
          analysisMarkdown: parsed.analysisMarkdown,
          keyActionItems: parsed.keyActionItems || ['Detaylı analiz dokümanı hazırlandı.'],
          priorityRating: parsed.priorityRating || (review.urgency_score >= 4 ? 'HIGH_P1' : 'MEDIUM_P2')
        };
      }
    } catch (err: any) {
      console.warn('[PM Deep Dive] Gemini API Error, using heuristic synthesis:', err.message);
    }
  }

  // Fallback intelligent offline synthesis
  return {
    personaId: persona.id,
    personaName: persona.name,
    personaTitle: persona.title,
    personaAvatar: persona.avatar,
    featureTitle: opp,
    analysisMarkdown: `### ${persona.title} Gözünden Stratejik Değerlendirme

**1. Temel Odak ve Fırsat:**
Kullanıcının ilettiği *" ${originalText.slice(0, 80)}... "* geri bildirimi incelendiğinde, bu durumun çözümü için **${opp}** geliştirmesi kritik bir kaldıraç noktasıdır.

**2. ${persona.name} Tavsiyesi:**
- Kullanıcı sürtünmesini azaltmak için sonraki sprint planlamasına dahil edilmeli.
- İlgili analitik event'leri tanımlanarak retention üzerindeki etkisi takip edilmeli.
- Mobil platform kısıtlamaları ve mağaza kuralları doğrulanarak MVP kapsamı dar tutulmalı.`,
    keyActionItems: [
      `User story ve MVP sınırlarını netleştir.`,
      `Benzer kullanıcı yorumlarını bu küme ile ilişkilendir.`,
      `Tasarım ve backend ekipleriyle fizibilite oturumu yap.`
    ],
    priorityRating: review.urgency_score >= 4 ? 'HIGH_P1' : 'MEDIUM_P2'
  };
}
