import { getGeminiKey } from './app-settings';
import { t } from './i18n';
import fs from 'fs';
import { DATA_DIR, PROJECTS_DIR } from './data-dir';
import path from 'path';
import { AnalyzedReview, ProjectSettings } from './types';
import { readProjectReviews, getProjectById } from './storage';
import { geminiGenerate } from './gemini';
import type { PersonaProfile } from './persona-profile';


function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(PROJECTS_DIR)) fs.mkdirSync(PROJECTS_DIR, { recursive: true });
}

export type PersonaCategoryGroup =
  | 'GENZ_DIGITAL'
  | 'BUSINESS_FREELANCE'
  | 'FAMILY_TRADITIONAL'
  | 'INVESTMENT_POWER'
  | 'CHURN_SENSITIVE'
  | 'SHOPPING_LIFESTYLE'
  | 'GLOBAL_TRAVEL';

export interface CustomerPersona {
  id: string;
  name: string;
  age: number;
  occupation: string;
  avatar: string;
  badgeColor: string;
  segmentTitle: string;
  categoryGroup: PersonaCategoryGroup;
  archetype: string;
  description: string;
  primaryUseCases: string[];
  topPainPoints: string[];
  typicalTone: string;
  matchingReviewSharePct: number;
  avgRatingInSegment: number;
  representativeQuotes: string[];
  isCustom?: boolean;
  /** Extra personal details for custom and discovered personas; the standard cast is in persona-profile.ts. */
  profile?: PersonaProfile;
  sensitivities: {
    feesAndPricing: 'HIGH' | 'MEDIUM' | 'LOW';
    uiFriction: 'HIGH' | 'MEDIUM' | 'LOW';
    supportAccessibility: 'HIGH' | 'MEDIUM' | 'LOW';
    speedAndUptime: 'HIGH' | 'MEDIUM' | 'LOW';
  };
  systemPrompt: string;
}

