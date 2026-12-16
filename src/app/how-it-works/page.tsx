import React from 'react';
import Link from 'next/link';
import {
  BellRing,
  Check,
  GitBranch,
  Inbox,
  LayoutDashboard,
  Lightbulb,
  Lock,
  MessageCircleReply,
  Search,
  Sparkles,
  FlaskConical,
  Users,
} from 'lucide-react';

const STEPS = [
  {
    title: 'Uygulamanızı ekleyin',
    text: 'Adını yazın ya da mağaza linkini yapıştırın. App Store ve Google Play sayfaları otomatik bulunur.',
    icon: Search,
  },
  {
    title: 'Yorumlar analiz edilir',
    text: 'Her yorumun kategorisi, aciliyeti ve duygusu belirlenir; ürün ve teknik ekip için kısa çıkarımlar yazılır.',
    icon: Sparkles,
  },
  {
    title: 'Ekibiniz harekete geçer',
    text: 'Destek ekibi cevaplar, ürün ekibi talepleri önceliklendirir, geliştiriciler hataları görür.',
    icon: Check,
  },
];

const FEATURES = [
  {
    title: 'Yorumlar',
    text: 'Tüm yorumlar tek listede. Hazır görünümler (Kritik, Hatalar, Talepler), arama ve klavye kısayollarıyla hızlıca ayıklayın.',
    icon: Inbox,
  },
  {
    title: 'AI ile cevap taslağı',
    text: 'Marka dilinize uygun, düzenlenebilir cevaplar. Mağazadaki cevaplarınızdan kendiliğinden öğrenir.',
    icon: MessageCircleReply,
  },
  {
    title: 'Genel Bakış ve aylık rapor',
    text: 'Puan, kritik sorunlar ve talepler tek sayfada. Ay ay karşılaştırmalı rapor, PDF ve panoya kopyalama.',
    icon: LayoutDashboard,
  },
  {
    title: 'İçgörüler',
    text: 'Yorumlar konu konu gruplanır: kullanıcıyı ne kaybettiriyor, ne istiyor, neyi seviyor.',
    icon: Lightbulb,
  },
  {
    title: 'Sürüm takibi',
    text: 'Her sürümün puanı ve hata sayısı. Yeni sürümle puan düştüyse hemen görünür.',
    icon: GitBranch,
  },
  {
    title: 'Bildirimler',
    text: 'Kritik yorumlar Slack, Teams veya Discord’a düşer.',
    icon: BellRing,
  },
  {
    title: 'Özellik Lab (Beta)',
    text: 'Benzer uygulamaların mağaza sayfaları ve yorumlarından özellik fikirleri çıkarın.',
    icon: FlaskConical,
  },
  {
    title: 'Müşteri Lab (Beta)',
    text: 'Yeni fikirleri yayına almadan önce sanal müşterilere sorun.',
    icon: Users,
  },
  {
    title: 'Veri güvenliği',
    text: 'API anahtarları ve erişim jetonları yalnızca sunucuda tutulur; tarayıcıya hiçbir zaman gönderilmez.',
    icon: Lock,
  },
];

const PLANS = [
  {
    name: 'Başlangıç',
    who: 'Tek uygulama, küçük ekipler',
    items: ['1 uygulama (iOS + Android)', 'Yorumlar ve AI analiz', 'Genel Bakış ve aylık rapor'],
  },
  {
    name: 'Ekip',
    who: 'Ürün, destek ve geliştirme ekipleri',
    items: ['5 uygulamaya kadar', 'Marka dilinizle AI cevap taslağı', 'Slack / Teams bildirimleri'],
    highlight: true,
  },
  {
    name: 'Kurumsal',
    who: 'Çok markalı ve regüle sektörler',
    items: ['Sınırsız uygulama', 'Müşteri Lab', 'Resmi mağaza API’leri', 'Kurum içi kurulum seçeneği', 'Öncelikli destek'],
  },
];

export default function HowItWorksPage() {
  return (
    <div className="space-y-16 pb-12">
      <section className="max-w-3xl space-y-4">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
          Kullanıcılarınızın mağazalarda ne söylediğini her gün, tek yerde görün.
        </h1>
        <p className="text-lg text-slate-400 leading-relaxed">
          VoCus, App Store ve Google Play yorumlarını toplar, AI ile sınıflandırır ve ekibinizin yapacağı işe dönüştürür: cevaplanacak
          yorumlar, düzeltilecek hatalar, yol haritasına girecek talepler.
        </p>
        <div className="flex gap-3 pt-2">
          <Link href="/" className="inline-flex items-center h-11 px-5 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white">
            Uygulamalarıma git
          </Link>
        </div>
      </section>

      <section className="space-y-6">
        <h2 className="text-xl font-semibold text-slate-100">Nasıl çalışır</h2>
        <ol className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 space-y-3">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-full bg-emerald-500/15 text-emerald-300 text-sm font-semibold flex items-center justify-center">
                  {i + 1}
                </span>
                <s.icon className="w-5 h-5 text-slate-400" />
              </div>
              <h3 className="text-base font-semibold text-slate-100">{s.title}</h3>
              <p className="text-sm text-slate-400 leading-relaxed">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-6">
        <h2 className="text-xl font-semibold text-slate-100">Neler var</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5 space-y-2">
              <f.icon className="w-5 h-5 text-emerald-400" />
              <h3 className="text-sm font-semibold text-slate-100">{f.title}</h3>
              <p className="text-sm text-slate-400 leading-relaxed">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-100">Paketler</h2>
          <p className="text-sm text-slate-400 mt-1">Uygulama sayısına ve ekibinizin ihtiyacına göre.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {PLANS.map((p) => (
            <div
              key={p.name}
              className={`rounded-2xl border p-6 space-y-4 ${
                p.highlight ? 'border-emerald-500/50 bg-emerald-500/5' : 'border-slate-800 bg-slate-900/40'
              }`}
            >
              <div>
                <h3 className="text-lg font-semibold text-slate-100">{p.name}</h3>
                <p className="text-sm text-slate-400">{p.who}</p>
              </div>
              <ul className="space-y-2">
                {p.items.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm text-slate-300">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
