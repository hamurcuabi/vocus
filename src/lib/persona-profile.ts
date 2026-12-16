import { t } from './i18n';
import type { CustomerPersona } from './customer-personas';

/**
 * The human side of a persona: who they are outside the app. These are fictional characters;
 * only the review quotes and shares on a persona come from real store reviews.
 * Safe to import from client components (no file access).
 */
export interface PersonaProfile {
  gender?: 'Kadın' | 'Erkek';
  city?: string;
  education?: string;
  family?: string;
  income?: string;
  device?: string;
  hobbies?: string[];
  traits?: string[];
  routine?: string;
  goal?: string;
  worry?: string;
  motto?: string;
}

export type HairStyle = 'short' | 'side' | 'curly' | 'buzz' | 'balding' | 'long' | 'bob' | 'bun' | 'ponytail' | 'wavy';
export type Outfit = 'hoodie' | 'tshirt' | 'shirt' | 'blazer' | 'cardigan' | 'apron' | 'overall' | 'jacket';

export interface PersonaLook {
  skin: string;
  hair: HairStyle;
  hairColor: string;
  outfit: Outfit;
  outfitColor: string;
  accent: string;
  background: string;
  beard?: 'stubble' | 'full' | 'mustache';
  glasses?: boolean;
  headphones?: boolean;
  earrings?: boolean;
  wrinkles?: boolean;
}

