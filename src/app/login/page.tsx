'use client';

import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { LogoAlt } from '@/components/logo-alt';
import { t } from '@/lib/i18n';

export default function LoginPage() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/app/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        window.location.assign('/');
        return;
      }
      setError((await res.json()).error);
    } catch {
      setError(t('VoCus’a ulaşılamadı. Yeniden deneyin.'));
    }
    setBusy(false);
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900/60 p-8 space-y-6">
        <LogoAlt className="h-10 w-auto mx-auto" />
        <div className="space-y-2">
          <label htmlFor="password" className="block text-sm font-medium text-slate-300">{t('Şifre')}</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full h-11 px-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
        </div>
        <button
          type="submit"
          disabled={busy || !password}
          className="w-full h-11 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50 inline-flex items-center justify-center gap-2"
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          {t('Giriş yap')}
        </button>
      </form>
    </div>
  );
}
