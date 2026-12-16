'use client';

import React, { useEffect, useState } from 'react';
import type { Lang } from '@/lib/i18n';

export const LANG_STORAGE_KEY = 'vocus-lang';

/** Saves the interface language and reloads, so every text is drawn again. */
export async function changeLanguage(lang: Lang) {
  const res = await fetch('/api/app/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lang }),
  });
  if (!res.ok) throw new Error(String(res.status));
  localStorage.setItem(LANG_STORAGE_KEY, lang);
  window.location.reload();
}

/**
 * Holds the page back until the interface language is known. The pages load their data in the
 * browser anyway, so nothing useful is lost by not rendering them on the server.
 */
export function AppGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const current = document.documentElement.lang as Lang;
    fetch('/api/app/settings')
      .then(async (res) => {
        if (!res.ok) return; // login screen: the stored or browser language is all we have
        const { lang } = await res.json();
        if (!lang) {
          await fetch('/api/app/settings', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ lang: current }),
          });
        } else if (lang !== current) {
          document.documentElement.lang = lang;
          localStorage.setItem(LANG_STORAGE_KEY, lang);
        }
      })
      .catch(() => {})
      .finally(() => !cancelled && setReady(true));
    return () => {
      cancelled = true;
    };
  }, []);

  if (!ready) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  return children;
}
