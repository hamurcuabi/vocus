import { getGeminiKey } from './app-settings';
import { geminiGenerate } from './gemini';
import { RawReview, AnalyzedReview, AIProvider } from './types';
import { GENERAL_AREA, findReviewTopic } from './review-topics';


export interface AIInferenceConfig {
  /** Throw when the AI cannot answer, instead of falling back to keyword rules. */
  aiOnly?: boolean;
  provider?: AIProvider;
  model?: string;
  apiKey?: string;
  projectId?: string;
  businessContext?: string;
}

/**
 * Synthesizes a professional, non-echoing PM takeaway without repeating raw review sentences.
 */
function synthesizeProfessionalTakeaway(rawText: string, rating: number): string {
  const t = rawText.toLowerCase();

  // 1. Pure praise & compliments (e.g. "güzel", "harika", "süper", "çok iyi", "teşekkürler")
  const isCompliment =
    t === 'güzel' ||
    t === 'cok guzel' ||
    t === 'çok güzel' ||
    t === 'harika' ||
    t === 'süper' ||
    t === 'super' ||
    t === 'mükemmel' ||
    t === 'mukemmel' ||
    t === 'iyi' ||
    t === 'çok iyi' ||
    t === 'cok iyi' ||
    t === 'başarılı' ||
    t === 'teşekkürler' ||
    t === 'on numara' ||
    (rating >= 4 && !t.includes('hata') && !t.includes('sorun') && !t.includes('açılmıyor') && !t.includes('çök') && (t.includes('güzel') || t.includes('harika') || t.includes('süper') || t.includes('mükemmel') || t.includes('seviyorum') || t.includes('teşekkür')));

  if (isCompliment) {
    if (t.includes('açıl') || t.includes('tekrar') || t.includes('geri')) {
      return 'Kullanıcı uygulamanın yeniden erişime açılmasından ve hizmetlerin normale dönmesinden yüksek memnuniyet duyuyor.';
    }
    return 'Kullanıcı genel uygulama performansı, işlem akıcılığı ve dijital bankacılık deneyiminden yüksek memnuniyet duyuyor.';
  }

  // Feature requests
  if (t.includes('gelsin') || t.includes('istiyoruz') || t.includes('eklenebilir') || t.includes('not ekleme') || t.includes('etiket')) {
    if (t.includes('not') || t.includes('etiket') || t.includes('açıklama')) {
      return 'Kullanıcı finansal harcama yönetimi için işlem altına not ve etiket ekleme ile yeni kart tasarımları talep ediyor.';
    }
    if (t.includes('nfc') || t.includes('temassız')) {
      return 'Kullanıcı fiziksel kart taşıma zorunluluğunu ortadan kaldıran mobil temassız NFC ödeme ve ek ulaşım kartı desteği talep ediyor.';
    }
    return 'Kullanıcı rekabetçi dijital bankacılık işlevlerini ve yeni finansal ürün geliştirmelerini talep ediyor.';
  }

  if (t.includes('yüz') || t.includes('selfie') || t.includes('liveness') || t.includes('eşleş')) {
    return 'Kart başvuru veya KYC doğrulamasında biyometrik yüz tanıma / canlılık testinin hatalı red vermesi kullanıcıda edinim tıkanıklığı yaratıyor.';
  }
  if (t.includes('nfc') || t.includes('çip') || t.includes('kimlik')) {
    return 'Kimlik doğrulama sürecinde NFC çip okuma veya kimlik tarama aşamasında teknik gecikme ve doğrulama hatası yaşanıyor.';
  }
  if (t.includes('kurye') || t.includes('agt') || t.includes('teslimat') || t.includes('gelmedi') || t.includes('3 ay')) {
    return 'Fiziksel kart kurye teslimatında gecikmeler ve lojistik takip entegrasyonunda kullanıcı deneyimi aksaklığı yaşanıyor.';
  }
  if (t.includes('troy') || t.includes('mastercard') || t.includes('şema')) {
    return 'Kart siparişi aşamasında yerel ödeme şeması (Troy) seçeneğinin şeffaf sunulmaması kullanıcı kaybına yol açıyor.';
  }
  if (t.includes('transfer') || t.includes('iban') || t.includes('havale') || t.includes('eft') || t.includes('fast')) {
    return 'Para transferi veya FAST / IBAN işlemlerinde işlem zaman aşımı veya bakiye yansıma gecikmesi yaşanıyor.';
  }
  if (t.includes('atm') || t.includes('para çek') || t.includes('para yatır')) {
    return 'Ortak ATM altyapısında para yatırma/çekme işlemi esnasında donanımsal ya da switch bağlantı kesintisi oluşuyor.';
  }
  if (t.includes('giriş') || t.includes('sms') || t.includes('şifre') || t.includes('login') || t.includes('kod') || t.includes('açılmıyor') || t.includes('atıyor')) {
    return 'Kullanıcı giriş veya 2FA SMS doğrulama aşamasında oturum açma döngüsüne veya yerel oturum kilitlenmesine takılıyor.';
  }
  if (t.includes('kapat') || t.includes('sil') || t.includes('üyelik') || t.includes('feshet')) {
    return 'Kullanıcı self-servis hesap kapatma, sözleşme feshi ve kişisel verilerin silinmesi akışına erişimde zorluk yaşıyor.';
  }
  if (t.includes('çöküyor') || t.includes('kapanıyor') || t.includes('donuyor')) {
    return 'Uygulama açılışında veya kritik sayfa geçişlerinde beklenmeyen çökme ve ANR donması meydana geliyor.';
  }
  if (t.includes('fatura') || t.includes('ödeme')) {
    return 'Fatura sorgulama veya anlaşmalı kurum ödeme entegrasyonunda servis yanıt vermiyor.';
  }

  if (rating <= 2) {
    return 'Kullanıcı arayüz akışında işlem tamamlamayı engelleyen bir sürtünme (friction) ve olumsuz deneyim bildirdi.';
  } else if (rating >= 4) {
    return 'Kullanıcı genel uygulama performansı, işlem hızı ve dijital bankacılık kolaylığından yüksek memnuniyet duyuyor.';
  }
  return 'Genel kullanıcı deneyimi ve uygulama işlevselliği hakkında nötr geri bildirim.';
}