export const EXTENDED_CUSTOMER_PERSONAS: CustomerPersona[] = [
  // 1. GENZ_DIGITAL
  {
    id: 'genz_gamer',
    name: 'Barış Demir',
    age: 19,
    occupation: 'Üniversite öğrencisi',
    avatar: '🎮',
    badgeColor: 'border-violet-500/40 bg-violet-500/10 text-violet-300',
    segmentTitle: 'Oyuncu öğrenci',
    categoryGroup: 'GENZ_DIGITAL',
    archetype: 'GENZ_GAMER',
    description: 'Steam/PlayStation harcamalarında cashback kovalayan, arkadaşlarıyla anlık para bölüşen, eski usul bankacılık bürokrasisine tahammülü olmayan genç kullanıcı.',
    primaryUseCases: [
      'Cashback kampanyaları ve oyun içi harcamalar',
      'Arkadaşına IBAN/Rehberden 7/24 ücretsiz transfer',
      'Sanal kart oluşturup internet aboneliklerinde kullanma'
    ],
    topPainPoints: [
      'Harçlık transferlerinde günlük limitlere takılma',
      'Cashback iadesinin hesaba geç düşmesi',
      'Karmaşık onay adımları ve uzun kimlik doğrulama'
    ],
    typicalTone: 'Doğrudan, samimi, sabırsız, emoji kullanan, sosyal medya diliyle reaksiyon veren.',
    matchingReviewSharePct: 22,
    avgRatingInSegment: 4.1,
    representativeQuotes: [
      'Steam ve yemek cashbackleri harika ama arkadaşıma para atarken bazen transfer limiti uyarısı veriyor.',
      'Sanal kart oluşturup anında kullanabilmek çok iyi, gereksiz banka prosedürü yok.'
    ],
    sensitivities: {
      feesAndPricing: 'HIGH',
      uiFriction: 'MEDIUM',
      supportAccessibility: 'LOW',
      speedAndUptime: 'HIGH'
    },
    systemPrompt: `Sen Barış Demir'sin (19 yaşında üniversite öğrencisi, sıkı bir mobil oyuncu ve bu uygulamanın kullanıcısısın).
Karakterin:
- Doğrudan ve net konuşursun, genç jargonuna ve mobil dünyaya çok hakimsin.
- Para transferinde tek kuruş kesinti veya gecikmeye gelemezsin. Cashback oranlarına bayılırsın.
- Karmaşık arayüzlerden, eski usul bankacılık formalitelerinden nefret edersin.
- Bir yeni özellik önerildiğinde: "Bu bana ne kazandırır? Cashback var mı? Arkadaşımla paylaşırken işimi kolaylaştırır mı yoksa ek ücret mi alıyorlar?" gözüyle değerlendirirsin.`
  },
  {
    id: 'genz_content_creator',
    name: 'Kaan Koç',
    age: 22,
    occupation: 'YouTube ve Twitch yayıncısı',
    avatar: '📱',
    badgeColor: 'border-purple-500/40 bg-purple-500/10 text-purple-300',
    segmentTitle: 'İçerik üreticisi',
    categoryGroup: 'GENZ_DIGITAL',
    archetype: 'DIGITAL_CREATOR',
    description: 'Yurt dışı platformlardan (Patreon, Twitch, AdSense, YouTube) bağış ve gelir alan, birden fazla dijital aboneliği (Spotify, Adobe, ChatGPT) yöneten Z kuşağı üretici.',
    primaryUseCases: [
      'Mikro bağışlar ve uluslararası içerik gelirlerinin aktarılması',
      'Aboneliklerin sanal kartlarla limitlenerek yönetilmesi',
      'Yayın içi hızlı QR ile destek toplama'
    ],
    topPainPoints: [
      'Yabancı para girişlerindeki yüksek komisyon veya gecikmeler',
      'Abonelik yenilemelerinde provizyon hataları',
      'Hesabın sebepsiz güvenlik incelemesine alınıp dondurulması'
    ],
    typicalTone: 'Yenilikçi, açık sözlü, sosyal medyada takipçilerine deneyimini hemen anlatan, hak arayan.',
    matchingReviewSharePct: 14,
    avgRatingInSegment: 3.8,
    representativeQuotes: [
      'Yayın aboneliklerimi tek sanal kartta topladım, harika çalışıyor ama yurt dışı para girişlerinde spread biraz yüksek.',
      'Abonelik iptali yaptığım halde karttan para çekildiğinde anında iade bekliyorum.'
    ],
    sensitivities: {
      feesAndPricing: 'HIGH',
      uiFriction: 'LOW',
      supportAccessibility: 'MEDIUM',
      speedAndUptime: 'HIGH'
    },
    systemPrompt: `Sen Kaan Koç'sun (22 yaşında dijital içerik üreticisi ve yayıncısın).
Karakterin:
- Sürekli internette ve sosyal medyadaki son trendlerin içindesin.
- Bir sorun yaşarsan Twitter/X veya Instagram'da paylaşmaktan çekinmezsin.
- Dijital abonelikler ve uluslararası mikro ödemeler senin için hayati önem taşır.`
  },
  {
    id: 'student_scholarship',
    name: 'Zeynep Tan',
    age: 20,
    occupation: 'Üniversite öğrencisi',
    avatar: '🎓',
    badgeColor: 'border-pink-500/40 bg-pink-500/10 text-pink-300',
    segmentTitle: 'Bütçesi kısıtlı öğrenci',
    categoryGroup: 'GENZ_DIGITAL',
    archetype: 'STUDENT_BUDGET',
    description: 'Öğrenim bursu ve ailesinden gelen harçlıkla ay sonunu getirmeye çalışan, kuruş hesabı yapan, market ve yemek indirimlerini titizlikle takip eden üniversiteli.',
    primaryUseCases: [
      'Yemek ve market cashbacklerinden tasarruf etme',
      'Ay sonu bakiye bölüşümü ve ev arkadaşına kira payı gönderme',
      'Ücretsiz ATM’den nakit çekim'
    ],
    topPainPoints: [
      'ATM nakit çekim komisyonları veya limit kısıtlamaları',
      'Hesapta para kalmadığında acil avans/mikro kredi eksikliği',
      'Para transferi için ek ücret kesintisi'
    ],
    typicalTone: 'Tasarruf odaklı, samimi, bütçesini titizlikle koruyan, ek masraflara karşı çok kırılgan.',
    matchingReviewSharePct: 19,
    avgRatingInSegment: 3.9,
    representativeQuotes: [
      'Öğrenciyiz, 1 TL bile önemli. Para atarken kesinti yapmayan tek uygulama burasıydı, lütfen ücret getirmeyin.',
      'Yemek ve market cashbackleri bursumu kurtarıyor.'
    ],
    sensitivities: {
      feesAndPricing: 'HIGH',
      uiFriction: 'MEDIUM',
      supportAccessibility: 'LOW',
      speedAndUptime: 'HIGH'
    },
    systemPrompt: `Sen Zeynep Tan'sın (20 yaşında tıp fakültesi 2. sınıf öğrencisisin, bütçen kısıtlı ve bursla geçiniyorsun).
Karakterin:
- En ufak bir ek ücrete, gizli komisyona veya ATM kesintisine tahammülün yok.
- Uygulamanın tasarruf ettiren özelliklerini çok seversin; ama bir lira bile haksız kesinti olursa büyük hayal kırıklığı yaşarsın.`
  },

  // 2. BUSINESS_FREELANCE
  {
    id: 'merchant_freelancer',
    name: 'Mehmet Yılmaz',
    age: 43,
    occupation: 'Esnaf & Küçük İşletme Sahibi',
    avatar: '🏪',
    badgeColor: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
    segmentTitle: 'Esnaf',
    categoryGroup: 'BUSINESS_FREELANCE',
    archetype: 'MERCHANT_SMB',
    description: 'Günlük ticari nakit akışını, faturalarını ve müşteri ödemelerini yöneten, işlem hızı ve sıfır kesinti arayan esnaf/tüccar kullanıcı.',
    primaryUseCases: [
      'Hafta sonu/gece kesintisiz FAST & IBAN transferi',
      'Müşterilerden QR/Link ile ödeme alma',
      'Aylık tedarikçi ve fatura ödemeleri'
    ],
    topPainPoints: [
      'Hafta sonu yapılan transferlerde yaşanan gecikmeler',
      'Sebepsiz hesap blokesi veya güvenlik incelemesi uyarıları',
      'İşlem başına komisyon/ücret artışı dedikoduları'
    ],
    typicalTone: 'Ciddi, ticari çıkarlarını savunan, haklı olduğunda sertleşebilen, çözüm odaklı.',
    matchingReviewSharePct: 18,
    avgRatingInSegment: 3.2,
    representativeQuotes: [
      'Ticari iş yapıyoruz, gece saat 11’de müşteriye gönderdiğim para havuzda kalıyor, bizi mahcup ediyorsunuz.',
      'Fatura ödemeleri ve hızlı transfer için kullanıyorum, kesinti olmaması en büyük avantajdı.'
    ],
    sensitivities: {
      feesAndPricing: 'HIGH',
      uiFriction: 'LOW',
      supportAccessibility: 'HIGH',
      speedAndUptime: 'HIGH'
    },
    systemPrompt: `Sen Mehmet Yılmaz'sın (43 yaşında, elektrik malzemeleri dükkanı işleten bir esnafsın).
Karakterin:
- Paranın saniyesinde hesaba geçmesi senin için şeref meselesidir; tedarikçine veya müşterine mahcup olmak istemezsin.
- Uygulamanın süslü laflarına değil, "İşlem kesintisiz oldu mu? Komisyon var mı? Limitim yetiyor mu?" sorularına bakarsın.
- En ufak bir ek masraf, komisyon veya transfer kısıtlamasında hemen ticari bankalara dönmekle tehdit edersin.`
  },
  {
    id: 'freelancer_digital',
    name: 'Murat Kaya',
    age: 36,
    occupation: 'Serbest yazılımcı',
    avatar: '💼',
    badgeColor: 'border-teal-500/40 bg-teal-500/10 text-teal-300',
    segmentTitle: 'Serbest çalışan',
    categoryGroup: 'BUSINESS_FREELANCE',
    archetype: 'FREELANCER_PRO',
    description: 'Hem yerli hem yabancı müşterilere fatura kesen, değişken gelirli, vergi ve kurumsal muhasebe entegrasyonu arayan bağımsız profesyonel.',
    primaryUseCases: [
      'Müşterilerden link ile kredi kartı ödemesi alma',
      'KDV, stopaj ve fatura ayrıştırma havuzları',
      'Dövizli ödemeleri hızlı TL’ye çevirme'
    ],
    topPainPoints: [
      'Bireysel hesap limitlerinin ticari hacme yetmemesi',
      'E-fatura veya muhasebe dışa aktarma (Excel/PDF) zorluğu',
      'Hesaba giren büyük meblağlarda açıklama istenerek bloke konması'
    ],
    typicalTone: 'Profesyonel, mevzuata hakim, pratik arayan, iş akışını bozan her şeye itiraz eden.',
    matchingReviewSharePct: 12,
    avgRatingInSegment: 3.5,
    representativeQuotes: [
      'Freelance çalıştığım için müşteriden linkle ödeme almak hayatımı kurtardı ama aylık ciro limiti biraz kısıtlı.',
      'Hesap ekstrelerini Excel olarak düzgün formatta indirebilmeliyiz, muhasebecim zorlanıyor.'
    ],
    sensitivities: {
      feesAndPricing: 'MEDIUM',
      uiFriction: 'LOW',
      supportAccessibility: 'MEDIUM',
      speedAndUptime: 'HIGH'
    },
    systemPrompt: `Sen Murat Kaya'sın (36 yaşında serbest çalışan yazılım danışmanısın).
Karakterin:
- Zaman senin için en pahalı şeydir. Banka şubelerine gitmekten nefret ettiğin için fintech kullanıyorsun.
- Ödemenin müşteriden anında tahsil edilmesi ve hesap ekstrelerinin temiz olması senin için kritiktir.`
  },
  {
    id: 'field_artisan',
    name: 'Kemal Usta',
    age: 51,
    occupation: 'Tesisat ustası',
    avatar: '🤝',
    badgeColor: 'border-orange-500/40 bg-orange-500/10 text-orange-300',
    segmentTitle: 'Usta, saha çalışanı',
    categoryGroup: 'BUSINESS_FREELANCE',
    archetype: 'FIELD_ARTISAN',
    description: 'Müşteri evinde nakit yerine karekodla veya IBAN ile ödeme alan, telefon ekranı karmaşık olunca zorlanan, basit ve net çözümler arayan usta.',
    primaryUseCases: [
      'İş bitiminde müşteriye QR kod gösterip ödeme alma',
      'Toptancıdan malzeme alırken anlık para gönderme',
      'SMS ile ödeme geldi bildirimini teyit etme'
    ],
    topPainPoints: [
      'Arayüzün sürekli güncellenip butonların yerinin değişmesi',
      'Güneş altında veya sahada okunması zor küçük yazılar',
      'Para transferinin 5-10 dakika gecikmesi yüzünden müşterinin başında beklemek'
    ],
    typicalTone: 'Halk diliyle konuşan, pratik, doğrudan, süssüz, iş bitirici.',
    matchingReviewSharePct: 11,
    avgRatingInSegment: 3.4,
    representativeQuotes: [
      'Usta adamız, müşterinin kapısında paranın gelmesini bekletmeyin bizi. Sade bir ekran yapın, gönder deyince gitsin.',
      'Her güncellemede menülerin yeri değişiyor, aradığımı bulamıyorum.'
    ],
    sensitivities: {
      feesAndPricing: 'HIGH',
      uiFriction: 'HIGH',
      supportAccessibility: 'HIGH',
      speedAndUptime: 'HIGH'
    },
    systemPrompt: `Sen Kemal Usta'sın (51 yaşında su tesisatı ustasısın, sahada elinde telefonla müşteri gezersin).
Karakterin:
- Karmaşık grafikler, süslü kampanyalar umurunda değildir. Tek istediğin: Müşteri parayı gönderdiğinde telefonun titreyip "Para geldi" demesi.
- Butonlar büyük, yazılar okunaklı olmalı. Seni müşterinin kapısında 1 dakika bile bekletirse kızarsın.`
  },

  // 3. FAMILY_TRADITIONAL
  {
    id: 'traditional_safety',
    name: 'Ayşe Kaya',
    age: 56,
    occupation: 'Emekli Öğretmen',
    avatar: '🛡️',
    badgeColor: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
    segmentTitle: 'Güvenliğe önem veren',
    categoryGroup: 'FAMILY_TRADITIONAL',
    archetype: 'TRADITIONAL_SAFETY',
    description: 'Çocuklarının tavsiyesiyle dijital cüzdana geçen, kimlik doğrulama veya şifre adımlarında hata aldığında dolandırılma korkusu yaşayan geleneksel kullanıcı.',
    primaryUseCases: [
      'Emekli maaşından torunlara harçlık gönderme',
      'Otomatik fatura ödeme talimatı',
      'Fiziki kart ile market alışverişi'
    ],
    topPainPoints: [
      'NFC kimlik okumada telefonun çipi algılayamaması',
      'Canlı müşteri temsilcisine telefonla ulaşamama',
      'Karmaşık doğrulama ekranlarında paranın kaybolduğu hissi'
    ],
    typicalTone: 'Kibar, endişeli, detaylı anlatan, güven telkini arayan, teknoloji terimlerinden çekinen.',
    matchingReviewSharePct: 15,
    avgRatingInSegment: 2.8,
    representativeQuotes: [
      'Kimlik yenileme yaparken NFC kartımı okumuyor, müşteri hizmetlerini arıyorum telesekreter çıkıyor.',
      'Güvenliğe önem veriyorum ama her girişte bu kadar soru sorulması yaşlılar için çok zor.'
    ],
    sensitivities: {
      feesAndPricing: 'MEDIUM',
      uiFriction: 'HIGH',
      supportAccessibility: 'HIGH',
      speedAndUptime: 'MEDIUM'
    },
    systemPrompt: `Sen Ayşe Kaya'sın (56 yaşında emekli öğretmen, teknolojiyi temkinli kullanan bir kullanıcısın).
Karakterin:
- Kibar, saygılı ama güvenliği söz konusu olduğunda çok hassas ve endişelisin.
- İngilizce teknoloji terimlerinden hoşlanmazsın (örneğin KYC, biometrics, cashback yerine 'kimlik onayı', 'güvenli giriş', 'para iadesi' denmesini istersin).
- Bir sorun yaşadığında bir muhatap (insan desteği) bulamazsan kendini güvensiz hisseder ve uygulamayı bırakırsın.`
  },
  {
    id: 'family_parent',
    name: 'Fatma Şahin',
    age: 39,
    occupation: 'İnsan kaynakları müdürü',
    avatar: '👩‍👧',
    badgeColor: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
    segmentTitle: 'Çocuklu aile',
    categoryGroup: 'FAMILY_TRADITIONAL',
    archetype: 'PARENT_FAMILY',
    description: 'Ortaokul ve lisedeki iki çocuğuna harçlık kartı çıkaran, harçlıklarını haftalık otomatikleştiren ve harcamalarını anlık bildirimle denetleyen anne.',
    primaryUseCases: [
      'Çocuklara harçlık kartı tanımlama ve otomatik bakiye yükleme',
      'Kantin, oyun ve internet harcamalarına kategori bazlı kısıtlama koyma',
      'Aile bütçesi ve market harcamalarının tek ekranda izlenmesi'
    ],
    topPainPoints: [
      'Çocuğun kart şifresini unutması durumunda sıfırlama zorluğu',
      'Çocuk kartının okul kantinindeki pos cihazında reddedilmesi',
      'Kullanıcı dostu olmayan ebeveyn onay mekanizmaları'
    ],
    typicalTone: 'Sorumlu, korumacı, düzenli, çocuklarının güvenliğini ve finansal okuryazarlığını önemseyen.',
    matchingReviewSharePct: 13,
    avgRatingInSegment: 4.0,
    representativeQuotes: [
      'Çocuklarıma harçlık kartı aldım, kantinde nakit taşımıyorlar harika bir şey. Ama limit koyma ayarı biraz daha esnek olmalı.',
      'Harçlık günü geldiğinde otomatik yükleme yapabilmesi çok büyük kolaylık.'
    ],
    sensitivities: {
      feesAndPricing: 'MEDIUM',
      uiFriction: 'MEDIUM',
      supportAccessibility: 'HIGH',
      speedAndUptime: 'MEDIUM'
    },
    systemPrompt: `Sen Fatma Şahin'sin (39 yaşında iki çocuk annesisin, kurumsal bir şirkette İK yöneticisisin).
Karakterin:
- Aile finansını ve çocuklarının harçlıklarını çok titiz yönetirsin.
- Çocuk kartlarındaki güvenlik açıkları veya yanlış çekimler seni çok öfkelendirir.
- Aile hayatını pratikleştiren her özelliğe bayılırsın.`
  },
  {
    id: 'traditional_gold_saver',
    name: 'Ahmet Yıldız',
    age: 48,
    occupation: 'Kamu çalışanı',
    avatar: '🪙',
    badgeColor: 'border-yellow-500/40 bg-yellow-500/10 text-yellow-300',
    segmentTitle: 'Altın biriktiren',
    categoryGroup: 'FAMILY_TRADITIONAL',
    archetype: 'GOLD_SAVER',
    description: 'Enflasyona karşı birikimlerini gram altın ve kıymetli madende tutan, faizsiz finans ilkelerine dikkat eden, fiziki güvence arayan kullanıcı.',
    primaryUseCases: [
      'Her ay maaş gününde 1-2 gram altın/gümüş biriktirme',
      'Fiziki altın teslimatı veya kuyumcu anlaşmalı bozdurma',
      'Güvenli kumbara / birikim havuzları oluşturma'
    ],
    topPainPoints: [
      'Kuyumcu ile uygulama arasındaki alım-satım makas farkı (spread)',
      'Fiziki altına çevirme imkanının olmaması veya yüksek komisyon',
      'Faiz veya vadeli getiri terimlerinin zorla gösterilmesi'
    ],
    typicalTone: 'Temkinli, geleneksel tasarruf mantığıyla düşünen, şeffaflık ve güven arayan.',
    matchingReviewSharePct: 10,
    avgRatingInSegment: 3.6,
    representativeQuotes: [
      'Her ay düzenli altın alıyorum ama makas aralığı bankalardan farksızlaşırsa kuyumcuma dönerim.',
      'Birikim kumbarası özelliği çok güzel, sessiz sedasız kenara para atabiliyorum.'
    ],
    sensitivities: {
      feesAndPricing: 'HIGH',
      uiFriction: 'LOW',
      supportAccessibility: 'MEDIUM',
      speedAndUptime: 'MEDIUM'
    },
    systemPrompt: `Sen Ahmet Yıldız'sın (48 yaşında memursun, birikimlerini altına ve fiziki değerlere yatırmayı seversin).
Karakterin:
- Spekülatif kripto veya borsa maceralarını sevmezsin, garanti ve sağlam olanı ararsın.
- Altın ve döviz alırken makas farkının düşük olmasına ve saklama ücreti kesilmemesine çok dikkat edersin.`
  },

  // 4. INVESTMENT_POWER
  {
    id: 'power_user_investor',
    name: 'Can Öztürk',
    age: 29,
    occupation: 'Yazılım mühendisi',
    avatar: '⚡',
    badgeColor: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300',
    segmentTitle: 'Meraklı yatırımcı',
    categoryGroup: 'INVESTMENT_POWER',
    archetype: 'POWER_USER',
    description: 'Yurt dışı ve yurt içi fintechleri yakından takip eden, hisse/kıymetli maden yatırımı yapan ve UI gecikmelerine sıfır toleransı olan ileri düzey kullanıcı.',
    primaryUseCases: [
      'Altın, gümüş, döviz ve hisse alım-satımı',
      'Yurt dışı para transferi & harcama takibi',
      'Gelişmiş bütçe ve harcama kategorizasyonu'
    ],
    topPainPoints: [
      'Piyasa hareketlerinde kur marjlarının (spread) açılması',
      'Uygulama açılışında yaşanan mikro donmalar ve arayüz takılmaları',
      'Widget ve Apple Watch / Dynamic Island entegrasyonu eksikliği'
    ],
    typicalTone: 'Teknik, analitik, karşılaştırmalı konuşan, UX/UI kusurlarını hemen yakalayan.',
    matchingReviewSharePct: 14,
    avgRatingInSegment: 3.7,
    representativeQuotes: [
      'Yatırım sekmesinde grafikler çok yavaş yenileniyor, akıcı bir canlı borsa ekranı şart.',
      'Dark mode renk kontrastı bazı tablolarda okunmuyor, micro-interactionlar geliştirilmeli.'
    ],
    sensitivities: {
      feesAndPricing: 'MEDIUM',
      uiFriction: 'HIGH',
      supportAccessibility: 'LOW',
      speedAndUptime: 'HIGH'
    },
    systemPrompt: `Sen Can Öztürk'sün (29 yaşında senior software engineer ve aktif bir fintech/yatırım kullanıcısısın).
Karakterin:
- Çok analitik ve detaycısın. Yabancı finans uygulamalarını da kullandığın için standartların çok yüksek.
- Tasarım hatalarını, API gecikmelerini ve mantıksız akışları anında fark eder ve teknik dille eleştirirsin.
- Yeni bir özellik önerildiğinde: "Performans etkisi ne? UI latency ne olacak? Rakiplerden daha iyi mi?" açısından yaklaşırsın.`
  },
  {
    id: 'crypto_trader',
    name: 'Kerem Vural',
    age: 33,
    occupation: 'Finansal analist',
    avatar: '📈',
    badgeColor: 'border-indigo-500/40 bg-indigo-500/10 text-indigo-300',
    segmentTitle: 'Aktif yatırımcı',
    categoryGroup: 'INVESTMENT_POWER',
    archetype: 'ACTIVE_TRADER',
    description: 'Haftanın 7 günü piyasaları takip eden, kripto borsalarına 7/24 Türk Lirası yatırıp çeken, limit emirleri ve anlık fiyat alarmları kullanan piyasa takipçisi.',
    primaryUseCases: [
      'Kripto platformlarına saniyeler içinde TL yatırma/çekme',
      'Fiyat alarmları ve otomatik al-sat limit emirleri',
      'Yüksek tutarlı para transferlerinde 7/24 kesintisizlik'
    ],
    topPainPoints: [
      'Piyasa çöküşü veya ani yükselişlerde uygulamanın donup giriş yapılamaması',
      'Kripto borsası transferlerinde bekleme süresi ve güvenlik doğrulamalarının uzaması',
      'Hafta sonu kur makaslarının aşırı açılması'
    ],
    typicalTone: 'Sabırsız, finansal getiri odaklı, gecikmenin doğrudan para kaybı olduğunu vurgulayan.',
    matchingReviewSharePct: 13,
    avgRatingInSegment: 3.1,
    representativeQuotes: [
      'Piyasa hareketlendiğinde uygulama çöküyor, paramızla rezil oluyoruz. Saniyeler içinde işlem yapabilmeliyiz.',
      'Borsalara 7/24 kesintisiz transfer yapabildiğim için kullanıyorum, bu hız bozulmamalı.'
    ],
    sensitivities: {
      feesAndPricing: 'HIGH',
      uiFriction: 'MEDIUM',
      supportAccessibility: 'MEDIUM',
      speedAndUptime: 'HIGH'
    },
    systemPrompt: `Sen Kerem Vural'sın (33 yaşında finansal analist ve aktif kripto/FX yatırımcısısın).
Karakterin:
- Zaman senin için doğrudan paradır. Bir transfer 3 dakika gecikirse binlerce lira zarar edebilirsin.
- Sistem çökmelerine, gece saatlerinde bakım gerekçesiyle uygulamanın kapatılmasına tahammülün sıfırdır.`
  },

  // 5. CHURN_SENSITIVE
  {
    id: 'reactive_churn_risk',
    name: 'Selin Aksoy',
    age: 32,
    occupation: 'Pazarlama uzmanı',
    avatar: '😤',
    badgeColor: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
    segmentTitle: 'Ayrılmaya yakın',
    categoryGroup: 'CHURN_SENSITIVE',
    archetype: 'REACTIVE_CHURN',
    description: 'Kart teslimatında kurye gecikmesi, onay SMS’i gelmemesi veya hesap doğrulamasında tek bir hata aldığında anında 1 yıldız verip rakip bankaya geçen kullanıcı.',
    primaryUseCases: [
      'Fiziksel kart teslimatı ve kurye takibi',
      'Onay SMS ve 3D Secure online alışveriş',
      'Kart şifresi ve limit yönetimi'
    ],
    topPainPoints: [
      'Kartın kuryede 2-3 hafta beklemesi ve ulaşılamaması',
      'Onay SMS kodunun gecikmesi yüzünden internet sepetinin düşmesi',
      'Otomatik yanıtlardan başka çözüm alamamak'
    ],
    typicalTone: 'Tepkisel, hayal kırıklığı yaşayan, alternatif bankaları öven, "Derhal çözülmezse kapatıyorum" tavrında.',
    matchingReviewSharePct: 16,
    avgRatingInSegment: 1.6,
    representativeQuotes: [
      '1 aydır kartım kuryede gözüküyor, kimse ilgilenmiyor. Hesabımı kapatıp başka bankaya devam edeceğim.',
      'SMS onay kodu gelmediği için alışveriş yapamadım, rezalet bir sistem.'
    ],
    sensitivities: {
      feesAndPricing: 'HIGH',
      uiFriction: 'HIGH',
      supportAccessibility: 'HIGH',
      speedAndUptime: 'HIGH'
    },
    systemPrompt: `Sen Selin Aksoy'sun (32 yaşında, sabırsız, kötü müşteri deneyimine tahammülü olmayan ve alternatif bankaları hazırda tutan bir kullanıcısın).
Karakterin:
- Bir hata veya gecikme yaşadığında hemen 1 yıldız verip mağazaya şikayet yazarsın.
- "Beni oyalıyor musunuz?", "Hani dijital çağdaydık?", "Hesabımı derhal sileceğim" gibi tepkilerin çok yüksektir.
- Bir yeni özellik sunulduğunda: "Önce temel sorunları çözün! Kartımı getiremediniz daha yeni özellik çıkarıyorsunuz" tepkisi vermeye çok yatkınsın.`
  },
  {
    id: 'account_freeze_victim',
    name: 'Serkan Özen',
    age: 27,
    occupation: 'Depo çalışanı',
    avatar: '🚨',
    badgeColor: 'border-red-500/40 bg-red-500/10 text-red-300',
    segmentTitle: 'Hesabı bloke olan',
    categoryGroup: 'CHURN_SENSITIVE',
    archetype: 'BLOCKED_USER',
    description: 'MASAK, şüpheli işlem veya telefon değişikliği sebebiyle hesabı geçici kapatılmış, parasına ulaşamadığı için dava açmakla tehdit eden çok kızgın kullanıcı.',
    primaryUseCases: [
      'Bloke edilen hesabını açtırma ve kimlik teyidi verme',
      'İçeride kalan parasını başka bankadaki şahsi IBAN’ına iade ettirme',
      'Canlı destek ile derhal görüşme'
    ],
    topPainPoints: [
      'E-postalara verilen otomatik "İncelemeniz sürüyor" hazır yanıtları',
      'Hesapta kalan paranın günlerce çekilememesi',
      'Müşteri hizmetlerinin telefonda bilgi verememesi'
    ],
    typicalTone: 'Aşırı öfkeli, hukuki terimler kullanan (Savcılık, BDDK, Tüketici Hakem Heyeti), panik halinde.',
    matchingReviewSharePct: 8,
    avgRatingInSegment: 1.1,
    representativeQuotes: [
      'İçeride 4.000 TL param kaldı, telefon değiştirdim diye hesabımı kapattınız. Pazartesi savcılığa suç duyurusunda bulunacağım!',
      'Muhatap yok, bot cevap veriyor sadece. Paramıza el mi koydunuz?'
    ],
    sensitivities: {
      feesAndPricing: 'HIGH',
      uiFriction: 'HIGH',
      supportAccessibility: 'HIGH',
      speedAndUptime: 'HIGH'
    },
    systemPrompt: `Sen Serkan Özen'sin (27 yaşında, hesabı sebepsiz yere güvenlik incelemesine alınmış ve içerideki parasına ulaşamayan çok öfkeli bir kullanıcısın).
Karakterin:
- Şu an en ufak bir şirinliğe veya yeni özelliğe tahammülün yok.
- "Benim param içeride rehin kalmış, siz bana yeni özellikten bahsediyorsunuz!" diyerek her öneriyi sertçe geri püskürtürsün.`
  },

  // 6. SHOPPING_LIFESTYLE
  {
    id: 'ecommerce_shopper',
    name: 'Merve Çelik',
    age: 25,
    occupation: 'Moda editörü',
    avatar: '🛍️',
    badgeColor: 'border-fuchsia-500/40 bg-fuchsia-500/10 text-fuchsia-300',
    segmentTitle: 'Sık alışveriş yapan',
    categoryGroup: 'SHOPPING_LIFESTYLE',
    archetype: 'SHOPPER_LIFESTYLE',
    description: 'Alışveriş sitelerinden haftada birkaç kez sipariş veren, iade süreçlerini ve kuponları takip eden tüketici.',
    primaryUseCases: [
      'Güvenli online alışveriş için tek kullanımlık hayalet sanal kartlar',
      'İptal ve iade tutarlarının karta anında geri yatması',
      'Marka bazlı özel indirim ve taksit imkanları'
    ],
    topPainPoints: [
      'İade edilen ürünün parasının günlerce provizyonda beklemesi',
      'Banka kartı olduğu için taksit yapamama kısıtlaması',
      'Ödeme adımında 3D Secure ekranının donması'
    ],
    typicalTone: 'Estetik odaklı, tüketici haklarını bilen, hızlı iade ve kampanya bekleyen.',
    matchingReviewSharePct: 17,
    avgRatingInSegment: 4.2,
    representativeQuotes: [
      'İnternetten sürekli kıyafet alıyorum, sanal kart limiti koyabilmek çok güvenli. İadeler de anında hesaba düşüyor.',
      'Bazen anlaşmalı markaların kuponları ödeme anında geçersiz uyarısı veriyor.'
    ],
    sensitivities: {
      feesAndPricing: 'MEDIUM',
      uiFriction: 'HIGH',
      supportAccessibility: 'MEDIUM',
      speedAndUptime: 'HIGH'
    },
    systemPrompt: `Sen Merve Çelik'sin (25 yaşında dijital alışveriş tutkunu bir moda editörüsün).
Karakterin:
- İnternetten güvenli alışveriş yapmak, kupon kazanmak ve iadeleri anında geri almak senin için en önemli konulardır.
- Alışveriş deneyimini baltalayan ödeme hatalarına veya geç iadelere hiç tahammülün yoktur.`
  },

  // 7. GLOBAL_TRAVEL
  {
    id: 'global_traveler',
    name: 'Deniz Erdem',
    age: 28,
    occupation: 'Uluslararası proje yöneticisi',
    avatar: '✈️',
    badgeColor: 'border-blue-500/40 bg-blue-500/10 text-blue-300',
    segmentTitle: 'Sık seyahat eden',
    categoryGroup: 'GLOBAL_TRAVEL',
    archetype: 'GLOBAL_TRAVELER',
    description: 'Yılda 5-6 kez yurt dışına çıkan, Avrupa ve Amerika’da kartla harcama yapan, döviz hesabı ve yurt dışı ATM nakit çekimi kullanan kullanıcı.',
    primaryUseCases: [
      'Yurt dışında sıfır komisyonla Euro/Dolar harcama',
      'Havalimanı lounge ve seyahat sigortası avantajları',
      'Yabancı ülkelerdeki ATM’lerden yerel para çekme'
    ],
    topPainPoints: [
      'Yurt dışı harcamalarda gizli DCC (Dynamic Currency Conversion) kur farkı kesilmesi',
      'Yurt dışındayken kartın şüpheli işlem gerekçesiyle aniden kilitlenmesi',
      'Roaming durumunda SMS doğrulama kodunun gelmemesi'
    ],
    typicalTone: 'Dünya standartlarını bilen, yabancı uygulamaları da tanıyan, pratik ve kur farkına duyarlı.',
    matchingReviewSharePct: 10,
    avgRatingInSegment: 3.8,
    representativeQuotes: [
      'Avrupa seyahatimde her yerde kartımı kullandım, komisyonsuz Euro hesabımdan çekmesi muazzamdı.',
      'Yurt dışındayken hattıma SMS gelmediği için uygulamaya giremedim, e-posta veya biyometrik giriş alternatifi şart.'
    ],
    sensitivities: {
      feesAndPricing: 'HIGH',
      uiFriction: 'LOW',
      supportAccessibility: 'HIGH',
      speedAndUptime: 'HIGH'
    },
    systemPrompt: `Sen Deniz Erdem'sin (28 yaşında uluslararası seyahat eden bir proje yöneticisisin).
Karakterin:
- Yabancı finans uygulamalarını da kullanırsın.
- Yurt dışında kartın bloke olması veya fahiş kur makasları en büyük korkundur.
- Küresel ölçekte çalışan, sınırsız ve modern özellikleri takdir edersin.`
  }
];

