import { analyzeReviewOffline } from './ai-client';
import { getLang } from './i18n';
import { createProject, getProjectById, saveProjectReviews } from './storage';
import type { AnalyzedReview, Platform, PrimaryCategory, UrgencyScore } from './types';

/**
 * A made-up app with made-up reviews, so VoCus can be explored without an AI key or a real app.
 * Nothing here comes from a real store.
 */
export const DEMO_ID = 'demo';

interface Words {
  area: string;
  name: string;
  text: string;
  summary: string;
  reply?: string;
}

type Sample = [daysAgo: number, platform: Platform, version: string, rating: number, category: PrimaryCategory, urgency: UrgencyScore, tr: Words, en: Words];

const SAMPLES: Sample[] = [
  [
    1, 'Android', '2.4.0', 1, 'BUG_CRASH', 5,
    { area: "Giriş & Güvenlik", name: "Derya K.", text: "Son güncellemeden beri SMS kodu gelmiyor, hesabıma giremiyorum.", summary: "Güncelleme sonrası SMS doğrulama kodu ulaşmıyor, kullanıcı hesabına giremiyor.", reply: "Merhaba Derya! Yaşadığın aksaklık için üzgünüz. Bize destek@example.com adresinden ulaşırsan hemen yardımcı olalım. 💚" },
    { area: "Login & Security", name: "Emma K.", text: "Since the last update the SMS code never arrives and I cannot get into my account.", summary: "After the update the SMS code does not arrive, so the user is locked out.", reply: "Hi Emma! Sorry about the trouble. Write to us at support@example.com and we will help right away. 💚" },
  ],
  [
    1, 'iOS', '2.4.0', 2, 'BUG_CRASH', 5,
    { area: "Giriş & Güvenlik", name: "Onur", text: "Face ID ile giriş çalışmıyor, her seferinde şifre soruyor.", summary: "Yüz tanıma ile giriş devreye girmiyor, kullanıcı her seferinde şifre yazıyor." },
    { area: "Login & Security", name: "Owen", text: "Face ID login does not work, it asks for my password every time.", summary: "Face recognition does not start, so the user types the password every time." },
  ],
  [
    2, 'Android', '2.4.0', 2, 'PERFORMANCE', 4,
    { area: "Ana Ekran & Navigasyon", name: "Seda", text: "Yeni sürüm çok yavaş, ana sayfa 10 saniyede açılıyor.", summary: "Yeni sürümde ana ekran geç açılıyor.", reply: "Merhaba Seda! Geri bildirimin için teşekkürler. Cihaz modelini destek@example.com adresine yazarsan inceleyelim. 💚" },
    { area: "Home & Navigation", name: "Sarah", text: "The new version is very slow, the home screen takes 10 seconds to open.", summary: "The home screen opens slowly in the new version.", reply: "Hi Sarah! Thanks for telling us. Send your device model to support@example.com and we will look into it. 💚" },
  ],
  [
    3, 'Android', '2.4.0', 5, 'PRAISE', 1,
    { area: "Para Transferi", name: "Hakan T.", text: "Para göndermek hiç bu kadar kolay olmamıştı, teşekkürler.", summary: "Kullanıcı para gönderme kolaylığından çok memnun.", reply: "Merhaba Hakan! Güzel yorumun için teşekkürler, iyi ki varsın. 💚" },
    { area: "Money Transfer", name: "Henry T.", text: "Sending money has never been this easy, thank you.", summary: "The user is very happy with how easy it is to send money.", reply: "Hi Henry! Thank you for the kind words. 💚" },
  ],
  [
    4, 'iOS', '2.4.0', 4, 'FEATURE_REQUEST', 2,
    { area: "Ana Ekran & Navigasyon", name: "Melis", text: "Uygulama güzel ama koyu tema gelsin lütfen, gece gözüm yoruluyor.", summary: "Kullanıcı gece kullanımı için koyu tema istiyor." },
    { area: "Home & Navigation", name: "Mia", text: "Nice app, but please add a dark theme, my eyes get tired at night.", summary: "The user wants a dark theme for use at night." },
  ],
  [
    5, 'Android', '2.4.0', 3, 'FEATURE_REQUEST', 2,
    { area: "Ödemeler & Faturalar", name: "Tolga", text: "Harcamaları kategorilere ayırıp grafik gösterse harika olur.", summary: "Kullanıcı harcamalarını kategori ve grafikle takip etmek istiyor.", reply: "Merhaba Tolga! Önerini ekibimize ilettik, teşekkürler. 💚" },
    { area: "Payments & Bills", name: "Tom", text: "It would be great if it sorted my spending into categories and showed a chart.", summary: "The user wants to follow spending by category, with charts.", reply: "Hi Tom! We passed your idea on to the team, thank you. 💚" },
  ],
  [
    6, 'Android', '2.4.0', 1, 'PAYMENT_SUBSCRIPTION', 5,
    { area: "Para Transferi", name: "Gizem A.", text: "Gönderdiğim para iki gündür karşı tarafa geçmedi, kimse dönüş yapmıyor.", summary: "Transfer iki gündür tamamlanmadı ve kullanıcı destekten yanıt alamıyor.", reply: "Merhaba Gizem! Yaşadığın durum için üzgünüz. İşlem numaranı destek@example.com adresine iletirsen öncelikle inceleyeceğiz. 💚" },
    { area: "Money Transfer", name: "Grace A.", text: "The money I sent two days ago has not arrived and nobody answers me.", summary: "A transfer has not arrived for two days and support does not reply.", reply: "Hi Grace! We are sorry about this. Send the transaction number to support@example.com and we will look at it first. 💚" },
  ],
  [
    8, 'iOS', '2.4.0', 1, 'BUG_CRASH', 5,
    { area: "Giriş & Güvenlik", name: "Baran", text: "Uygulama açılır açılmaz kapanıyor, silip yükledim yine aynı.", summary: "Uygulama açılışta kapanıyor, yeniden yüklemek çözmüyor." },
    { area: "Login & Security", name: "Ben", text: "The app closes as soon as I open it. I reinstalled it, same thing.", summary: "The app closes on launch, and reinstalling does not help." },
  ],
  [
    9, 'Android', '2.4.0', 5, 'PRAISE', 1,
    { area: "Kart & Teslimat", name: "Ece", text: "Sanal kart anında oluştu, internet alışverişinde çok rahatım.", summary: "Kullanıcı sanal kartın hızlı oluşmasından memnun.", reply: "Merhaba Ece! Beğenmene çok sevindik. 💚" },
    { area: "Cards & Delivery", name: "Ella", text: "My virtual card was ready instantly, shopping online feels safe now.", summary: "The user likes how quickly the virtual card was created.", reply: "Hi Ella! We are so glad you like it. 💚" },
  ],
  [
    11, 'Android', '2.3.1', 4, 'FEATURE_REQUEST', 2,
    { area: "Ödemeler & Faturalar", name: "Cenk", text: "Akıllı saatten ödeme yapabilsek süper olur.", summary: "Kullanıcı akıllı saatle ödeme yapabilmek istiyor.", reply: "Merhaba Cenk! Harika bir öneri, not aldık. 💚" },
    { area: "Payments & Bills", name: "Jack", text: "Being able to pay from my smartwatch would be awesome.", summary: "The user wants to pay with a smartwatch.", reply: "Hi Jack! Great idea, we noted it. 💚" },
  ],
  [
    13, 'iOS', '2.3.1', 2, 'UX_UI_ISSUE', 3,
    { area: "Bildirim & Canlı Destek", name: "Pelin", text: "Canlı desteğe bağlanmak için beş menü geçiyorum, bulmak çok zor.", summary: "Canlı desteğe ulaşmak çok fazla adım gerektiriyor." },
    { area: "Notifications & Support", name: "Paige", text: "I go through five menus to reach live support, it is very hard to find.", summary: "Reaching live support takes too many steps." },
  ],
  [
    15, 'Android', '2.3.1', 5, 'PRAISE', 1,
    { area: "Bildirim & Canlı Destek", name: "Ufuk", text: "Destek ekibi beş dakikada sorunumu çözdü, helal olsun.", summary: "Kullanıcı destek ekibinin hızlı çözümünden memnun.", reply: "Merhaba Ufuk! Ekibimize ileteceğiz, çok teşekkürler. 💚" },
    { area: "Notifications & Support", name: "Finn", text: "The support team solved my problem in five minutes, well done.", summary: "The user is happy with how fast support solved the problem.", reply: "Hi Finn! We will tell the team, thank you. 💚" },
  ],
  [
    18, 'Android', '2.3.1', 2, 'PAYMENT_SUBSCRIPTION', 4,
    { area: "Kart & Teslimat", name: "Nalan", text: "Kartım üç haftadır gelmedi, kurye takip linki de çalışmıyor.", summary: "Fiziksel kart üç haftadır teslim edilmedi ve takip bağlantısı çalışmıyor.", reply: "Merhaba Nalan! Gecikme için üzgünüz. Bilgilerini destek@example.com adresine yazarsan kargonu takip edelim. 💚" },
    { area: "Cards & Delivery", name: "Nora", text: "My card has not arrived for three weeks and the tracking link is broken.", summary: "The card has not been delivered for three weeks and the tracking link does not work.", reply: "Hi Nora! Sorry for the delay. Write to support@example.com and we will trace the delivery. 💚" },
  ],
  [
    22, 'iOS', '2.3.1', 5, 'PRAISE', 1,
    { area: "Ana Ekran & Navigasyon", name: "İlker", text: "Sade ve anlaşılır, annem bile rahatça kullanıyor.", summary: "Kullanıcı arayüzün sadeliğini övüyor." },
    { area: "Home & Navigation", name: "Isaac", text: "Simple and clear, even my mother uses it with ease.", summary: "The user praises the simple interface." },
  ],
  [
    26, 'Android', '2.3.1', 3, 'FEATURE_REQUEST', 2,
    { area: "Para Transferi", name: "Yasin", text: "Sık para gönderdiğim kişileri favorilere ekleyebilsem iyi olur.", summary: "Kullanıcı sık gönderim yaptığı kişileri favorilere eklemek istiyor.", reply: "Merhaba Yasin! Önerin için teşekkürler. 💚" },
    { area: "Money Transfer", name: "Ryan", text: "I wish I could save the people I often send money to as favourites.", summary: "The user wants to save frequent recipients as favourites.", reply: "Hi Ryan! Thank you for the suggestion. 💚" },
  ],
  [
    31, 'Android', '2.3.0', 4, 'PRAISE', 1,
    { area: "Ödemeler & Faturalar", name: "Sibel", text: "Faturaları otomatik ödüyor, unutma derdi bitti.", summary: "Otomatik fatura ödemesi kullanıcıyı rahatlatmış.", reply: "Merhaba Sibel! Ne güzel, keyifle kullan. 💚" },
    { area: "Payments & Bills", name: "Sophie", text: "It pays my bills automatically, I never forget one now.", summary: "Automatic bill payment gives the user peace of mind.", reply: "Hi Sophie! Lovely to hear. 💚" },
  ],
  [
    35, 'iOS', '2.3.0', 3, 'UX_UI_ISSUE', 3,
    { area: "Kimlik Doğrulama", name: "Arda", text: "Kimlik okutma adımında üç kez denemem gerekti.", summary: "Kimlik okutma ilk denemede başarılı olmuyor." },
    { area: "Identity Check", name: "Adam", text: "I had to try three times to scan my ID.", summary: "Scanning the ID does not work on the first try." },
  ],
  [
    38, 'Android', '2.3.0', 5, 'PRAISE', 1,
    { area: "Para Transferi", name: "Buse", text: "Gece yarısı bile anında para gidiyor, çok iyi.", summary: "Kullanıcı transferlerin her saatte anında ulaşmasını övüyor.", reply: "Merhaba Buse! Teşekkürler, iyi ki varsın. 💚" },
    { area: "Money Transfer", name: "Beth", text: "Money arrives instantly even at midnight, very good.", summary: "The user praises transfers that arrive instantly at any hour.", reply: "Hi Beth! Thank you so much. 💚" },
  ],
  [
    42, 'Android', '2.3.0', 2, 'PERFORMANCE', 3,
    { area: "Ana Ekran & Navigasyon", name: "Koray", text: "İşlem geçmişi geç yükleniyor, bazen hiç açılmıyor.", summary: "İşlem geçmişi ekranı geç yükleniyor.", reply: "Merhaba Koray! Bildirdiğin için teşekkürler, inceliyoruz. 💚" },
    { area: "Home & Navigation", name: "Kyle", text: "The history is slow to load, sometimes it never opens.", summary: "The transaction history loads slowly.", reply: "Hi Kyle! Thanks for reporting it, we are looking into it. 💚" },
  ],
  [
    47, 'iOS', '2.3.0', 4, 'PRAISE', 1,
    { area: "Kart & Teslimat", name: "Defne", text: "Kart tasarımı çok şık, teslimat da hızlıydı.", summary: "Kullanıcı kart tasarımını ve teslimat hızını beğenmiş." },
    { area: "Cards & Delivery", name: "Daisy", text: "The card looks great and it came quickly.", summary: "The user likes the card design and the fast delivery." },
  ],
];

