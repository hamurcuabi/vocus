'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { AiConnection, type ConnectedAi } from '@/components/ai-connection';
import { changeLanguage } from '@/components/shell/app-gate';
import { useToast } from '@/components/toast-provider';
import { getLang, t } from '@/lib/i18n';
import { getThemeChoice, setThemeChoice, type ThemeChoice } from '@/lib/theme';

interface Settings {
  ai: ConnectedAi | null;
}

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-5">
      <div>
        <h2 className="text-base font-semibold text-slate-100">{title}</h2>
        <p className="text-sm text-slate-400 mt-1 leading-relaxed">{description}</p>
      </div>
      {children}
    </section>
  );
}

function Choices<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (value: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-3">
      {options.map(([id, name]) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={value === id}
          onClick={() => value !== id && onChange(id)}
          className={`flex-1 h-11 rounded-xl border text-sm font-medium ${value === id ? 'border-emerald-500 bg-emerald-500/10 text-slate-100' : 'border-slate-800 text-slate-300 hover:border-slate-600'}`}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

export default function AppSettingsPage() {
  const { showError, showSuccess } = useToast();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [theme, setTheme] = useState<ThemeChoice>(getThemeChoice);
  const lang = getLang();
  const router = useRouter();
  // Back to where the settings were opened from; opened directly, to the app list.
  const goBack = () => (window.history.length > 1 ? router.back() : router.push('/'));

  const load = useCallback(() => {
    fetch('/api/app/settings').then((r) => r.json()).then(setSettings).catch(() => {});
  }, []);
  useEffect(load, [load]);

  const save = async (body: object, done: string) => {
    try {
      const res = await fetch('/api/app/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!data.success) {
        showError(t('Kaydedilemedi'), data.error);
        return;
      }
      showSuccess(done);
      load();
    } catch {
      showError(t('Kaydedilemedi'), t('VoCus’a ulaşılamadı. Yeniden deneyin.'));
    }
  };

  if (!settings) return <Loader2 className="w-6 h-6 mx-auto mt-20 animate-spin text-slate-400" />;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={goBack}
          aria-label={t('Geri')}
          title={t('Geri')}
          className="w-9 h-9 -ml-1 rounded-xl inline-flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-2xl font-bold tracking-tight text-white">{t('Genel ayarlar')}</h1>
      </div>

      <Section title={t('Dil')} description={t('Arayüz ve bundan sonraki AI metinleri bu dilde olur. Daha önce yazılmış analizler değişmez.')}>
        <Choices
          label={t('Dil')}
          value={lang}
          options={[['tr', 'Türkçe'], ['en', 'English']]}
          onChange={(id) => changeLanguage(id).catch(() => showError(t('Kaydedilemedi')))}
        />
      </Section>

      <Section title={t('Görünüm')} description={t('Sistem seçilirse bilgisayarınızın açık ya da koyu ayarına uyar.')}>
        <Choices
          label={t('Görünüm')}
          value={theme}
          options={[['system', t('Sistem')], ['light', t('Açık')], ['dark', t('Koyu')]]}
          onChange={(choice) => {
            setThemeChoice(choice);
            setTheme(choice);
          }}
        />
      </Section>

      <Section
        title={t('AI bağlantısı')}
        description={t('Yorum analizi, cevap taslağı, Özellik Lab ve Müşteri Lab için gerekir. Bu özellikler çalışırken yorum metinleri seçtiğiniz AI’a gönderilir. Anahtar yalnızca bu bilgisayarda saklanır.')}
      >
        <AiConnection connected={settings.ai} onChange={load} onDisconnect={() => save({ disconnectAi: true }, t('AI bağlantısı kaldırıldı'))} />
      </Section>

    </div>
  );
}
