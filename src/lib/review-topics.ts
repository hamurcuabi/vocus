import type { AnalyzedReview } from './types';

/**
 * Keyword topics for the offline analyzer (used when the AI call is unavailable).
 * Everything here comes from what users write in reviews; nothing depends on the
 * customer's source code or internal documents.
 */
/** Matches whole words and their endings ("kart" in "kartım"), not letters inside another word. */
export function hasKeyword(lowerText: string, keyword: string): boolean {
  for (let i = lowerText.indexOf(keyword); i !== -1; i = lowerText.indexOf(keyword, i + 1)) {
    if (i === 0 || !/[\p{L}\p{N}]/u.test(lowerText[i - 1])) return true;
  }
  return false;
}

export interface ReviewTopic {
  /** Product area shown to the team. */
  area: string;
  keywords: string[];
  category: AnalyzedReview['primary_category'];
  urgency: AnalyzedReview['urgency_score'];
  issueType: AnalyzedReview['dev_insight']['issue_type'];
}

export const GENERAL_AREA = 'Genel Deneyim & Arayüz';

const TOPICS: ReviewTopic[] = [
  {
    area: 'Giriş & Güvenlik',
    keywords: ['giriş', 'şifre', 'sms', 'kod', 'login', 'doğrulama', 'parola', 'face id', 'parmak izi', 'oturum', 'numara', 'login', 'log in', 'sign in', 'password', 'verification code', 'otp', 'face id', 'fingerprint', 'locked out'],
    category: 'BUG_CRASH',
    urgency: 5,
    issueType: 'Functional Bug',
  },
  {
    area: 'Kart & Teslimat',
    keywords: ['kart', 'kartım', 'atm', 'pos', 'sanal kart', 'aktivasyon', 'temassız', 'çekme', 'yatırma', 'kurye', 'teslimat', 'card', 'atm', 'courier', 'delivery', 'contactless', 'shipping'],
    category: 'PAYMENT_SUBSCRIPTION',
    urgency: 4,
    issueType: 'Functional Bug',
  },
  {
    area: 'Para Transferi',
    keywords: ['transfer', 'iban', 'havale', 'eft', 'gönder', 'bakiye', 'para transferi', 'fast', 'hesap no', 'banka', 'transfer', 'sent money', 'send money', 'withdraw', 'deposit', 'balance'],
    category: 'PAYMENT_SUBSCRIPTION',
    urgency: 4,
    issueType: 'Functional Bug',
  },
  {
    area: 'Ödemeler & Faturalar',
    keywords: ['fatura', 'ödeme', 'abone', 'otomatik ödeme', 'elektrik', 'doğalgaz', 'hızlı ödeme', 'payment', 'bill', 'subscription', 'charged', 'refund', 'checkout', 'invoice'],
    category: 'PAYMENT_SUBSCRIPTION',
    urgency: 3,
    issueType: 'Functional Bug',
  },
  {
    area: 'Kimlik Doğrulama',
    keywords: ['kimlik', 'nfc', 'çip', 'onay', 'selfie', 'yüz tanıma', 'eşleşmiyor', 'yüz', 'canlılık', 'ehliyet', 'biyometrik', 'identity', 'verify my id', 'selfie', 'face recognition', 'passport'],
    category: 'UX_UI_ISSUE',
    urgency: 4,
    issueType: 'Functional Bug',
  },
  {
    area: 'Hesap Yönetimi',
    keywords: ['kapat', 'kapatma', 'feshet', 'sil', 'bilgilerimi sil', 'hesap kapat', 'sözleşme', 'üyelik iptali', 'fesih', 'delete my account', 'close my account', 'cancel my account', 'delete account'],
    category: 'UX_UI_ISSUE',
    urgency: 3,
    issueType: 'None',
  },
  {
    area: 'Yatırım',
    keywords: ['hisse', 'borsa', 'altın', 'gümüş', 'döviz', 'yatırım', 'kripto', 'portföy', 'stocks', 'invest', 'crypto', 'portfolio', 'gold'],
    category: 'FEATURE_REQUEST',
    urgency: 3,
    issueType: 'Functional Bug',
  },
  {
    area: 'Kampanyalar & Ödüller',
    keywords: ['cashback', 'iade', 'kampanya', 'indirim', 'kazan', 'ödül', 'hediye', 'cashback', 'reward', 'discount', 'coupon', 'promo', 'gift'],
    category: 'FEATURE_REQUEST',
    urgency: 2,
    issueType: 'None',
  },
  {
    area: 'Birikim & Aile',
    keywords: ['birikim', 'kumbara', 'veli', 'harçlık', 'çocuk', '18 yaş', 'öğrenci', 'okul', 'izin', 'savings', 'parental', 'allowance', 'family'],
    category: 'FEATURE_REQUEST',
    urgency: 2,
    issueType: 'None',
  },
  {
    area: 'Güven & Dolandırıcılık',
    keywords: ['sigorta', 'güvence', 'dolandır', 'şüpheli', 'güvenlik', 'bloke', 'hırsızlık', 'fraud', 'scam', 'stolen', 'suspicious', 'blocked'],
    category: 'UX_UI_ISSUE',
    urgency: 4,
    issueType: 'Functional Bug',
  },
  {
    area: 'Bildirim & Canlı Destek',
    keywords: ['bildirim', 'mesaj', 'chat', 'sohbet', 'destek', 'yardım', 'temsilci', 'müşteri hizmetleri', 'mail', 'ulaşamıyorum', 'cevap', 'notification', 'customer service', 'support', 'no reply', 'no response'],
    category: 'UX_UI_ISSUE',
    urgency: 3,
    issueType: 'Functional Bug',
  },
  {
    area: 'Ana Ekran & Navigasyon',
    keywords: ['ana sayfa', 'menü', 'tasarım', 'yeni sürüm', 'güncelleme', 'yavaş', 'kasıyor', 'donuyor', 'arayüz', 'tema', 'renk', 'açılmıyor', 'home screen', 'menu', 'design', 'interface', 'new update', 'slow', 'lags', 'laggy', 'freez', 'dark mode', 'theme'],
    category: 'UX_UI_ISSUE',
    urgency: 3,
    issueType: 'Visual Bug',
  },
];

/** Best matching topic, or null when the text gives no clear signal. */
export function findReviewTopic(text: string): ReviewTopic | null {
  const t = text.toLowerCase();
  let best: ReviewTopic | null = null;
  let bestScore = 1; // a single short keyword is not enough
  for (const topic of TOPICS) {
    const score = topic.keywords.reduce((sum, kw) => (hasKeyword(t, kw) ? sum + (kw.length > 5 ? 3 : 1) : sum), 0);
    if (score > bestScore) {
      bestScore = score;
      best = topic;
    }
  }
  return best;
}