const PROFILES: Record<string, { profile: PersonaProfile; look: PersonaLook }> = {
  genz_gamer: {
    profile: {
      gender: 'Erkek', city: 'Eskişehir', education: 'Bilgisayar programcılığı, 2. sınıf', family: 'Bekar, iki ev arkadaşıyla yaşıyor',
      income: 'Aile harçlığı ve hafta sonu işi', device: 'Orta segment Android',
      hobbies: ['Online oyunlar', 'Halı saha', 'Anime', 'Mekanik klavye'], traits: ['Sabırsız', 'Esprili', 'Sadık arkadaş'],
      routine: 'Öğlen kalkar, derse yetişir; gece arkadaşlarıyla oyuna girer, hesabı oyun arasında böler.',
      goal: 'Yeni ekran kartı için para biriktirmek', worry: 'İndirim bitmeden ödemenin geçmemesi', motto: 'Uzun form varsa ben yokum.',
    },
    look: { skin: '#f0c4a0', hair: 'curly', hairColor: '#3b2a20', outfit: 'hoodie', outfitColor: '#7c3aed', accent: '#c4b5fd', background: '#ddd6fe', headphones: true },
  },
  genz_content_creator: {
    profile: {
      gender: 'Erkek', city: 'İzmir', education: 'İletişim fakültesi, son sınıf', family: 'Bekar, ailesiyle yaşıyor',
      income: 'Düzensiz; yayın ve sponsorluk geliri', device: 'Üst segment iPhone',
      hobbies: ['Video kurgu', 'Kaykay', 'Sokak fotoğrafçılığı', 'Elektronik müzik'], traits: ['Yaratıcı', 'Dışa dönük', 'Dağınık'],
      routine: 'Gündüz çekim ve kurgu, akşam canlı yayın; abonelikleri gece yarısı kontrol eder.',
      goal: 'Yayıncılıktan tam zamanlı geçinmek', worry: 'Yayın sırasında ödemenin takılması', motto: 'İzleyici beklemez.',
    },
    look: { skin: '#e8b48c', hair: 'side', hairColor: '#8a5a34', outfit: 'tshirt', outfitColor: '#ec4899', accent: '#fbcfe8', background: '#fbcfe8', headphones: true, beard: 'stubble' },
  },
  student_scholarship: {
    profile: {
      gender: 'Kadın', city: 'Ankara', education: 'Psikoloji, 2. sınıf', family: 'Bekar, yurtta kalıyor',
      income: 'Öğrenim bursu ve aile desteği', device: 'Üç yıllık Android',
      hobbies: ['Kitap kulübü', 'Yoga', 'Film geceleri', 'İkinci el pazarları'], traits: ['Planlı', 'Tutumlu', 'Meraklı'],
      routine: 'Sabah kütüphane, öğlen yemekhane; her akşam harcamalarını tek tek not eder.',
      goal: 'Yazın değişim programına gidebilmek', worry: 'Ay sonunda beklenmedik bir kesinti', motto: 'Küçük kesinti küçük değildir.',
    },
    look: { skin: '#f5d0b0', hair: 'ponytail', hairColor: '#5b3a26', outfit: 'hoodie', outfitColor: '#0ea5e9', accent: '#bae6fd', background: '#bae6fd', glasses: true },
  },
  merchant_freelancer: {
    profile: {
      gender: 'Erkek', city: 'Bursa', education: 'Ticaret lisesi', family: 'Evli, 2 çocuk babası',
      income: 'Orta; dükkan cirosuna bağlı', device: 'Büyük ekranlı Android',
      hobbies: ['Balık tutmak', 'Tavla', 'Mangal', 'Futbol izlemek'], traits: ['Çalışkan', 'Pazarlıkçı', 'Sözünün eri'],
      routine: '07.30’da dükkanı açar; ödemeleri müşteri arasında ayaküstü yapar, kasayı gece kapatır.',
      goal: 'İkinci şubeyi açmak', worry: 'Tedarikçi ödemesinin gecikmesi', motto: 'Para zamanında gitmezse itibar gider.',
    },
    look: { skin: '#d9a27a', hair: 'short', hairColor: '#2e2622', outfit: 'apron', outfitColor: '#15803d', accent: '#f1f5f9', background: '#bbf7d0', beard: 'mustache' },
  },
  freelancer_digital: {
    profile: {
      gender: 'Erkek', city: 'Antalya', education: 'Bilgisayar mühendisliği', family: 'Evli, çocuğu yok',
      income: 'Ortanın üstü; döviz ağırlıklı', device: 'iPhone ve MacBook',
      hobbies: ['Doğa yürüyüşü', 'Kahve demlemek', 'Bisiklet', 'Podcast'], traits: ['Analitik', 'Bağımsız', 'Titiz'],
      routine: 'Sabah koşar, kafede çalışır; ay sonunda fatura ve vergi işlerini tek güne sıkıştırır.',
      goal: 'Muhasebeyi tamamen otomatikleştirmek', worry: 'Yurt dışından gelen ödemenin açıklamasız beklemesi', motto: 'Bir işi iki kez yapıyorsam ürün eksiktir.',
    },
    look: { skin: '#e6b58e', hair: 'side', hairColor: '#4a3426', outfit: 'shirt', outfitColor: '#2563eb', accent: '#dbeafe', background: '#bfdbfe', beard: 'full', glasses: true },
  },
  field_artisan: {
    profile: {
      gender: 'Erkek', city: 'Konya', education: 'Ortaokul, usta-çırak', family: 'Evli, 3 çocuk babası',
      income: 'Orta; iş başına', device: 'Giriş seviyesi Android',
      hobbies: ['Bağ bahçe', 'Türkü', 'Kahvede okey', 'Tamir'], traits: ['Pratik', 'Dobra', 'Yardımsever'],
      routine: 'Günde 4-5 eve gider; ödemeyi kapıda, eldivenini çıkarmadan almak ister.',
      goal: 'Oğluna düzenli bir iş bırakmak', worry: 'Yanlış tuşa basıp parayı kaybetmek', motto: 'Büyük yaz, kısa yaz.',
    },
    look: { skin: '#cf9870', hair: 'balding', hairColor: '#6b6460', outfit: 'overall', outfitColor: '#1d4ed8', accent: '#f97316', background: '#fed7aa', beard: 'mustache', wrinkles: true },
  },
  traditional_safety: {
    profile: {
      gender: 'Kadın', city: 'Balıkesir', education: 'Eğitim enstitüsü', family: 'Evli, 2 yetişkin çocuk annesi',
      income: 'Emekli maaşı', device: 'Çocuklarından kalan iPhone',
      hobbies: ['Örgü', 'Çiçek yetiştirmek', 'Bulmaca', 'Torun bakmak'], traits: ['Temkinli', 'Sabırlı', 'Detaycı'],
      routine: 'Sabah çayıyla haberleri okur; her işlemden önce kızını arayıp sorar.',
      goal: 'Kimseye muhtaç olmadan işini halletmek', worry: 'Dolandırılmak', motto: 'Anlamadığım yere basmam.',
    },
    look: { skin: '#f2cdb0', hair: 'bob', hairColor: '#b9b3ad', outfit: 'cardigan', outfitColor: '#0f766e', accent: '#fef3c7', background: '#ccfbf1', glasses: true, earrings: true, wrinkles: true },
  },
  family_parent: {
    profile: {
      gender: 'Kadın', city: 'İstanbul', education: 'İşletme, yüksek lisans', family: 'Evli, 11 ve 15 yaşında 2 çocuk annesi',
      income: 'Ortanın üstü', device: 'iPhone, çocuklarda Android',
      hobbies: ['Pilates', 'Aile kampı', 'Yemek tarifleri', 'Dizi'], traits: ['Organize', 'Koruyucu', 'Hızlı karar veren'],
      routine: 'Servis saatinden önce harçlıkları yükler; toplantı arasında bildirimlere bakar.',
      goal: 'Çocuklarına para yönetimini öğretmek', worry: 'Çocuğun okulda parasız kalması', motto: 'Bildirim gelmediyse içim rahat etmez.',
    },
    look: { skin: '#efc3a0', hair: 'wavy', hairColor: '#7a4a2b', outfit: 'blazer', outfitColor: '#be123c', accent: '#fff1f2', background: '#fecdd3', earrings: true },
  },
  traditional_gold_saver: {
    profile: {
      gender: 'Erkek', city: 'Kayseri', education: 'Kamu yönetimi', family: 'Evli, 3 çocuk babası',
      income: 'Orta; düzenli maaş', device: 'Orta segment Android',
      hobbies: ['Tarih belgeselleri', 'Yürüyüş', 'Hat sanatı', 'Bahçe'], traits: ['Tedbirli', 'Sakin', 'İstikrarlı'],
      routine: 'Maaş günü birikimini ayırır; fiyatı sabah ve akşam iki kez kontrol eder.',
      goal: 'Çocukların düğün birikimini tamamlamak', worry: 'Birikimine ihtiyaç anında ulaşamamak', motto: 'Damlaya damlaya göl olur.',
    },
    look: { skin: '#dcaa84', hair: 'short', hairColor: '#57504b', outfit: 'cardigan', outfitColor: '#92400e', accent: '#fef3c7', background: '#fde68a', beard: 'full', wrinkles: true },
  },
  power_user_investor: {
    profile: {
      gender: 'Erkek', city: 'İstanbul', education: 'Yazılım mühendisliği', family: 'Bekar, yalnız yaşıyor',
      income: 'Yüksek', device: 'En yeni iPhone',
      hobbies: ['Akıllı ev', 'Tırmanış', 'Yeni uygulama denemek', 'Satranç'], traits: ['Eleştirel', 'Hızlı', 'Teknik'],
      routine: 'Toplantı arasında portföyüne bakar; yeni sürümü çıktığı gün kurar ve notlarını okur.',
      goal: 'Bütün finansını tek uygulamada toplamak', worry: 'Emir anında ekranın donması', motto: 'Yarım saniye uzun bir süredir.',
    },
    look: { skin: '#edc09a', hair: 'buzz', hairColor: '#2b2320', outfit: 'tshirt', outfitColor: '#334155', accent: '#facc15', background: '#fef08a', beard: 'stubble', glasses: true },
  },
  crypto_trader: {
    profile: {
      gender: 'Erkek', city: 'İstanbul', education: 'İktisat', family: 'Nişanlı',
      income: 'Yüksek ama dalgalı', device: 'İki telefon, üç ekran',
      hobbies: ['Poker', 'Boks', 'Saat koleksiyonu', 'Ekonomi yayınları'], traits: ['Risk seven', 'Gergin', 'Rekabetçi'],
      routine: 'Gece piyasaları izler, dört saat uyur; parayı gün içinde defalarca taşır.',
      goal: 'Kendi fonunu kurmak', worry: 'Transferin fiyat kaçarken beklemesi', motto: 'Gecikme benim için zarar demek.',
    },
    look: { skin: '#e3af86', hair: 'side', hairColor: '#1f1a18', outfit: 'blazer', outfitColor: '#0f172a', accent: '#22c55e', background: '#a7f3d0', beard: 'stubble' },
  },
  reactive_churn_risk: {
    profile: {
      gender: 'Kadın', city: 'İstanbul', education: 'Reklamcılık', family: 'Bekar, kedisiyle yaşıyor',
      income: 'Ortanın üstü', device: 'iPhone',
      hobbies: ['Konserler', 'Brunch', 'Seramik atölyesi', 'Koşu'], traits: ['Talepkar', 'Açık sözlü', 'Enerjik'],
      routine: 'Her şeyi telefondan halleder; sorun yaşarsa aynı dakika yorum yazar.',
      goal: 'Hayatındaki pürüzleri azaltmak', worry: 'Muhatap bulamamak', motto: 'İkinci şansı çok zor veririm.',
    },
    look: { skin: '#f4cbab', hair: 'long', hairColor: '#a03a22', outfit: 'jacket', outfitColor: '#111827', accent: '#f87171', background: '#fecaca', earrings: true },
  },
  account_freeze_victim: {
    profile: {
      gender: 'Erkek', city: 'Adana', education: 'Lojistik, ön lisans', family: 'Bekar, ailesine destek oluyor',
      income: 'Asgari ücretin biraz üstü', device: 'Yeni değiştirdiği Android',
      hobbies: ['Motosiklet', 'Fitness', 'Rap', 'Arkadaş buluşmaları'], traits: ['Öfkeli', 'Israrcı', 'Adalet duygusu güçlü'],
      routine: 'Vardiyadan çıkar çıkmaz hesabının açılıp açılmadığına bakar, destek hattını arar.',
      goal: 'Parasına yeniden ulaşmak', worry: 'Kirayı ödeyememek', motto: 'Bana sebebini söyleyin yeter.',
    },
    look: { skin: '#d49c74', hair: 'buzz', hairColor: '#241d1a', outfit: 'jacket', outfitColor: '#7f1d1d', accent: '#fca5a5', background: '#fed7d7', beard: 'full' },
  },
  ecommerce_shopper: {
    profile: {
      gender: 'Kadın', city: 'İzmir', education: 'Moda tasarımı', family: 'Bekar, kuzeniyle yaşıyor',
      income: 'Orta', device: 'iPhone',
      hobbies: ['Kombin paylaşmak', 'Cilt bakımı', 'Kafe keşfi', 'Dans'], traits: ['Trend takipçisi', 'Sosyal', 'Fırsat avcısı'],
      routine: 'Öğle arasında sepet doldurur, gece indirim başlayınca öder; iadeleri hafta sonu yapar.',
      goal: 'Kendi online butiğini açmak', worry: 'İadenin hesaba geç yansıması', motto: 'İndirim gece yarısı başlar.',
    },
    look: { skin: '#f6d3b8', hair: 'bun', hairColor: '#c08a4a', outfit: 'tshirt', outfitColor: '#f472b6', accent: '#fff7ed', background: '#fce7f3', earrings: true },
  },
  global_traveler: {
    profile: {
      gender: 'Kadın', city: 'İstanbul, yılın üçte biri yurt dışında', education: 'Endüstri mühendisliği', family: 'Bekar',
      income: 'Yüksek; Euro ve TL', device: 'iPhone, çift hat',
      hobbies: ['Dalış', 'Yabancı diller', 'Sokak lezzetleri', 'Analog fotoğraf'], traits: ['Bağımsız', 'Karşılaştırmacı', 'Soğukkanlı'],
      routine: 'Ayda iki uçuş; kur ve limitlere kapıda beklerken bakar.',
      goal: 'Otuzundan önce 50 ülke görmek', worry: 'Yurt dışında kartının kilitlenmesi', motto: 'Pasaport, telefon, kart. Gerisi hallolur.',
    },
    look: { skin: '#e2ad85', hair: 'wavy', hairColor: '#2f211a', outfit: 'jacket', outfitColor: '#0369a1', accent: '#fde047', background: '#bae6fd' },
  },
};

