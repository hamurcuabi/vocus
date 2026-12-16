import { AnalyzedReview } from './types';
import { t } from './i18n';
import { hasKeyword } from './review-topics';

export interface ReviewCluster {
  id: string;
  topic: string;
  description: string;
  reviewCount: number;
  avgRating: number;
  criticalCount: number;
  primaryCategory: string;
  tags: string[];
  reviews: AnalyzedReview[];
}

// Topic classification rules & keywords for high-accuracy clustering
const CLUSTER_DEFINITIONS = [
  {
    id: 'auth_login',
    topic: 'Giriş & Doğrulama / Şifre Sorunları',
    description: 'Hesaba giriş yapamama, SMS şifre kodunun gelmemesi, yüz/parmak izi tanımama hataları',
    keywords: ['giriş', 'şifre', 'sms', 'kod', 'login', 'doğrulama', 'parola', 'face', 'parmak', 'biyometrik', 'hesap', 'oturum', 'numara', 'onay', 'login', 'log in', 'sign in', 'password', 'verification', 'fingerprint', 'otp', 'account']
  },
  {
    id: 'transfer_payment',
    topic: 'Para Transferi & IBAN / EFT İşlemleri',
    description: 'Para transferinde gecikme, havale/EFT gönderememe, IBAN eşleşmeme ve işlem kesintileri',
    keywords: ['transfer', 'iban', 'havale', 'eft', 'gönder', 'bakiye', 'hesaba', 'para', 'para transferi', 'para gönderme', 'fast', 'transfer', 'send money', 'sent money', 'payment', 'balance', 'refund', 'charged']
  },
  {
    id: 'cards_atm',
    topic: 'Kartlar, ATM & Bakiye Yükleme',
    description: 'Fiziksel/sanal kart teslimatı, ATM para yatırma/çekme arızaları ve pos reddi',
    keywords: ['kart', 'kartım', 'atm', 'pos', 'lite', 'black', 'teslimat', 'kurye', 'temassız', 'çekme', 'yatırma', 'nakit', 'card', 'atm', 'delivery', 'courier', 'contactless', 'cash']
  },
  {
    id: 'crash_freeze',
    topic: 'Uygulama Çökmesi, Donma & Beyaz Ekran',
    description: 'Uygulamanın aniden kapanması, açılırken donması veya ekranda takılı kalması',
    keywords: ['çöküyor', 'kapanıyor', 'donuyor', 'açılmıyor', 'crash', 'freeze', 'beyaz ekran', 'siyah ekran', 'atıyor', 'hata veriyor', 'çöktü', 'açılmadı', 'crash', 'freez', 'closes', 'won\'t open', 'black screen', 'white screen']
  },
  {
    id: 'speed_performance',
    topic: 'Performans & Yavaşlık Şikayetleri',
    description: 'Sayfaların geç yüklenmesi, ekran geçişlerinde takılma ve batarya/ısınma',
    keywords: ['yavaş', 'kasıyor', 'donma', 'takılıyor', 'geç yükleniyor', 'ısınma', 'şarj', 'performans', 'lag', 'ağır', 'slow', 'lags', 'laggy', 'loading', 'battery', 'performance']
  },
  {
    id: 'ui_ux_update',
    topic: 'Arayüz / Tasarım & Yeni Güncelleme Tepkileri',
    description: 'Son güncelleme sonrası tasarımın karışması, butonların yer değişmesi ve kullanım zorlukları',
    keywords: ['güncelleme', 'tasarım', 'arayüz', 'ui', 'ux', 'tema', 'yeni sürüm', 'bozmuşsunuz', 'eski hali', 'kullanışsız', 'buton', 'karışık', 'update', 'design', 'interface', 'theme', 'layout', 'button', 'confusing', 'menu']
  },
  {
    id: 'customer_support',
    topic: 'Müşteri Hizmetleri & Destek Talepleri',
    description: 'Müşteri temsilcisine bağlanamama, taleplerin yanıtsız kalması ve hesap askıya alınması',
    keywords: ['müşteri', 'hizmetleri', 'temsilci', 'destek', 'cevap', 'yardım', 'mail', 'telefon', 'ulaşamıyorum', 'muhatap', 'askıya', 'kapatıldı', 'support', 'customer service', 'representative', 'no reply', 'help', 'email', 'reach']
  },
  {
    id: 'positive_praise',
    topic: 'Kullanıcı Memnuniyeti & Övgüler',
    description: 'Hızlı işlemler, cashback avantajları ve genel memnuniyet bildiren 5 yıldızlı yorumlar',
    keywords: ['harika', 'mükemmel', 'süper', 'çok iyi', 'güzel', 'başarılı', 'teşekkürler', 'en iyi', 'cashback', 'kolay', 'memnunum', 'kalite', 'hoşgeldin', 'great', 'perfect', 'excellent', 'love', 'easy', 'thank', 'best', 'amazing']
  }
];

