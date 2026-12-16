import { getGeminiKey } from './app-settings';
import { geminiGenerate } from './gemini';
import { RawReview, AnalyzedReview, AIProvider } from './types';
import { GENERAL_AREA, findReviewTopic, hasKeyword } from './review-topics';
import { getLang, t } from './i18n';


export interface AIInferenceConfig {
  /** Throw when the AI cannot answer, instead of falling back to keyword rules. */
  aiOnly?: boolean;
  provider?: AIProvider;
  model?: string;
  apiKey?: string;
  projectId?: string;
  businessContext?: string;
}

const CRASH = ['çöküyor', 'çöktü', 'kapanıyor', 'crash', 'keeps closing', 'closes itself', 'won’t open', "won't open"];
const REQUEST = ['gelsin', 'istiyoruz', 'eklenebilir', 'eklense', 'eklenmeli', 'keşke', 'please add', 'should add', 'would be nice', 'would be great', 'i wish'];
const TROUBLE = ['hata', 'sorun', 'arıza', 'açılmıyor', 'çalışmıyor', 'error', 'problem', 'bug', 'broken', 'not working', "doesn't work"];

/**
 * Keyword labels for when the AI is unavailable. Only sorts the review; it never claims to know
 * what the user meant, so the product and technical notes stay empty.
 */
export function analyzeReviewOffline(review: RawReview): AnalyzedReview {
  const rawText = (review.text || '').trim();
  const text = rawText.toLowerCase();
  const rating = review.rating || 3;
  const topic = findReviewTopic(text);
  const mentions = (words: string[]) => words.some((word) => hasKeyword(text, word));

  let category: AnalyzedReview['primary_category'];
  let urgency: AnalyzedReview['urgency_score'];
  let issueType: AnalyzedReview['dev_insight']['issue_type'] = 'None';
  if (mentions(CRASH)) {
    category = 'BUG_CRASH';
    urgency = 5;
    issueType = 'Crash';
  } else if (mentions(REQUEST)) {
    category = 'FEATURE_REQUEST';
    urgency = 2;
  } else if (rating >= 4 && !mentions(TROUBLE)) {
    category = 'PRAISE';
    urgency = 1;
  } else if (topic) {
    category = topic.category;
    urgency = topic.urgency;
    issueType = topic.issueType;
  } else {
    category = 'UX_UI_ISSUE';
    urgency = rating <= 2 ? 3 : 2;
  }

  return {
    review_id: review.review_id,
    platform: review.platform,
    app_version: review.app_version || 'unknown',
    rating: review.rating,
    primary_category: category,
    secondary_tags: [],
    sentiment: rating >= 4 ? 'POSITIVE' : rating === 3 ? 'NEUTRAL' : 'NEGATIVE',
    urgency_score: urgency,
    summary: rawText.length > 140 ? `${rawText.slice(0, 140).trimEnd()}…` : rawText,
    pm_insight: { key_takeaway: '', feature_opportunity: null },
    dev_insight: {
      issue_type: issueType,
      suspected_component: t(topic?.area ?? GENERAL_AREA),
      reproduction_hint: '',
      recommended_action: '',
    },
    user_name: review.user_name,
    original_text: review.text,
    date: review.date,
    engine_type: 'HEURISTIC',
  };
}

/**
 * Universal AI Batch Analyzer:
 * Analyses reviews with Gemini using the review text, the project's own business context and
 * past human corrections. Never uses the customer's source code or internal documents.
 * Strictly forbids echoing raw user text into PM Takeaway or Dev Insight.
 */