function hash(text: string): number {
  let h = 7;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

/** The profile in the interface language. The gender stays a fixed value, because the figure depends on it. */
export function getLocalProfile(persona: CustomerPersona): PersonaProfile {
  const profile = getPersonaProfile(persona);
  return Object.fromEntries(
    Object.entries(profile).map(([key, value]) => [key, key === 'gender' ? value : Array.isArray(value) ? value.map((v) => t(v)) : typeof value === 'string' ? t(value) : value])
  );
}

/** Known facts only: anything the persona does not define stays empty and is not shown. */
export function getPersonaProfile(persona: CustomerPersona): PersonaProfile {
  return { ...PROFILES[persona.id]?.profile, ...persona.profile };
}

/** Curated look for the standard cast; a stable look derived from id, age and gender for the rest. */
export function getPersonaLook(persona: CustomerPersona): PersonaLook {
  const known = PROFILES[persona.id];
  if (known) return known.look;

  const h = hash(persona.id + persona.name);
  const pick = <T,>(list: readonly T[], shift: number): T => list[(h >>> shift) % list.length];
  const gender = persona.profile?.gender;
  const older = persona.age >= 50;
  const hairStyles: readonly HairStyle[] =
    gender === 'Kadın' ? ['long', 'bob', 'bun', 'ponytail', 'wavy'] : gender === 'Erkek' ? ['short', 'side', 'curly', 'buzz'] : ['short', 'curly', 'side'];
  const [outfitColor, background] = pick(
    [['#2563eb', '#bfdbfe'], ['#0f766e', '#ccfbf1'], ['#b45309', '#fde68a'], ['#7c3aed', '#ddd6fe'], ['#be123c', '#fecdd3'], ['#475569', '#e2e8f0']] as const,
    3,
  );
  return {
    skin: pick(['#f5d0b0', '#efc3a0', '#e3af86', '#d49c74', '#b97f58'], 5),
    hair: pick(hairStyles, 7),
    hairColor: older ? '#9a948f' : pick(['#2b2320', '#4a3426', '#7a4a2b', '#1f1a18'], 9),
    outfit: pick(['shirt', 'jacket', 'cardigan', 'tshirt', 'blazer'], 11),
    outfitColor,
    accent: '#f8fafc',
    background,
    beard: gender === 'Erkek' ? pick(['stubble', 'full', 'mustache', undefined], 13) : undefined,
    glasses: (h >>> 15) % 3 === 0,
    wrinkles: older,
  };
}

/** Short character brief for the AI, so answers match what the profile card says. */
export function profileBrief(persona: CustomerPersona): string {
  const p = getPersonaProfile(persona);
  return [
    p.gender && `Cinsiyet: ${p.gender}`,
    p.city && `Şehir: ${p.city}`,
    p.family && `Aile: ${p.family}`,
    p.income && `Gelir: ${p.income}`,
    p.device && `Cihaz: ${p.device}`,
    p.hobbies?.length && `Hobiler: ${p.hobbies.join(', ')}`,
    p.traits?.length && `Kişilik: ${p.traits.join(', ')}`,
    p.goal && `Hedefi: ${p.goal}`,
    p.worry && `Endişesi: ${p.worry}`,
  ]
    .filter(Boolean)
    .join(' | ');
}