export function clusterReviews(reviews: AnalyzedReview[]): ReviewCluster[] {
  if (!reviews || reviews.length === 0) return [];

  const clusterMap: Map<string, AnalyzedReview[]> = new Map();
  const unclustered: AnalyzedReview[] = [];

  CLUSTER_DEFINITIONS.forEach(c => clusterMap.set(c.id, []));

  reviews.forEach(review => {
    const textToMatch = [
      review.original_text || '',
      review.summary || '',
      review.dev_insight?.recommended_action || '',
      review.dev_insight?.suspected_component || '',
      review.pm_insight?.key_takeaway || '',
      (review.secondary_tags || []).join(' ')
    ].join(' ').toLowerCase();

    let matchedClusterId: string | null = null;
    let maxMatchCount = 0;

    // A tag that is already a cluster id wins
    const knownClusterIds = new Set(CLUSTER_DEFINITIONS.map(c => c.id));
    for (const tag of review.secondary_tags || []) {
      if (knownClusterIds.has(tag)) {
        matchedClusterId = tag;
        maxMatchCount = 10;
        break;
      }
    }

    // Check specific praise first if 5 stars with no bug
    if (!matchedClusterId) {
      if (review.rating >= 4 && review.primary_category === 'PRAISE') {
        matchedClusterId = 'positive_praise';
      } else {
        for (const def of CLUSTER_DEFINITIONS) {
          if (def.id === 'positive_praise' && review.rating < 4) continue;

          let matchCount = 0;
          for (const kw of def.keywords) {
            if (hasKeyword(textToMatch, kw)) {
              matchCount++;
            }
          }

          if (matchCount > maxMatchCount && matchCount >= 1) {
            maxMatchCount = matchCount;
            matchedClusterId = def.id;
          }
        }
      }
    }

    if (matchedClusterId) {
      clusterMap.get(matchedClusterId)!.push(review);
    } else if (review.primary_category === 'PRAISE' && review.rating >= 4) {
      clusterMap.get('positive_praise')!.push(review);
    } else {
      unclustered.push(review);
    }
  });

  const clusters: ReviewCluster[] = [];

  CLUSTER_DEFINITIONS.forEach(def => {
    const items = clusterMap.get(def.id) || [];
    if (items.length > 0) {
      const avgRating = Number((items.reduce((acc, r) => acc + r.rating, 0) / items.length).toFixed(1));
      const criticalCount = items.filter(r => r.urgency_score >= 4).length;
      const tagSet = new Set<string>();
      items.forEach(r => (r.secondary_tags || []).forEach(tag => tagSet.add(tag)));

      clusters.push({
        id: def.id,
        topic: t(def.topic),
        description: t(def.description),
        reviewCount: items.length,
        avgRating,
        criticalCount,
        primaryCategory: items[0].primary_category,
        tags: Array.from(tagSet).slice(0, 5),
        reviews: items
      });
    }
  });

  // Add remaining unclustered if any
  if (unclustered.length > 0) {
    const avgRating = Number((unclustered.reduce((acc, r) => acc + r.rating, 0) / unclustered.length).toFixed(1));
    const criticalCount = unclustered.filter(r => r.urgency_score >= 4).length;
    clusters.push({
      id: 'other_general',
      topic: t('Diğer Genel Geri Bildirimler'),
      description: t('Spesifik bir temaya bağlı olmayan bağımsız yorumlar ve öneriler'),
      reviewCount: unclustered.length,
      avgRating,
      criticalCount,
      primaryCategory: 'OTHER',
      tags: [],
      reviews: unclustered
    });
  }

  // Sort clusters: first by critical count descending, then by review count descending
  return clusters.sort((a, b) => {
    if (b.criticalCount !== a.criticalCount) return b.criticalCount - a.criticalCount;
    return b.reviewCount - a.reviewCount;
  });
}

/** Neutral topic names for praise contexts, where "… Sorunları" would read wrong. */
const NEUTRAL_TOPIC: Record<string, string> = {
  auth_login: 'Giriş ve güvenlik',
  transfer_payment: 'Para transferi',
  cards_atm: 'Kart ve ATM',
  crash_freeze: 'Uygulama kararlılığı',
  speed_performance: 'Hız ve performans',
  ui_ux_update: 'Arayüz ve tasarım',
  customer_support: 'Müşteri hizmetleri',
  positive_praise: 'Genel memnuniyet',
  other_general: 'Diğer',
};

export function neutralTopicName(cluster: Pick<ReviewCluster, 'id' | 'topic'>): string {
  return cluster.id in NEUTRAL_TOPIC ? t(NEUTRAL_TOPIC[cluster.id]) : cluster.topic;
}