/**
 * Deterministic analyzer used when the AI call is unavailable. Works only from the review text.
 * NEVER echoes raw review sentences into PM takeaways.
 */
export function analyzeReviewOffline(review: RawReview): AnalyzedReview {
  const rawText = (review.text || '').trim();
  const text = rawText.toLowerCase();
  const rating = review.rating || 3;
  const topic = findReviewTopic(text);

  let category: AnalyzedReview['primary_category'] = 'PRAISE';
  let sentiment: AnalyzedReview['sentiment'] = 'NEUTRAL';
  let urgency: AnalyzedReview['urgency_score'] = 1;
  const secondaryTags: string[] = [];

  let issueType: AnalyzedReview['dev_insight']['issue_type'] = 'None';
  let suspectedComponent = topic?.area ?? GENERAL_AREA;
  let reproductionHint = 'N/A';
  let recommendedAction = 'Gerekli aksiyon bulunmuyor.';
  let keyTakeaway = '';
  let featureOpportunity: string | null = null;

  // 1. HARD CRASH
  const isHardCrash = text.includes('çöküyor') || text.includes('kapanıyor') || (text.includes('donuyor') && text.includes('açılmıyor'));
  
  // 2. FEATURE REQUESTS (e.g. "gelsin", "istiyoruz", "not ekleme", "etiket")
  const isFeatureRequest = text.includes('gelsin') || text.includes('istiyoruz') || text.includes('eklenebilir') || text.includes('not ekleme') || text.includes('etiket') || text.includes('nfc ödeme');

  // 3. PURE PRAISE / COMPLIMENT
  const isPraise = !isFeatureRequest && !isHardCrash && rating >= 4 && (text.includes('iyiki') || text.includes('mükemmel') || text.includes('harika') || text.includes('süper') || text.includes('güzel') || text.includes('teşekkür') || text.includes('müq') || text.includes('başarılı') || text.includes('en iyi') || text.includes('kalite') || text.includes('seviyorum') || text.length <= 15) && !text.includes('hata') && !text.includes('arızalı') && !text.includes('açılmıyor');

  if (isFeatureRequest) {
    category = 'FEATURE_REQUEST';
    sentiment = rating >= 4 ? 'POSITIVE' : 'NEUTRAL';
    urgency = 2;
    issueType = 'None';
    reproductionHint = 'Yeni özellik talep akışı değerlendirmesi.';
    keyTakeaway = synthesizeProfessionalTakeaway(rawText, rating);

    if (text.includes('not') || text.includes('etiket')) {
      recommendedAction = 'İşlem detay ekranına harcama notlandırma/etiketleme eklenmesini değerlendirin.';
      featureOpportunity = 'Kullanıcıların harcamalarını kategorize edip not ekleyebileceği kişisel bütçe yönetimi özelliği ve Metal/Sticker kart ön siparişi.';
      secondaryTags.push('not_ekleme', 'etiket', 'yeni_kartlar');
    } else if (text.includes('nfc') || text.includes('temassız')) {
      recommendedAction = 'Mobil temassız ödeme (Host Card Emulation / Apple Pay & Google Wallet) fizibilitesi.';
      featureOpportunity = 'Fiziksel kart taşımadan telefondan doğrudan temassız mobil NFC ödeme yeteneği.';
      secondaryTags.push('nfc_ödeme', 'temassız');
    } else {
      recommendedAction = 'Ürün yol haritasında değerlendir.';
      featureOpportunity = 'Kullanıcı talep analizine dayalı özellik geliştirme.';
      secondaryTags.push('özellik_talebi');
    }

  } else if (isPraise || (rating >= 4 && !isHardCrash && !text.includes('hata') && !text.includes('arızalı'))) {
    category = 'PRAISE';
    sentiment = 'POSITIVE';
    urgency = 1;
    issueType = 'None';
    reproductionHint = 'Normal ve sorunsuz kullanıcı akışı.';
    recommendedAction = 'Pozitif deneyimi sürdür; kullanıcıyı mağazada yeni özellik ve kampanyaları denemeye yönlendir.';
    keyTakeaway = synthesizeProfessionalTakeaway(rawText, rating);
    featureOpportunity = 'Memnun kullanıcılara Arkadaşını Davet Et (Referral) veya uygulama içi değerlendirme akışı sunulması.';
    secondaryTags.push('memnuniyet', 'pozitif');
  } else if (isHardCrash) {
    category = 'BUG_CRASH';
    sentiment = 'NEGATIVE';
    urgency = 5;
    issueType = 'Crash';
    reproductionHint = 'Uygulama açılışında veya splash ekranında beklenmeyen çökme.';
    recommendedAction = 'Çökme raporlarında bu sürüm ve cihaz için kayıtları inceleyin.';
    keyTakeaway = synthesizeProfessionalTakeaway(rawText, rating);
    featureOpportunity = 'Açılış çökmelerinde otomatik safe-mode / cache temizleme mekanizması devreye alınması.';
    secondaryTags.push('çökme', 'donma');
  } else {
    keyTakeaway = synthesizeProfessionalTakeaway(rawText, rating);
    if (topic) {
      category = topic.category;
      sentiment = topic.category === 'FEATURE_REQUEST' && rating > 2 ? 'NEUTRAL' : 'NEGATIVE';
      urgency = topic.urgency;
      issueType = topic.issueType;
      reproductionHint = topic.trigger;
      recommendedAction = topic.action;
      featureOpportunity = topic.opportunity;
      secondaryTags.push(...topic.tags);
    } else {
      // General feedback
      if (rating <= 2) {
        category = 'UX_UI_ISSUE';
        sentiment = 'NEGATIVE';
        urgency = 3;
        issueType = 'Functional Bug';
        reproductionHint = 'Genel uygulama kullanımı.';
        recommendedAction = 'Kullanıcı geri bildirimini incele ve sorun detayları için iletişime geç.';
        featureOpportunity = 'Sorun bildiren kullanıcılar için hızlı geri bildirim ve destek formu.';
      } else {
        category = 'PRAISE';
        sentiment = 'NEUTRAL';
        urgency = 1;
        issueType = 'None';
        reproductionHint = 'N/A';
        recommendedAction = 'Geri bildirim arşivlendi.';
        featureOpportunity = 'Uygulama içi deneyim memnuniyet anketi ile NPS ölçümü.';
      }
    }
  }

  // Professional summary (no verbatim string slicing if we have a synthesis)
  const professionalSummary = keyTakeaway || (rawText.length > 85 ? rawText.substring(0, 85) + '...' : rawText);

  return {
    review_id: review.review_id,
    platform: review.platform,
    app_version: review.app_version || 'unknown',
    rating: review.rating,
    primary_category: category,
    secondary_tags: secondaryTags,
    sentiment,
    urgency_score: urgency,
    summary: professionalSummary,
    pm_insight: {
      key_takeaway: keyTakeaway,
      feature_opportunity: featureOpportunity
    },
    dev_insight: {
      issue_type: issueType,
      suspected_component: suspectedComponent,
      reproduction_hint: reproductionHint,
      recommended_action: recommendedAction
    },
    user_name: review.user_name,
    original_text: review.text,
    date: review.date,
    engine_type: 'HEURISTIC'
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
   - suspected_component: Yorumun ilgili olduğu ürün alanı; kullanıcının gözünden 2-4 kelimelik Türkçe bir isim (Örn: 'Giriş & Güvenlik', 'Ödemeler & Faturalar', 'Bildirim & Canlı Destek', 'Ana Ekran & Navigasyon'). Aynı konu için hep aynı ismi kullan.
   - reproduction_hint: Test adımı veya hatayı tetikleyen kullanıcı eylemi
   - recommended_action: Ekibin alabileceği somut aksiyon
   - Uygulamanın kaynak kodunu GÖRMÜYORSUN: dosya, sınıf, modül, klasör veya servis adı uydurma; yalnızca kullanıcının yaşadığı akış üzerinden konuş.
6. DİL: secondary_tags dahil bütün metin alanlarını Türkçe yaz.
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
            secondary_tags: Array.isArray(llm.secondary_tags) ? llm.secondary_tags : ['mobil'],
            sentiment: llm.sentiment || (raw.rating >= 4 ? 'POSITIVE' : 'NEGATIVE'),
            urgency_score: llm.urgency_score || (raw.rating <= 2 ? 4 : 1),
            summary: llm.summary || synthesizeProfessionalTakeaway(raw.text, raw.rating),
            pm_insight: {
              key_takeaway: llm.pm_insight?.key_takeaway || synthesizeProfessionalTakeaway(raw.text, raw.rating),
              feature_opportunity: llm.pm_insight?.feature_opportunity || null
            },
            dev_insight: {
              issue_type: llm.dev_insight?.issue_type || (raw.rating <= 2 ? 'Functional Bug' : 'None'),
              suspected_component: llm.dev_insight?.suspected_component || findReviewTopic(raw.text)?.area || GENERAL_AREA,
              reproduction_hint: llm.dev_insight?.reproduction_hint || 'İlgili akışta test gerçekleştirin.',
              recommended_action: llm.dev_insight?.recommended_action || 'İlgili akıştaki hata kayıtlarını inceleyin.'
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