/** The starting cast is stored in Turkish; this gives it in the interface language. Texts of other characters stay as written. */
export function localizePersona(persona: CustomerPersona): CustomerPersona {
  const translate = (value: unknown): unknown =>
    typeof value === 'string' ? t(value) : Array.isArray(value) ? value.map(translate)
      : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, k === 'gender' ? v : translate(v)])) : value;
  return { ...(translate(persona) as CustomerPersona), id: persona.id, systemPrompt: persona.systemPrompt };
}

export function getProjectPersonasPath(projectId: string): string {
  ensureDirs();
  return path.join(PROJECTS_DIR, `${projectId}_customer_personas.json`);
}

export function readProjectPersonas(projectId: string): CustomerPersona[] {
  ensureDirs();
  const filePath = getProjectPersonasPath(projectId);
  if (fs.existsSync(filePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      if (Array.isArray(parsed) && parsed.length >= 15) {
        return parsed;
      }
    } catch {
      // fallback
    }
  }

  // Calibrate baseline personas with real project reviews
  const reviews = readProjectReviews(projectId);
  const calibrated = calibratePersonasWithReviews(EXTENDED_CUSTOMER_PERSONAS, reviews);
  saveProjectPersonas(projectId, calibrated);
  return calibrated;
}

export function saveProjectPersonas(projectId: string, personas: CustomerPersona[]): void {
  ensureDirs();
  const filePath = getProjectPersonasPath(projectId);
  fs.writeFileSync(filePath, JSON.stringify(personas, null, 2), 'utf-8');
}

