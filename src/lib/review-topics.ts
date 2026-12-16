import type { AnalyzedReview } from './types';

/**
 * Keyword topics for the offline analyzer (used when the AI call is unavailable).
 * Everything here comes from what users write in reviews; nothing depends on the
 * customer's source code or internal documents.
 */
export interface ReviewTopic {
  /** Product area shown to the team. */
  area: string;
  keywords: string[];
  category: AnalyzedReview['primary_category'];
  urgency: AnalyzedReview['urgency_score'];
  issueType: AnalyzedReview['dev_insight']['issue_type'];
  trigger: string;
  action: string;
  opportunity: string;
  tags: string[];
}

export const GENERAL_AREA = 'Genel Deneyim & Arayüz';

const TOPICS: ReviewTopic[] = [
  {
    area: 'Giriş & Güvenlik',
    keywords: ['giriş', 'şifre', 'sms', 'kod', 'login', 'doğrulama', 'parola', 'face id', 'parmak izi', 'oturum', 'numara'],
    category: 'BUG_CRASH',
    urgency: 5,
    issueType: 'Functional Bug',
    trigger: 'Giriş ekranında şifre veya SMS doğrulama adımı.',
    action: 'Giriş ve SMS doğrulama adımlarındaki hata ve gecikme oranlarını inceleyin.',
    opportunity: 'SMS gelmediğinde alternatif bir doğrulama yöntemi sunulması.',
    tags: ['giriş_hatası', 'auth'],
  },
  {
    area: 'Kart & Teslimat',
    keywords: ['kart', 'kartım', 'atm', 'pos', 'sanal kart', 'aktivasyon', 'temassız', 'çekme', 'yatırma', 'kurye', 'teslimat'],
    category: 'PAYMENT_SUBSCRIPTION',
    urgency: 4,
    issueType: 'Functional Bug',
    trigger: 'Kart siparişi, teslimatı, aktivasyonu veya ATM işlemi.',
    action: 'Kart siparişi, teslimat ve ATM işlemlerindeki başarısız adımları inceleyin.',
    opportunity: 'Sipariş ve teslimat durumunun uygulamada adım adım gösterilmesi.',
    tags: ['kart_sorunu'],
  },
  {
    area: 'Para Transferi',
    keywords: ['transfer', 'iban', 'havale', 'eft', 'gönder', 'bakiye', 'para transferi', 'fast', 'hesap no', 'banka'],
    category: 'PAYMENT_SUBSCRIPTION',
    urgency: 4,
    issueType: 'Functional Bug',
    trigger: 'Para gönderme veya IBAN kaydetme işlemi.',
    action: 'Geciken ve başarısız transferlerin nedenlerini inceleyin.',
    opportunity: 'Geciken transferlerde anlık durum bilgisi ve bildirim gösterilmesi.',
    tags: ['transfer'],
  },
  {
    area: 'Ödemeler & Faturalar',
    keywords: ['fatura', 'ödeme', 'abone', 'otomatik ödeme', 'elektrik', 'doğalgaz', 'hızlı ödeme'],
    category: 'PAYMENT_SUBSCRIPTION',
    urgency: 3,
    issueType: 'Functional Bug',
    trigger: 'Ödeme, fatura veya abonelik işlemi.',
    action: 'Başarısız ödeme ve fatura işlemlerinin nedenlerini inceleyin.',
    opportunity: 'Başarısız ödemede nedenin ve sonraki adımın açıkça gösterilmesi.',
    tags: ['ödeme'],
  },
  {
    area: 'Kimlik Doğrulama',
    keywords: ['kimlik', 'nfc', 'çip', 'onay', 'selfie', 'yüz tanıma', 'eşleşmiyor', 'yüz', 'canlılık', 'ehliyet', 'biyometrik'],
    category: 'UX_UI_ISSUE',
    urgency: 4,
    issueType: 'Functional Bug',
    trigger: 'Kimlik okutma veya yüz doğrulama adımı.',
    action: 'Kimlik doğrulamada reddedilen denemelerin nedenlerini inceleyin.',
    opportunity: 'Doğrulama reddinde yönlendirme ve alternatif bir yöntem sunulması.',
    tags: ['kimlik_doğrulama'],
  },
  {
    area: 'Hesap Yönetimi',
    keywords: ['kapat', 'kapatma', 'feshet', 'sil', 'bilgilerimi sil', 'hesap kapat', 'sözleşme', 'üyelik iptali', 'fesih'],
    category: 'UX_UI_ISSUE',
    urgency: 3,
    issueType: 'None',
    trigger: 'Hesap kapatma veya üyelik iptali adımları.',
    action: 'Hesap kapatma akışında kullanıcıların takıldığı adımları inceleyin.',
    opportunity: 'Uygulama içinden kolay hesap kapatma ve veri silme talebi.',
    tags: ['hesap_kapatma'],
  },
  {
    area: 'Yatırım',
    keywords: ['hisse', 'borsa', 'altın', 'gümüş', 'döviz', 'yatırım', 'kripto', 'portföy'],
    category: 'FEATURE_REQUEST',
    urgency: 3,
    issueType: 'Functional Bug',
    trigger: 'Yatırım alım-satım işlemi.',
    action: 'Alım-satım işlemlerindeki hata ve gecikmeleri inceleyin.',
    opportunity: 'Yatırım işlemlerinde fiyat ve emir durumunun daha açık gösterilmesi.',
    tags: ['yatırım'],
  },
  {
    area: 'Kampanyalar & Ödüller',
    keywords: ['cashback', 'iade', 'kampanya', 'indirim', 'kazan', 'ödül', 'hediye'],
    category: 'FEATURE_REQUEST',
    urgency: 2,
    issueType: 'None',
    trigger: 'Kampanyaya katılım veya ödülün hesaba yansıması.',
    action: 'Kampanya koşullarının anlaşılırlığını ve ödüllerin yansıma süresini inceleyin.',
    opportunity: 'Kampanya koşullarının ve kazanımın işlemden önce gösterilmesi.',
    tags: ['kampanya'],
  },
  {
    area: 'Birikim & Aile',
    keywords: ['birikim', 'kumbara', 'veli', 'harçlık', 'çocuk', '18 yaş', 'öğrenci', 'okul', 'izin'],
    category: 'FEATURE_REQUEST',
    urgency: 2,
    issueType: 'None',
    trigger: 'Birikim oluşturma veya veli onayı adımı.',
    action: 'Veli onayı ve birikim adımlarındaki takılmaları inceleyin.',
    opportunity: 'Veli onayının bildirimle hızlandırılması.',
    tags: ['birikim'],
  },
  {
    area: 'Güven & Dolandırıcılık',
    keywords: ['sigorta', 'güvence', 'dolandır', 'şüpheli', 'güvenlik', 'bloke', 'hırsızlık'],
    category: 'UX_UI_ISSUE',
    urgency: 4,
    issueType: 'Functional Bug',
    trigger: 'Güvenlik kısıtlaması veya şüpheli işlem bildirimi.',
    action: 'Bloke ve şüpheli işlem bildirimlerini destek kayıtlarıyla birlikte inceleyin.',
    opportunity: 'Kısıtlamanın nedeninin ve çözüm adımlarının kullanıcıya gösterilmesi.',
    tags: ['güvenlik'],
  },
  {
    area: 'Bildirim & Canlı Destek',
    keywords: ['bildirim', 'mesaj', 'chat', 'sohbet', 'destek', 'yardım', 'temsilci', 'müşteri hizmetleri', 'mail', 'ulaşamıyorum', 'cevap'],
    category: 'UX_UI_ISSUE',
    urgency: 3,
    issueType: 'Functional Bug',
    trigger: 'Bildirim alma veya destek ekibine ulaşma.',
    action: 'Destek yanıt sürelerini ve bildirim ulaşma oranını inceleyin.',
    opportunity: 'Sık sorulan konularda beklemeden çözüm sunan bir yardım akışı.',
    tags: ['destek', 'bildirim'],
  },
  {
    area: 'Ana Ekran & Navigasyon',
    keywords: ['ana sayfa', 'menü', 'tasarım', 'yeni sürüm', 'güncelleme', 'yavaş', 'kasıyor', 'donuyor', 'arayüz', 'tema', 'renk', 'açılmıyor'],
    category: 'UX_UI_ISSUE',
    urgency: 3,
    issueType: 'Visual Bug',
    trigger: 'Güncelleme sonrası ekranlar arasında gezinme.',
    action: 'Son sürümde açılış hızını ve ekran geçişlerini inceleyin.',
    opportunity: 'Hata durumunda kullanıcıyı yönlendiren bir kurtarma ekranı.',
    tags: ['arayüz', 'navigasyon'],
  },
];

/** Best matching topic, or null when the text gives no clear signal. */
export function findReviewTopic(text: string): ReviewTopic | null {
  const t = text.toLowerCase();
  let best: ReviewTopic | null = null;
  let bestScore = 1; // a single short keyword is not enough
  for (const topic of TOPICS) {
    const score = topic.keywords.reduce((sum, kw) => (t.includes(kw) ? sum + (kw.length > 5 ? 3 : 1) : sum), 0);
    if (score > bestScore) {
      bestScore = score;
      best = topic;
    }
  }
  return best;
}