export async function analyzeReviewsBatch(
  reviews: RawReview[],
  config?: AIInferenceConfig
): Promise<AnalyzedReview[]> {
  if (!reviews || reviews.length === 0) return [];

  const apiKey = config?.apiKey || getGeminiKey();
  const projectId = config?.projectId || '';
  const customContext = config?.businessContext || '';

  // If Gemini API is available, perform batch LLM synthesis
  if (apiKey) {
    try {
      let modelName = config?.model || 'gemini-2.5-flash';
      if (modelName === 'gemini-1.5-flash' || modelName === 'gemini-2.0-flash') {
        modelName = 'gemini-2.5-flash';
      }

      // Load human Feedback / Triage Learning History
      const { readProjectFeedbackLogs } = await import('./storage');
      const feedbackLogs = readProjectFeedbackLogs(projectId);
      const triageCorrections = feedbackLogs
        .filter(f => ['CATEGORY_CORRECTION', 'URGENCY_CORRECTION', 'DEV_COMPONENT_CORRECTION'].includes(f.feedback_type))
        .slice(0, 8); // Top 8 most recent human corrections

      const humanFeedbackSection = triageCorrections.length > 0
        ? `\nÖĞRENİLMİŞ İNSAN DÜZELTMELERİ & GEÇMİŞ HATALARDAN ÇIKARILAN DERSLER (FEW-SHOT TRIAGE MEMORY):
Bu kurallar daha önce bir ürün yöneticisi/yazılımcı tarafından yapılan manuel düzeltmelerden çıkarılmıştır, bu örnekleri kesinlikle dikkate al:
` + triageCorrections.map(c => 
          `- Yorum: "${c.user_review_text?.slice(0, 100)}..." (Puan: ${c.user_rating}★)
   -> Düzeltme Tipi: ${c.feedback_type}
   -> Yapay Zeka Hatalı Değeri: "${c.original_value}" ===> İnsanın Düzelttiği Doğru Değer: "${c.corrected_value}"`
        ).join('\n') + '\n'
        : '';

      const prompt = `Sen kıdemli bir Mobil Ürün Yöneticisi (Lead PM) ve mobil teknik lidersin.
Aşağıda incelenen mobil uygulamanın özel bağlamı (Business Context), insan geri bildirimlerinden öğrenilen kurallar ve analiz edilecek gerçek kullanıcı yorumları bulunmaktadır.

${customContext ? `ÖZEL PROJE VE ŞİRKET BAĞLAMI (BUSINESS CONTEXT):\n${customContext}\n` : ''}

${humanFeedbackSection}

KESİN VE TAVİZSİZ ANALİZ KURALLARI:
1. KULLANICI YORUMUNU ASLA AYNEN KOPYALAMA VEYA PAPAĞAN GİBİ TEKRARLAMA!
   - 'Takeaway: Bir türlü kart vermedi...' gibi ham metin aktarımı KESİNLİKLE YASAKTIR.
   - Kullanıcının şikayetinin, övgüsünün veya talebinin arkasındaki ASIL ÜRÜN VE KULLANICI DENEYİMİ ETKİSİNİ profesyonel ürün yönetimi (PM) diliyle sentezle.
2. ÖZELLİK VE YENİLİK TALEPLERİ (FEATURE_REQUEST):
   - Kullanıcı 'gelsin', 'eklenebilir', 'olsa iyi olur', 'keşke olsa' gibi yeni işlev veya ürün talebinde bulunuyorsa:
     * primary_category: "FEATURE_REQUEST"
     * pm_insight.key_takeaway: Kullanıcının talep ettiği ürün özelliğini, kullanıcı ihtiyacını ve yaratacağı değeri analiz et.
     * pm_insight.feature_opportunity: Somut ve uygulanabilir ürün yol haritası fırsatı üret.
3. HATA VE ÇÖKME BİLDİRİMLERİ (BUG_CRASH, UX_UI_ISSUE, PAYMENT_SUBSCRIPTION):
   - Yüz tanıma/selfie: Biyometrik KYC canlılık (liveness) doğrulama hatası ve onboarding tıkanıklığı.
   - Giriş/Oturum döngüsü veya silip yükleme zorunluluğu: Oturum token cache bozulması, 2FA/OTP döngüsü. Fırsat: Safe-mode oturum sıfırlama ve kendini onarma (self-heal).
   - Kurye / Teslimat: Lojistik teslimat gecikmesi ve sipariş takip şeffaflığı.
4. ÖVGÜ VE MEMNUNİYET (PRAISE):
   - Kullanıcının marka sadakati, retention, değer önerisi memnuniyeti üzerine PM çıkarımı yap.
   - Fırsat: Referral (Arkadaşını Davet Et), uygulama mağazası puanlama veya NPS yönlendirmesi.
5. DEV INSIGHT:
   - issue_type: 'Crash' | 'Functional Bug' | 'Visual Bug' | 'Performance' | 'None'
   - suspected_component: Yorumun ilgili olduğu ürün alanı; kullanıcının gözünden 2-4 kelimelik ${getLang() === 'en' ? 'İngilizce' : 'Türkçe'} bir isim (Örn: ${['Giriş & Güvenlik', 'Ödemeler & Faturalar', 'Bildirim & Canlı Destek', 'Ana Ekran & Navigasyon'].map((area) => `'${t(area)}'`).join(', ')}). Aynı konu için hep aynı ismi kullan.
   - reproduction_hint: Test adımı veya hatayı tetikleyen kullanıcı eylemi
   - recommended_action: Ekibin alabileceği somut aksiyon
   - Uygulamanın kaynak kodunu GÖRMÜYORSUN: dosya, sınıf, modül, klasör veya servis adı uydurma; yalnızca kullanıcının yaşadığı akış üzerinden konuş.
6. DİL: secondary_tags dahil bütün metin alanlarını ${getLang() === 'en' ? 'İngilizce' : 'Türkçe'} yaz.
7. SUMMARY:
   - Durumu profesyonelce özetleyen 1 cümle (Ham metin DEĞİL).

Döndürülecek JSON Şeması (dizi halinde):
[
  {
    "review_id": "string",
    "primary_category": "BUG_CRASH" | "FEATURE_REQUEST" | "UX_UI_ISSUE" | "PERFORMANCE" | "PAYMENT_SUBSCRIPTION" | "PRAISE" | "SPAM_IRRELEVANT",
    "secondary_tags": ["string"],
    "sentiment": "POSITIVE" | "NEUTRAL" | "NEGATIVE",
    "urgency_score": 1 | 2 | 3 | 4 | 5,
    "summary": "string",
    "pm_insight": {
      "key_takeaway": "string",
      "feature_opportunity": "string"
    },
    "dev_insight": {
      "issue_type": "Crash" | "Functional Bug" | "Visual Bug" | "Performance" | "None",
      "suspected_component": "string",
      "reproduction_hint": "string",
      "recommended_action": "string"
    }
  }
]

Yorumlar:
${JSON.stringify(reviews.map((r) => ({
  review_id: r.review_id,
  platform: r.platform,
  rating: r.rating,
  text: r.text
})), null, 2)}
`;

      const { text: responseText } = await geminiGenerate({
        apiKey,
        model: modelName,
        contents: prompt,
        config: { responseMimeType: 'application/json' },
        label: 'AI Batch Analyzer',
      });

      const parsedResults: any[] = JSON.parse(responseText);

      if (Array.isArray(parsedResults) && parsedResults.length > 0) {
        const resultMap = new Map(parsedResults.map(p => [p.review_id, p]));

        return reviews.map(raw => {
          const llm = resultMap.get(raw.review_id);

          if (!llm) {
            // Fallback for single missing item in LLM response
            return analyzeReviewOffline(raw);
          }

          return {
            review_id: raw.review_id,
            platform: raw.platform,
            app_version: raw.app_version || 'unknown',
            rating: raw.rating,
            primary_category: llm.primary_category || (raw.rating >= 4 ? 'PRAISE' : 'UX_UI_ISSUE'),
            secondary_tags: Array.isArray(llm.secondary_tags) ? llm.secondary_tags : [],
            sentiment: llm.sentiment || (raw.rating >= 4 ? 'POSITIVE' : 'NEGATIVE'),
            urgency_score: llm.urgency_score || (raw.rating <= 2 ? 4 : 1),
            summary: llm.summary || raw.text,
            pm_insight: {
              key_takeaway: llm.pm_insight?.key_takeaway || '',
              feature_opportunity: llm.pm_insight?.feature_opportunity || null
            },
            dev_insight: {
              issue_type: llm.dev_insight?.issue_type || (raw.rating <= 2 ? 'Functional Bug' : 'None'),
              suspected_component: llm.dev_insight?.suspected_component || t(findReviewTopic(raw.text)?.area || GENERAL_AREA),
              reproduction_hint: llm.dev_insight?.reproduction_hint || '',
              recommended_action: llm.dev_insight?.recommended_action || ''
            },
            user_name: raw.user_name,
            original_text: raw.text,
            date: raw.date,
            engine_type: 'GEMINI_DEEP'
          };
        });
      }
    } catch (llmErr) {
      if (config?.aiOnly) throw llmErr;
      console.warn('[AI Batch Analyzer] Gemini LLM inference failed, gracefully falling back to deterministic analyzer:', llmErr);
    }
  }

  // Graceful offline fallback
  return reviews.map(analyzeReviewOffline);
}
