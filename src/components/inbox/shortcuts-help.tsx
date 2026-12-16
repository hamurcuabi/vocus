'use client';

import React from 'react';
import { Keyboard } from 'lucide-react';
import { Popover } from './filter-menu';
import { t } from '@/lib/i18n';

const SHORTCUTS: { key: string; label: string }[] = [
  { key: 'j', get label() { return t('Sonraki yorum'); } },
  { key: 'k', get label() { return t('Önceki yorum'); } },
  { key: 'e', get label() { return t('Çözüldü olarak işaretle'); } },
  { key: 'i', get label() { return t('İncelendi olarak işaretle'); } },
  { key: 'x', get label() { return t('Yok say'); } },
  { key: 'o', get label() { return t('Yeniden aç'); } },
  { key: '/', get label() { return t('Yorumlarda ara'); } },
];

/** Button that explains the inbox keyboard shortcuts on demand. */
export function ShortcutsHelp() {
  return (
    <Popover
      side="top"
      width="w-72"
      trigger={({ open, toggle }) => (
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          className="inline-flex items-center gap-1.5 h-7 px-2 rounded-md text-xs text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
        >
          <Keyboard className="w-3.5 h-3.5" /> {t('Klavye kısayolları')}
        </button>
      )}
    >
      {() => (
        <div className="p-1.5">
          <ul className="space-y-1.5">
            {SHORTCUTS.map((s) => (
              <li key={s.label} className="flex items-center justify-between gap-3 text-sm text-slate-200">
                {s.label}
                <kbd className="min-w-6 h-6 px-1.5 inline-flex items-center justify-center rounded border border-slate-700 bg-slate-800 font-mono text-xs text-slate-200">
                  {s.key}
                </kbd>
              </li>
            ))}
          </ul>
          <p className="mt-2.5 pt-2 border-t border-slate-800 text-xs text-slate-500">
            {t('Durum kısayolları seçili yoruma hemen uygulanır.')}
          </p>
        </div>
      )}
    </Popover>
  );
}
