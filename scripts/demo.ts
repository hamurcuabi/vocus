/**
 * Adds a made-up app with made-up reviews, so VoCus can be explored without an AI key or a real app.
 * Run with `npm run demo`. Nothing here comes from a real store.
 */
import { analyzeReviewOffline } from '../src/lib/ai-client';
import { getProjectById, createProject, saveProjectReviews } from '../src/lib/storage';
import type { AnalyzedReview, Platform, PrimaryCategory, UrgencyScore } from '../src/lib/types';

const ID = 'demo-cuzdan';

type Sample = [daysAgo: number, platform: Platform, version: string, rating: number, category: PrimaryCategory, urgency: UrgencyScore, area: string, name: string, text: string, summary: string, reply?: string];

const SAMPLES: Sample[] = [
  [1, 'Android', '2.4.0', 1, 'BUG_CRASH', 5, 'Giriş & Güvenlik', 'Derya K.', 'Son güncellemeden beri SMS kodu gelmiyor, hesabıma giremiyorum.', 'Güncelleme sonrası SMS doğrulama kodu ulaşmıyor, kullanıcı hesabına giremiyor.', 'Merhaba Derya! Yaşadığın aksaklık için üzgünüz. Bize destek@example.com adresinden ulaşırsan hemen yardımcı olalım. 💚'],
  [1, 'iOS', '2.4.0', 2, 'BUG_CRASH', 5, 'Giriş & Güvenlik', 'Onur', 'Face ID ile giriş çalışmıyor, her seferinde şifre soruyor.', 'Yüz tanıma ile giriş devreye girmiyor, kullanıcı her seferinde şifre yazıyor.'],
  [2, 'Android', '2.4.0', 2, 'PERFORMANCE', 4, 'Ana Ekran & Navigasyon', 'Seda', 'Yeni sürüm çok yavaş, ana sayfa 10 saniyede açılıyor.', 'Yeni sürümde ana ekran geç açılıyor.', 'Merhaba Seda! Geri bildirimin için teşekkürler. Cihaz modelini destek@example.com adresine yazarsan inceleyelim. 💚'],
  [3, 'Android', '2.4.0', 5, 'PRAISE', 1, 'Para Transferi', 'Hakan T.', 'Para göndermek hiç bu kadar kolay olmamıştı, teşekkürler.', 'Kullanıcı para gönderme kolaylığından çok memnun.', 'Merhaba Hakan! Güzel yorumun için teşekkürler, iyi ki varsın. 💚'],
  [4, 'iOS', '2.4.0', 4, 'FEATURE_REQUEST', 2, 'Ana Ekran & Navigasyon', 'Melis', 'Uygulama güzel ama koyu tema gelsin lütfen, gece gözüm yoruluyor.', 'Kullanıcı gece kullanımı için koyu tema istiyor.'],
  [5, 'Android', '2.4.0', 3, 'FEATURE_REQUEST', 2, 'Ödemeler & Faturalar', 'Tolga', 'Harcamaları kategorilere ayırıp grafik gösterse harika olur.', 'Kullanıcı harcamalarını kategori ve grafikle takip etmek istiyor.', 'Merhaba Tolga! Önerini ekibimize ilettik, teşekkürler. 💚'],
  [6, 'Android', '2.4.0', 1, 'PAYMENT_SUBSCRIPTION', 5, 'Para Transferi', 'Gizem A.', 'Gönderdiğim para iki gündür karşı tarafa geçmedi, kimse dönüş yapmıyor.', 'Transfer iki gündür tamamlanmadı ve kullanıcı destekten yanıt alamıyor.', 'Merhaba Gizem! Yaşadığın durum için üzgünüz. İşlem numaranı destek@example.com adresine iletirsen öncelikle inceleyeceğiz. 💚'],
  [8, 'iOS', '2.4.0', 1, 'BUG_CRASH', 5, 'Giriş & Güvenlik', 'Baran', 'Uygulama açılır açılmaz kapanıyor, silip yükledim yine aynı.', 'Uygulama açılışta kapanıyor, yeniden yüklemek çözmüyor.'],
  [9, 'Android', '2.4.0', 5, 'PRAISE', 1, 'Kart & Teslimat', 'Ece', 'Sanal kart anında oluştu, internet alışverişinde çok rahatım.', 'Kullanıcı sanal kartın hızlı oluşmasından memnun.', 'Merhaba Ece! Beğenmene çok sevindik. 💚'],
  [11, 'Android', '2.3.1', 4, 'FEATURE_REQUEST', 2, 'Ödemeler & Faturalar', 'Cenk', 'Akıllı saatten ödeme yapabilsek süper olur.', 'Kullanıcı akıllı saatle ödeme yapabilmek istiyor.', 'Merhaba Cenk! Harika bir öneri, not aldık. 💚'],
  [13, 'iOS', '2.3.1', 2, 'UX_UI_ISSUE', 3, 'Bildirim & Canlı Destek', 'Pelin', 'Canlı desteğe bağlanmak için beş menü geçiyorum, bulmak çok zor.', 'Canlı desteğe ulaşmak çok fazla adım gerektiriyor.'],
  [15, 'Android', '2.3.1', 5, 'PRAISE', 1, 'Bildirim & Canlı Destek', 'Ufuk', 'Destek ekibi beş dakikada sorunumu çözdü, helal olsun.', 'Kullanıcı destek ekibinin hızlı çözümünden memnun.', 'Merhaba Ufuk! Ekibimize ileteceğiz, çok teşekkürler. 💚'],
  [18, 'Android', '2.3.1', 2, 'PAYMENT_SUBSCRIPTION', 4, 'Kart & Teslimat', 'Nalan', 'Kartım üç haftadır gelmedi, kurye takip linki de çalışmıyor.', 'Fiziksel kart üç haftadır teslim edilmedi ve takip bağlantısı çalışmıyor.', 'Merhaba Nalan! Gecikme için üzgünüz. Bilgilerini destek@example.com adresine yazarsan kargonu takip edelim. 💚'],
  [22, 'iOS', '2.3.1', 5, 'PRAISE', 1, 'Ana Ekran & Navigasyon', 'İlker', 'Sade ve anlaşılır, annem bile rahatça kullanıyor.', 'Kullanıcı arayüzün sadeliğini övüyor.'],
  [26, 'Android', '2.3.1', 3, 'FEATURE_REQUEST', 2, 'Para Transferi', 'Yasin', 'Sık para gönderdiğim kişileri favorilere ekleyebilsem iyi olur.', 'Kullanıcı sık gönderim yaptığı kişileri favorilere eklemek istiyor.', 'Merhaba Yasin! Önerin için teşekkürler. 💚'],
  [31, 'Android', '2.3.0', 4, 'PRAISE', 1, 'Ödemeler & Faturalar', 'Sibel', 'Faturaları otomatik ödüyor, unutma derdi bitti.', 'Otomatik fatura ödemesi kullanıcıyı rahatlatmış.', 'Merhaba Sibel! Ne güzel, keyifle kullan. 💚'],
  [35, 'iOS', '2.3.0', 3, 'UX_UI_ISSUE', 3, 'Kimlik Doğrulama', 'Arda', 'Kimlik okutma adımında üç kez denemem gerekti.', 'Kimlik okutma ilk denemede başarılı olmuyor.'],
  [38, 'Android', '2.3.0', 5, 'PRAISE', 1, 'Para Transferi', 'Buse', 'Gece yarısı bile anında para gidiyor, çok iyi.', 'Kullanıcı transferlerin her saatte anında ulaşmasını övüyor.', 'Merhaba Buse! Teşekkürler, iyi ki varsın. 💚'],
  [42, 'Android', '2.3.0', 2, 'PERFORMANCE', 3, 'Ana Ekran & Navigasyon', 'Koray', 'İşlem geçmişi geç yükleniyor, bazen hiç açılmıyor.', 'İşlem geçmişi ekranı geç yükleniyor.', 'Merhaba Koray! Bildirdiğin için teşekkürler, inceliyoruz. 💚'],
  [47, 'iOS', '2.3.0', 4, 'PRAISE', 1, 'Kart & Teslimat', 'Defne', 'Kart tasarımı çok şık, teslimat da hızlıydı.', 'Kullanıcı kart tasarımını ve teslimat hızını beğenmiş.'],
];

