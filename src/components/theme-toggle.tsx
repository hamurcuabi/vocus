'use client';

import React, { useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';
import { t } from '@/lib/i18n';
import { setThemeChoice } from '@/lib/theme';

type Theme = 'dark' | 'light';

// The theme lives on <html class>; subscribe to it so every toggle (and the init script) is reflected.
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
}
const getSnapshot = (): Theme => (document.documentElement.classList.contains('light') ? 'light' : 'dark');
// Unknown on the server: render a placeholder icon until the browser value is read.
const getServerSnapshot = (): Theme | null => null;

export function ThemeToggle() {
  const theme = useSyncExternalStore<Theme | null>(subscribe, getSnapshot, getServerSnapshot);

  const toggle = () => setThemeChoice(theme === 'light' ? 'dark' : 'light');

  const isLight = theme === 'light';
  const label = isLight ? t('Koyu temaya geç') : t('Açık temaya geç');

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-800/80 bg-slate-900/90 text-slate-400 hover:text-amber-300 hover:border-slate-700 transition-colors"
    >
      {theme === null ? (
        <span className="w-4 h-4" />
      ) : isLight ? (
        <Moon className="w-4 h-4" />
      ) : (
        <Sun className="w-4 h-4" />
      )}
    </button>
  );
}
