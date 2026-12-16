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
import { t } from '@/lib/i18n';

const STEPS = [
  {
    get title() { return t('Uygulamanızı ekleyin'); },
    get text() { return t('Adını yazın ya da mağaza linkini yapıştırın. App Store ve Google Play sayfaları otomatik bulunur.'); },
    icon: Search,
  },
  {
    get title() { return t('Yorumlar analiz edilir'); },
    get text() { return t('Her yorumun kategorisi, aciliyeti ve duygusu belirlenir; ürün ve teknik ekip için kısa çıkarımlar yazılır.'); },
    icon: Sparkles,
  },
  {
    get title() { return t('Ekibiniz harekete geçer'); },
    get text() { return t('Destek ekibi cevaplar, ürün ekibi talepleri önceliklendirir, geliştiriciler hataları görür.'); },
    icon: Check,
  },
];

const FEATURES = [
  {
    get title() { return t('Yorumlar'); },
    get text() { return t('Tüm yorumlar tek listede. Hazır görünümler (Kritik, Hatalar, Talepler), arama ve klavye kısayollarıyla hızlıca ayıklayın.'); },
    icon: Inbox,
  },
  {
    get title() { return t('AI ile cevap taslağı'); },
    get text() { return t('Marka dilinize uygun, düzenlenebilir cevaplar. Mağazadaki cevaplarınızdan kendiliğinden öğrenir.'); },
    icon: MessageCircleReply,
  },
  {
    get title() { return t('Genel Bakış ve aylık rapor'); },
    get text() { return t('Puan, kritik sorunlar ve talepler tek sayfada. Ay ay karşılaştırmalı rapor, PDF ve panoya kopyalama.'); },
    icon: LayoutDashboard,
  },
  {
    get title() { return t('İçgörüler'); },
    get text() { return t('Yorumlar konu konu gruplanır: kullanıcıyı ne kaybettiriyor, ne istiyor, neyi seviyor.'); },
    icon: Lightbulb,
  },
  {
    get title() { return t('Sürüm takibi'); },
    get text() { return t('Her sürümün puanı ve hata sayısı. Yeni sürümle puan düştüyse hemen görünür.'); },
    icon: GitBranch,
  },
  {
    get title() { return t('Bildirimler'); },
    get text() { return t('Kritik yorumlar Slack, Teams veya Discord’a düşer.'); },
    icon: BellRing,
  },
  {
    get title() { return t('Özellik Lab (Beta)'); },
    get text() { return t('Benzer uygulamaların mağaza sayfaları ve yorumlarından özellik fikirleri çıkarın.'); },
    icon: FlaskConical,
  },
  {
    get title() { return t('Müşteri Lab (Beta)'); },
    get text() { return t('Yeni fikirleri yayına almadan önce sanal müşterilere sorun.'); },
    icon: Users,
  },
  {
    get title() { return t('Veri güvenliği'); },
    get text() { return t('API anahtarları ve erişim jetonları yalnızca sunucuda tutulur; tarayıcıya hiçbir zaman gönderilmez.'); },
    icon: Lock,
  },
];

export default function HowItWorksPage() {
  return (
    <div className="space-y-16 pb-12">
      <section className="max-w-3xl space-y-4">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
          {t('Kullanıcılarınızın mağazalarda ne söylediğini her gün, tek yerde görün.')}
        </h1>
        <p className="text-lg text-slate-400 leading-relaxed">
          {t('VoCus, App Store ve Google Play yorumlarını toplar, AI ile sınıflandırır ve ekibinizin yapacağı işe dönüştürür: cevaplanacak yorumlar, düzeltilecek hatalar, yol haritasına girecek talepler.')}
        </p>
        <div className="flex gap-3 pt-2">
          <Link href="/" className="inline-flex items-center h-11 px-5 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white">
            {t('Uygulamalarıma git')}
          </Link>
        </div>
      </section>

      <section className="space-y-6">
        <h2 className="text-xl font-semibold text-slate-100">{t('Nasıl çalışır')}</h2>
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
        <h2 className="text-xl font-semibold text-slate-100">{t('Neler var')}</h2>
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
    </div>
  );
}