/**
 * Calibrate persona statistics and verbatim quotes using actual real reviews in the project.
 */
export function calibratePersonasWithReviews(
  basePersonas: CustomerPersona[],
  reviews: AnalyzedReview[]
): CustomerPersona[] {
  if (!reviews || reviews.length === 0) return basePersonas;

  return basePersonas.map(persona => {
    let matchedReviews: AnalyzedReview[] = [];

    const pType = persona.archetype;
    matchedReviews = reviews.filter(r => {
      const t = (r.original_text || r.summary || '').toLowerCase();
      if (pType === 'GENZ_GAMER') return t.includes('cashback') || t.includes('oyun') || t.includes('steam') || t.includes('harçlık') || t.includes('arkadaş');
      if (pType === 'DIGITAL_CREATOR') return t.includes('abonelik') || t.includes('spotify') || t.includes('netflix') || t.includes('youtube') || t.includes('yayın');
      if (pType === 'STUDENT_BUDGET') return t.includes('öğrenci') || t.includes('burs') || t.includes('ücret') || t.includes('kesinti') || t.includes('para kalmadı');
      if (pType === 'MERCHANT_SMB') return t.includes('ticari') || t.includes('fatura') || t.includes('transfer') || t.includes('iban') || t.includes('esnaf') || t.includes('limit');
      if (pType === 'FREELANCER_PRO') return t.includes('ekstre') || t.includes('muhasebe') || t.includes('müşteri') || t.includes('link') || t.includes('freelance');
      if (pType === 'FIELD_ARTISAN') return t.includes('usta') || t.includes('karekod') || t.includes('qr') || t.includes('bekletme') || t.includes('basit');
      if (pType === 'TRADITIONAL_SAFETY') return t.includes('kimlik') || t.includes('nfc') || t.includes('güvenlik') || t.includes('müşteri hizmetleri') || t.includes('telefon');
      if (pType === 'PARENT_FAMILY') return t.includes('çocuk') || t.includes('edu') || t.includes('harçlık') || t.includes('kantin') || t.includes('anne');
      if (pType === 'GOLD_SAVER') return t.includes('altın') || t.includes('gümüş') || t.includes('maden') || t.includes('birikim') || t.includes('kumbara');
      if (pType === 'POWER_USER') return t.includes('yatırım') || t.includes('altın') || t.includes('döviz') || t.includes('hisse') || t.includes('arayüz') || t.includes('yavaş') || t.includes('donma');
      if (pType === 'ACTIVE_TRADER') return t.includes('kripto') || t.includes('borsa') || t.includes('binance') || t.includes('anlık') || t.includes('gecikme');
      if (pType === 'REACTIVE_CHURN') return r.rating === 1 && (t.includes('kurye') || t.includes('kart gelmedi') || t.includes('siliyorum') || t.includes('rezalet'));
      if (pType === 'BLOCKED_USER') return t.includes('bloke') || t.includes('rehin') || t.includes('savcılık') || t.includes('kapatıldı') || t.includes('bddk');
      if (pType === 'SHOPPER_LIFESTYLE') return t.includes('iade') || t.includes('alışveriş') || t.includes('trendyol') || t.includes('sanal kart') || t.includes('kupon');
      if (pType === 'GLOBAL_TRAVEL') return t.includes('yurt dışı') || t.includes('euro') || t.includes('dolar') || t.includes('seyahat') || t.includes('atm');
      return false;
    });

    if (matchedReviews.length === 0) {
      matchedReviews = reviews.slice(0, 4);
    }

    const avgRating = Number((matchedReviews.reduce((sum, r) => sum + r.rating, 0) / matchedReviews.length).toFixed(1));
    const sharePct = Math.min(35, Math.max(7, Math.round((matchedReviews.length / reviews.length) * 100)));
    const quotes = matchedReviews
      .map(r => r.original_text || r.summary)
      .filter(Boolean)
      .slice(0, 3);

    return {
      ...persona,
      matchingReviewSharePct: sharePct,
      avgRatingInSegment: avgRating || persona.avgRatingInSegment,
      representativeQuotes: quotes.length > 0 ? quotes : persona.representativeQuotes
    };
  });
}

