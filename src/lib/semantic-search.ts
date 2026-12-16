import { AnalyzedReview } from './types';

// Stop words for Turkish & English to focus on domain-relevant tokens
const STOP_WORDS = new Set([
  've', 'ile', 'bu', 'bir', 'de', 'da', 'mi', 'mu', 'mü', 'ne', 'gibi', 'için', 'çok', 'ama',
  'fakat', 'ancak', 'ben', 'sen', 'biz', 'siz', 'onlar', 'the', 'a', 'an', 'and', 'or', 'in', 'on', 'at', 'to', 'is', 'are'
]);

// Semantic Synonym clusters (e.g. login failures, crashes, slowness, card problems)
const SEMANTIC_CLUSTERS: Record<string, string[]> = {
  crash: ['çöküyor', 'kapanıyor', 'donuyor', 'açılmıyor', 'crash', 'freeze', 'yanıt vermiyor', 'hata veriyor', 'çöktü', 'atıyor', 'crashes', 'closes', 'not opening'],
  auth: ['giriş', 'şifre', 'sms', 'kod', 'oturum', 'login', 'doğrulama', 'parola', 'face id', 'parmak izi', 'biyometrik', 'hesap', 'password', 'verification', 'fingerprint', 'sign in', 'account'],
  payment: ['para', 'kart', 'bakiye', 'transfer', 'havale', 'eft', 'iban', 'yükleme', 'çekme', 'atm', 'pos', 'ödeme', 'ücret', 'kesinti', 'money', 'card', 'balance', 'payment', 'fee', 'refund', 'charged'],
  performance: ['yavaş', 'kasıyor', 'geç', 'donma', 'takılıyor', 'ısınma', 'şarj', 'pil', 'lag', 'slow', 'performans', 'loading', 'battery', 'performance', 'stuck'],
  design: ['tasarım', 'arayüz', 'ui', 'ux', 'renk', 'buton', 'yazı', 'font', 'karışık', 'kullanışsız', 'güncelleme', 'design', 'interface', 'theme', 'button', 'layout', 'confusing', 'update'],
  support: ['müşteri', 'hizmet', 'temsilci', 'cevap', 'yardım', 'destek', 'ulaşamıyorum', 'muhatap', 'ilgilenen', 'support', 'customer service', 'help', 'reply', 'answer']
};

export function tokenizeAndStem(text: string): string[] {
  if (!text) return [];
  return text
    .toLowerCase()
    .replace(/[^\w\sğüşıöçĞÜŞİÖÇ]/g, ' ')
    .split(/\s+/)
    .filter(t => t.length > 1 && !STOP_WORDS.has(t));
}

// Compute semantic match score between query and a review (0 to 100)
export function computeSemanticScore(query: string, review: AnalyzedReview): number {
  if (!query || query.trim().length === 0) return 100;

  const queryTerms = tokenizeAndStem(query);
  if (queryTerms.length === 0) return 100;

  const reviewFullText = [
    review.original_text || '',
    review.summary || '',
    review.dev_insight?.recommended_action || '',
    review.dev_insight?.suspected_component || '',
    review.pm_insight?.key_takeaway || '',
    review.pm_insight?.feature_opportunity || '',
    (review.secondary_tags || []).join(' ')
  ].join(' ').toLowerCase();

  const reviewTokens = new Set(tokenizeAndStem(reviewFullText));

  let score = 0;
  let matches = 0;

  for (const q of queryTerms) {
    // 1. Exact token match
    if (reviewTokens.has(q)) {
      score += 40;
      matches++;
      continue;
    }

    // 2. Substring match
    if (reviewFullText.includes(q)) {
      score += 25;
      matches++;
      continue;
    }

    // 3. Cluster / Concept match (Semantic expansion)
    for (const [clusterKey, synonyms] of Object.entries(SEMANTIC_CLUSTERS)) {
      const queryMatchesCluster = synonyms.some(s => q.includes(s) || s.includes(q));
      if (queryMatchesCluster) {
        const reviewMatchesCluster = synonyms.some(s => reviewFullText.includes(s));
        if (reviewMatchesCluster) {
          score += 30; // Semantic cluster hit!
          matches++;
          break;
        }
      }
    }
  }

  // Normalize score
  const finalScore = Math.min(100, Math.round((score / (queryTerms.length * 40)) * 100));
  return matches > 0 ? finalScore : 0;
}
