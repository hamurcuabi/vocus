import type { CustomerPersona } from '../lib/customer-personas';

/**
 * Finds two new customer characters in the reviews that the existing ones do not cover.
 * Answers in JSON. Used by src/lib/customer-personas.ts.
 */
export function discoverPersonasPrompt({ appName, sampleReviews, existingPersonas }: {
  appName?: string;
  sampleReviews: { text: string; rating: number; category: string }[];
  existingPersonas: CustomerPersona[];
}): string {
  return `Sen Mobil Ürün Yönetimi ve Müşteri Segmentasyonu Uzmanısın.
Aşağıda ${appName || 'Mobil Uygulama'} projesine ait gerçek mağaza kullanıcı yorumları yer alıyor:
${JSON.stringify(sampleReviews, null, 2)}

MEVCUT PERSONA İSİMLERİ:
${existingPersonas.map(p => p.name + ' (' + p.segmentTitle + ')').join(', ')}

GÖREV:
Yukarıdaki yorumları inceleyerek, mevcut personaların TAMAMEN DIŞINDA KALAN, henüz temsil edilmemiş 2 FARKLI, ÇOK ÖZGÜN VE GERÇEKÇİ MÜŞTERİ PERSONASI keşfet ve oluştur.
Örneğin: "Yurt Dışında Yaşayan Gurbetçi", "Engelli / Erişilebilirlik İhtiyacı Olan Kullanıcı", "Özel Bankacılık / Yüksek Gelirli Müşteri", "Oyun İçi E-Pin Tüccarı", vb.

Aşağıdaki JSON şemasına harfiyen uyarak yanıt ver:
{
  "discoveredPersonas": [
    {
      "id": "benzersiz_id_slug",
      "name": "İsim Soyisim",
      "age": 35,
      "occupation": "Meslek",
      "avatar": "Tek bir emoji",
      "badgeColor": "border-blue-500/40 bg-blue-500/10 text-blue-300",
      "segmentTitle": "Segment Başlığı",
      "categoryGroup": "GENZ_DIGITAL",
      "archetype": "CUSTOM_ARCHETYPE_KEY",
      "description": "2 cümlelik detaylı karakter ve kullanım özeti",
      "primaryUseCases": ["Kullanım 1", "Kullanım 2"],
      "topPainPoints": ["Şikayet 1", "Şikayet 2"],
      "typicalTone": "Konuşma üslubu",
      "matchingReviewSharePct": 8,
      "avgRatingInSegment": 3.4,
      "representativeQuotes": ["Temsili gerçekçi kullanıcı cümlesi"],
      "sensitivities": {
        "feesAndPricing": "HIGH",
        "uiFriction": "HIGH",
        "supportAccessibility": "HIGH",
        "speedAndUptime": "HIGH"
      },
      "profile": {
        "gender": "Kadın" | "Erkek",
        "city": "Yaşadığı şehir",
        "education": "Eğitimi",
        "family": "Medeni durum ve aile",
        "income": "Gelir düzeyi",
        "device": "Kullandığı telefon",
        "hobbies": ["Hobi 1", "Hobi 2", "Hobi 3"],
        "traits": ["Kişilik özelliği 1", "Kişilik özelliği 2"],
        "routine": "Bir gününü anlatan tek cümle",
        "goal": "Hayattaki hedefi",
        "worry": "En büyük endişesi",
        "motto": "Kendi ağzından kısa bir söz"
      },
      "systemPrompt": "Sen [İsim]'sin. Karakterin..."
    }
  ]
}`;
}
