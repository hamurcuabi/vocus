'use client';

import React, { useEffect, useState } from 'react';
import { ModalLayer } from '@/components/ui/modal-layer';
import { X } from 'lucide-react';
import type { StoreListing } from '@/lib/store-listing';
import { t } from '@/lib/i18n';

type Store = 'ios' | 'android';
const STORE_LABEL: Record<Store, string> = { ios: 'App Store', android: 'Google Play' };

/** Screenshots from the app's store pages; hidden when neither store returns any. */
export function StoreScreenshots({ listing, loading }: { listing: StoreListing | null; loading: boolean }) {
  const [store, setStore] = useState<Store | null>(null);
  const [broken, setBroken] = useState<string[]>([]);
  const [zoomed, setZoomed] = useState<string | null>(null);

  useEffect(() => {
    if (!zoomed) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setZoomed(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomed]);

  const stores = (['ios', 'android'] as const).filter((s) => listing?.[s]?.screenshots.length);
  const active = store && stores.includes(store) ? store : stores[0];

  if (!loading && !active) return null;
  return (
    <div className="mt-5 pt-5 border-t border-slate-800">
      <div className="flex items-center justify-between gap-3 mb-3 min-h-9">
        <h3 className="text-sm font-medium text-slate-200">{t('Mağaza görselleri')}</h3>
        {stores.length > 1 && (
          <div role="radiogroup" aria-label={t('Mağaza')} className="flex gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800">
            {stores.map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={active === s}
                onClick={() => setStore(s)}
                className={`px-3 py-1 rounded-md text-xs ${active === s ? 'bg-slate-800 text-slate-50 font-medium' : 'text-slate-400 hover:text-slate-200'}`}
              >
                {STORE_LABEL[s]}
              </button>
            ))}
          </div>
        )}
      </div>
      <ul key={active} className="flex gap-3 overflow-x-auto pb-2 snap-x">
        {active
          ? listing![active]!.screenshots.filter((src) => !broken.includes(src)).map((src, i) => (
              <li key={src} className="shrink-0 snap-start">
                <button type="button" onClick={() => setZoomed(src)} aria-label={t('{0}. görseli büyüt', i + 1)} className="block rounded-xl overflow-hidden border border-slate-800 hover:border-emerald-500/60">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken((b) => [...b, src])} className="h-64 w-auto min-w-24 bg-slate-950" />
                </button>
              </li>
            ))
          : [0, 1, 2, 3].map((i) => <li key={i} className="shrink-0 h-64 w-32 rounded-xl bg-slate-800/60 animate-pulse" />)}
      </ul>

      {zoomed && (
        <ModalLayer>
        <div role="dialog" aria-modal="true" aria-label={t('Mağaza görseli')} className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-6" onClick={() => setZoomed(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoomed} alt="" referrerPolicy="no-referrer" className="max-h-full max-w-full rounded-2xl" />
          <button type="button" autoFocus aria-label={t('Kapat')} className="absolute top-4 right-4 p-2 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>
        </ModalLayer>
      )}
    </div>
  );
}
