'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Loader2 } from 'lucide-react';
import { changeLanguage } from '@/components/shell/app-gate';
import { useToast } from '@/components/toast-provider';
import { getLang, t } from '@/lib/i18n';
import { getThemeChoice, setThemeChoice, type ThemeChoice } from '@/lib/theme';

interface Settings {
  hasPassword: boolean;
  geminiKey: string | null;
  keyFromEnv: boolean;
}

const INPUT = 'w-full h-11 px-3 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500';
const PRIMARY = 'h-11 px-5 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50 inline-flex items-center justify-center gap-2 shrink-0';
const SECONDARY = 'h-11 px-5 rounded-xl text-sm font-medium border border-slate-700 text-slate-200 hover:bg-slate-800 disabled:opacity-50 shrink-0';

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
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [theme, setTheme] = useState<ThemeChoice>(getThemeChoice);
  const lang = getLang();

  const load = useCallback(() => {
    fetch('/api/app/settings').then((r) => r.json()).then(setSettings).catch(() => {});
  }, []);
  useEffect(load, [load]);

  const save = async (body: object, done: string) => {
    setBusy(true);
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
      setKey('');
      setCurrentPassword('');
      setNewPassword('');
      showSuccess(done);
      load();
    } catch {
      showError(t('Kaydedilemedi'), t('VoCus’a ulaşılamadı. Yeniden deneyin.'));
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    await fetch('/api/app/login', { method: 'DELETE' });
    window.location.assign('/login');
  };

  if (!settings) return <Loader2 className="w-6 h-6 mx-auto mt-20 animate-spin text-slate-400" />;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold tracking-tight text-white">{t('Genel ayarlar')}</h1>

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
        title={t('AI anahtarı')}
        description={t('Yorum analizi, cevap taslağı, Özellik Lab ve Müşteri Lab için Google Gemini anahtarı gerekir. Anahtar yalnızca bu bilgisayarda saklanır; bu özellikler çalışırken yorum metinleri Google’a gönderilir.')}
      >
        {settings.geminiKey && (
          <p className="text-sm text-slate-300">
            {settings.keyFromEnv ? t('.env.local dosyasındaki anahtar kullanılıyor: {0}', settings.geminiKey) : t('Kayıtlı anahtar: {0}', settings.geminiKey)}
          </p>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save({ geminiKey: key }, t('Anahtar kaydedildi'));
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <input type="password" autoComplete="off" aria-label={t('Gemini anahtarı')} placeholder={t('Gemini anahtarı')} value={key} onChange={(e) => setKey(e.target.value)} className={INPUT} />
          <button type="submit" disabled={busy || !key.trim()} className={PRIMARY}>{t('Kaydet')}</button>
          {settings.geminiKey && !settings.keyFromEnv && (
            <button type="button" disabled={busy} onClick={() => save({ geminiKey: '' }, t('Anahtar silindi'))} className={SECONDARY}>{t('Sil')}</button>
          )}
        </form>
        <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm text-emerald-400 hover:underline">
          {t('Ücretsiz anahtar al')} <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </Section>

      <Section
        title={t('Şifre')}
        description={settings.hasPassword ? t('VoCus açılırken şifre soruluyor.') : t('Şifre koyarsanız VoCus açılırken sorulur. Unutursanız geri almanın yolu yoktur, bir yere not edin.')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save({ currentPassword, newPassword }, t('Şifre kaydedildi'));
          }}
          className="space-y-3"
        >
          {settings.hasPassword && (
            <input type="password" autoComplete="current-password" aria-label={t('Şu anki şifre')} placeholder={t('Şu anki şifre')} value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className={INPUT} />
          )}
          <input type="password" autoComplete="new-password" aria-label={t('Yeni şifre (en az 8 karakter)')} placeholder={t('Yeni şifre (en az 8 karakter)')} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={INPUT} />
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={busy || !newPassword || (settings.hasPassword && !currentPassword)} className={PRIMARY}>
              {settings.hasPassword ? t('Şifreyi değiştir') : t('Şifre koy')}
            </button>
            {settings.hasPassword && (
              <>
                <button type="button" disabled={busy || !currentPassword} onClick={() => save({ currentPassword, newPassword: null }, t('Şifre kaldırıldı'))} className={SECONDARY}>{t('Şifreyi kaldır')}</button>
                <button type="button" onClick={signOut} className={SECONDARY}>{t('Çıkış yap')}</button>
              </>
            )}
          </div>
        </form>
      </Section>
    </div>
  );
}