if (getProjectById(ID)) {
  console.log('Örnek uygulama zaten ekli.');
} else {
  createProject({
    id: ID,
    name: 'Demo Cüzdan',
    description: 'Uydurma örnek uygulama',
    icon: '💚',
    iosAppId: '',
    androidPackageName: '',
    country: 'tr',
    language: 'tr',
    aiProvider: 'gemini',
    aiModel: 'gemini-2.5-flash',
    ingestion: { frequency: 'daily', defaultDateRangeDays: 30, defaultFetchCount: 50 },
  });
  const reviews: AnalyzedReview[] = SAMPLES.map(([daysAgo, platform, version, rating, category, urgency, area, name, text, summary, reply], i) => {
    const date = new Date(Date.now() - daysAgo * 86_400_000).toISOString();
    const base = analyzeReviewOffline({ review_id: `demo_${i + 1}`, platform, app_name: 'Demo Cüzdan', app_id: ID, user_name: name, rating, date, text, app_version: version });
    return {
      ...base,
      projectId: ID,
      primary_category: category,
      sentiment: rating >= 4 ? 'POSITIVE' : rating === 3 ? 'NEUTRAL' : 'NEGATIVE',
      urgency_score: urgency,
      summary,
      pm_insight: { key_takeaway: summary, feature_opportunity: category === 'FEATURE_REQUEST' ? summary : null },
      dev_insight: { ...base.dev_insight, suspected_component: area },
      reply_text: reply,
      reply_date: reply ? date : undefined,
      status: 'OPEN',
      is_analyzed: true,
      analysis_status: 'ANALYZED',
    };
  });
  saveProjectReviews(ID, reviews);
  console.log(`Örnek uygulama eklendi: ${reviews.length} uydurma yorum. Açın: http://localhost:3000/projects/${ID}/summary`);
}