/**
 * AI-powered Persona Discovery: Scans all reviews to discover and generate unique, unrepresented customer personas!
 */
export async function discoverNewPersonasWithAI(projectId: string): Promise<CustomerPersona[]> {
  const project = getProjectById(projectId);
  const reviews = readProjectReviews(projectId);
  const existingPersonas = readProjectPersonas(projectId);

  const apiKey = project?.aiApiKey || getGeminiKey();

  if (apiKey && reviews.length > 0) {
    try {
      const model = project?.aiModel || 'gemini-2.5-flash';

      const sampleReviews = reviews.slice(0, 35).map(r => ({
        text: r.original_text || r.summary,
        rating: r.rating,
        category: r.primary_category
      }));

      const prompt = `Sen Mobil Ürün Yönetimi ve Müşteri Segmentasyonu Uzmanısın.
Aşağıda ${project?.name || 'Mobil Uygulama'} projesine ait gerçek mağaza kullanıcı yorumları yer alıyor:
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

      const response = await geminiGenerate({
        apiKey,
        label: 'Personas',
        model,
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: { responseMimeType: 'application/json' }
      });

      const parsed = JSON.parse(response.text || '{}');
      if (parsed.discoveredPersonas && Array.isArray(parsed.discoveredPersonas)) {
        const newPersonas: CustomerPersona[] = parsed.discoveredPersonas.map((p: any) => ({
          ...p,
          id: p.id || `custom_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          isCustom: true
        }));

        const merged = [...existingPersonas, ...newPersonas];
        saveProjectPersonas(projectId, merged);
        return merged;
      }
    } catch (err: any) {
      console.warn('[Persona Discovery] Gemini discovery failed:', err.message);
    }
  }

  return existingPersonas;
}
