'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ModalLayer } from '@/components/ui/modal-layer';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ChevronRight, Loader2, Search, Smartphone, X } from 'lucide-react';
import { AppStoreIcon, GooglePlayIcon } from '@/components/ui/store-icons';
import { pairStoreResults, type AppCandidate } from '@/lib/app-match';
import type { StoreAppMatch } from '@/lib/store-search';
import type { ProjectSettings } from '@/lib/types';
import { errorMessage } from '@/lib/utils';
import { getLang, t } from '@/lib/i18n';
import { countryName, defaultStoreCountry, STORE_COUNTRIES } from '@/lib/store-countries';

const MIN_QUERY = 2;
const SEARCH_DELAY_MS = 450;

type Results = { ios: StoreAppMatch[]; android: StoreAppMatch[] };

function slugify(name: string) {
  const map: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' };
  return name
    .toLocaleLowerCase('tr-TR')
    .replace(/[çğıöşü]/g, (c) => map[c])
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

function AppIcon({ src, size = 'w-12 h-12' }: { src?: string; size?: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span className={`${size} rounded-xl bg-slate-800 text-slate-500 shrink-0 flex items-center justify-center`}>
        <Smartphone className="w-1/2 h-1/2" aria-hidden="true" />
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} className={`${size} rounded-xl shrink-0`} />;
}

/** One store on the confirm step: the chosen listing, with the other results one click away. */
function StoreRow({
  label,
  icon,
  value,
  options,
  onChange,
}: {
  label: string;
  icon: React.ReactNode;
  value: StoreAppMatch | null;
  options: StoreAppMatch[];
  onChange: (app: StoreAppMatch | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const pick = (app: StoreAppMatch | null) => {
    onChange(app);
    setOpen(false);
  };
  const others = options.filter((o) => o.id !== value?.id);
  return (
    <div className="p-4">
      <div className="flex items-center gap-3">
        <span className="text-slate-400">{icon}</span>
        <span className="flex-1 min-w-0">
          <span className="block text-sm text-slate-100">{value ? value.name : t('{0} eklenmeyecek', label)}</span>
          <span className="block text-xs text-slate-500">
            {value ? [label, value.developer, value.rating ? `${value.rating.toFixed(1)}★` : ''].filter(Boolean).join(' · ') : others.length ? t('İsterseniz listeden seçin.') : t('Bu mağazada bulunamadı.')}
          </span>
        </span>
        {(others.length > 0 || value) && (
          <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="h-9 px-3 rounded-lg text-sm text-slate-300 hover:text-slate-50 hover:bg-slate-800">
            {value ? t('Değiştir') : t('Seç')}
          </button>
        )}
      </div>
      {open && (
        <ul className="mt-3 space-y-1">
          {others.map((app) => (
            <li key={app.id}>
              <button type="button" onClick={() => pick(app)} className="w-full flex items-center gap-3 p-2 rounded-lg text-left hover:bg-slate-800">
                <AppIcon src={app.icon} size="w-8 h-8" />
                <span className="min-w-0">
                  <span className="block text-sm text-slate-200">{app.name}</span>
                  <span className="block text-xs text-slate-500">{app.developer}</span>
                </span>
              </button>
            </li>
          ))}
          {value && (
            <li>
              <button type="button" onClick={() => pick(null)} className="w-full p-2 rounded-lg text-left text-sm text-slate-400 hover:text-slate-200 hover:bg-slate-800">
                {t('{0} yorumlarını ekleme', label)}
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

/**
 * Add-app flow. Step 1: type a name or paste a store link and pick the app from one list.
 * Step 2: confirm. The app is added at once; the server fetches its first reviews in the background.
 */
export function CreateAppWizard({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ query: string; data: Results } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [existing, setExisting] = useState<ProjectSettings[]>([]);
  const [chosen, setChosen] = useState<AppCandidate | null>(null);
  const [creating, setCreating] = useState(false);
  const [country, setCountry] = useState(defaultStoreCountry);
  const countries = useMemo(() => Object.keys(STORE_COUNTRIES).map((code) => ({ code, name: countryName(code) })).sort((a, b) => a.name.localeCompare(b.name, getLang())), []);

  const term = query.trim();
  const searching = term.length >= MIN_QUERY && results?.query !== term && !error;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    fetch('/api/projects')
      .then((res) => res.json())
      .then((data) => setExisting(data.projects || []))
      .catch(() => {});
  }, []);

  // Search while typing; a newer keystroke cancels the older request.
  useEffect(() => {
    if (term.length < MIN_QUERY) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/store-search?q=${encodeURIComponent(term)}&country=${country}`, { signal: controller.signal });
        if (!res.ok) throw new Error(t('Mağazalarda arama yapılamadı. Biraz sonra yeniden deneyin.'));
        const data = await res.json();
        setResults({ query: term, data: { ios: data.ios || [], android: data.android || [] } });
      } catch (err) {
        if (!controller.signal.aborted) setError(errorMessage(err));
      }
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, country]);

  const candidates = useMemo(() => (results ? pairStoreResults(results.data.ios, results.data.android) : []), [results]);
  const projectFor = (c: AppCandidate) =>
    existing.find((p) => (c.ios && p.iosAppId === c.ios.id) || (c.android && p.androidPackageName === c.android.id));

  const create = async () => {
    if (!chosen || (!chosen.ios && !chosen.android)) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: slugify(chosen.name) || slugify(chosen.android?.id || `app-${chosen.ios?.id}`),
          name: chosen.name,
          description: chosen.developer,
          icon: chosen.ios?.icon || chosen.android?.icon,
          iosAppId: chosen.ios?.id || '',
          androidPackageName: chosen.android?.id || '',
          country,
          language: STORE_COUNTRIES[country],
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || t('Uygulama eklenemedi.'));
      router.push(`/projects/${data.project.id}`);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setCreating(false);
    }
  };

  return (
    <ModalLayer>
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="wizard-title">
      <button type="button" tabIndex={-1} aria-label={t('Kapat')} className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg max-h-full flex flex-col rounded-2xl border border-slate-800 bg-slate-950 shadow-2xl animate-fade-in-up">
        <div className="flex items-center gap-2 px-5 pt-5 pb-4">
          {chosen && (
            <button type="button" onClick={() => setChosen(null)} aria-label={t('Aramaya dön')} className="p-2 -ml-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800">
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <h2 id="wizard-title" className="flex-1 text-lg font-semibold text-slate-100">
            {chosen ? t('Bu uygulama mı?') : t('Uygulamanızı bulun')}
          </h2>
          <button type="button" onClick={onClose} aria-label={t('Kapat')} className="p-2 -mr-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        {!chosen ? (
          <>
            <div className="px-5 pb-4">
              <label className="relative block">
                <span className="sr-only">{t('Uygulama adı veya mağaza linki')}</span>
                <Search className="w-5 h-5 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  autoFocus
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setError(null);
                  }}
                  placeholder={t('Uygulama adı veya link')}
                  className="w-full h-14 pl-12 pr-12 rounded-xl bg-slate-900 border border-slate-700 text-base text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                {searching && <Loader2 className="w-5 h-5 animate-spin text-slate-400 absolute right-4 top-1/2 -translate-y-1/2" />}
              </label>
              <div className="mt-3 flex items-center justify-between gap-4 text-sm text-slate-400">
                <p>{t('Adını yazın ya da mağaza linkini yapıştırın.')}</p>
                <label className="flex items-center gap-2 shrink-0">
                  {t('Ülke')}
                  <select
                    value={country}
                    onChange={(e) => {
                      setCountry(e.target.value);
                      setResults(null);
                      setError(null);
                    }}
                    className="h-9 max-w-40 rounded-lg bg-slate-900 border border-slate-700 px-2 text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {countries.map(({ code, name }) => (
                      <option key={code} value={code}>{name}</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {/* Opens under the search box once there is something to show */}
            <div className={`min-h-0 overflow-hidden transition-[height] duration-300 ease-out ${term.length >= MIN_QUERY ? 'h-[22rem]' : 'h-0'}`}>
              <div className="h-full overflow-y-auto border-t border-slate-800 p-2" aria-live="polite" aria-busy={searching}>
                {error && <p role="alert" className="p-4 text-sm text-rose-300">{error}</p>}
                {!error && !results && (
                  <ul aria-hidden="true">
                    {[0, 1, 2].map((i) => (
                      <li key={i} className="flex items-center gap-3 p-3 animate-pulse">
                        <span className="w-12 h-12 rounded-xl bg-slate-800" />
                        <span className="flex-1 space-y-2">
                          <span className="block h-3.5 w-1/3 rounded bg-slate-800" />
                          <span className="block h-3 w-1/2 rounded bg-slate-800/70" />
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {!error && results?.query === term && candidates.length === 0 && (
                  <p className="p-4 text-sm text-slate-400">“{term}{t('” bulunamadı. Adı kontrol edin ya da mağaza linkini yapıştırın.')}</p>
                )}
                {!error && results && candidates.length > 0 && (
                  <ul className={searching ? 'opacity-50' : ''}>
                    {candidates.map((c) => {
                      const added = projectFor(c);
                      return (
                        <li key={c.key}>
                          <button
                            type="button"
                            onClick={() => (added ? router.push(`/projects/${added.id}/summary`) : setChosen(c))}
                            className="w-full flex items-center gap-3 p-3 rounded-xl text-left hover:bg-slate-800/60 focus-visible:bg-slate-800/60"
                          >
                            <AppIcon src={c.icon} />
                            <span className="flex-1 min-w-0">
                              <span className="block text-base font-medium text-slate-100 truncate">{c.name}</span>
                              <span className="block text-sm text-slate-500 truncate">{c.developer}</span>
                            </span>
                            {added ? (
                              <span className="text-sm text-emerald-300 shrink-0">{t('Ekli, aç')}</span>
                            ) : (
                              <span className="flex items-center gap-1.5 text-slate-400 shrink-0">
                                {c.ios && <AppStoreIcon className="w-4 h-4" aria-label="App Store" />}
                                {c.android && <GooglePlayIcon className="w-4 h-4" aria-label="Google Play" />}
                              </span>
                            )}
                            <ChevronRight className="w-4 h-4 text-slate-600 shrink-0" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="min-h-0 overflow-y-auto px-5 pb-5 space-y-5">
              <div className="flex items-center gap-4">
                <AppIcon src={chosen.icon} size="w-16 h-16" />
                <div className="min-w-0">
                  <div className="text-xl font-semibold text-slate-50">{chosen.name}</div>
                  <div className="text-sm text-slate-400">{chosen.developer}</div>
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 divide-y divide-slate-800">
                <StoreRow
                  label="App Store"
                  icon={<AppStoreIcon className="w-5 h-5" />}
                  value={chosen.ios}
                  options={results?.data.ios ?? []}
                  onChange={(ios) => setChosen({ ...chosen, ios })}
                />
                <StoreRow
                  label="Google Play"
                  icon={<GooglePlayIcon className="w-5 h-5" />}
                  value={chosen.android}
                  options={results?.data.android ?? []}
                  onChange={(android) => setChosen({ ...chosen, android })}
                />
              </div>
              <p className="text-sm text-slate-400">{t('Yorumlar ekledikten sonra arka planda gelir. Eklenen uygulama sonradan değiştirilemez.')}</p>
              {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
            </div>
            <div className="p-5 border-t border-slate-800">
              <button
                type="button"
                onClick={create}
                disabled={creating || (!chosen.ios && !chosen.android)}
                className="w-full h-12 rounded-xl text-base font-semibold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50 inline-flex items-center justify-center gap-2"
              >
                {creating && <Loader2 className="w-5 h-5 animate-spin" />}
                {creating ? t('Ekleniyor…') : t('Ekle')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
    </ModalLayer>
  );
}