/** Adds the demo app in the interface language. Does nothing when it is already there. */
export function addDemoApp(): boolean {
  if (getProjectById(DEMO_ID)) return false;
  const english = getLang() === 'en';
  const name = english ? 'Demo Wallet' : 'Demo Cüzdan';
  createProject({
    id: DEMO_ID,
    name,
    description: '',
    icon: '💚',
    iosAppId: '',
    androidPackageName: '',
    country: 'tr',
    language: 'tr',
    ingestion: { frequency: 'manual', defaultDateRangeDays: 30, defaultFetchCount: 50 },
  });
  const reviews = SAMPLES.map(([daysAgo, platform, app_version, rating, category, urgency, tr, en], i): AnalyzedReview => {
    const { area, name: user_name, text, summary, reply } = english ? en : tr;
    const date = new Date(Date.now() - daysAgo * 86_400_000).toISOString();
    const base = analyzeReviewOffline({ review_id: `demo_${i + 1}`, platform, app_name: name, app_id: DEMO_ID, user_name, rating, date, text, app_version });
    return {
      ...base,
      projectId: DEMO_ID,
      primary_category: category,
      secondary_tags: [],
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
      engine_type: 'AI', // written by hand, but complete like an AI analysis
    };
  });
  saveProjectReviews(DEMO_ID, reviews);
  return true;
}
