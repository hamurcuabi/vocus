'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Bookmark, Check, ChevronDown, Loader2, Plus, Printer, RefreshCw, Search, Trash2, Users, X } from 'lucide-react';
import { IdeaReport, labResultFor } from '@/components/features/idea-report';
import { ShufflingApps } from '@/components/features/shuffling-apps';
import { useToast } from '@/components/toast-provider';
import { PageHeader } from '@/components/shell/page-header';
import { formatRating } from '@/components/store-ratings';
import { AppStoreIcon, GooglePlayIcon } from '@/components/ui/store-icons';
import { pairStoreResults, type AppCandidate } from '@/lib/app-match';
import type { CompetitorFeature, CompetitorReport, CompetitorState, FeatureDecision, FeatureKind } from '@/lib/competitors';
import type { SavedSimulation } from '@/lib/lab-history';
import { errorMessage, formatDate } from '@/lib/utils';
import { percent, t } from '@/lib/i18n';

const MAX_APPS = 5;

/** Each tab answers one question about the competitors. A feature can appear in more than one. */
const VIEWS: { id: 'ours' | FeatureKind; title: string; hint: string; match: (f: CompetitorFeature) => boolean }[] = [
  { id: 'ours', get title() { return t('Sizinkiler de istiyor'); }, get hint() { return t('Rakiplerde öne çıkıyor ve sizin yorumlarınızda da geçiyor. En güçlü adaylar bunlar.'); }, match: (f) => !!f.ownDemand },
  { id: 'wanted', get title() { return t('Kullanıcılar istiyor'); }, get hint() { return t('Rakiplerin kullanıcıları yorumlarında bunları istiyor.'); }, match: (f) => f.kind === 'wanted' },
  { id: 'broken', get title() { return t('Onlarda sorunlu'); }, get hint() { return t('Rakiplerde var ama birden çok kullanıcı şikayet ediyor. Sizde iyi çalışıyorsa öne çıkarın.'); }, match: (f) => f.kind === 'broken' },
  { id: 'loved', get title() { return t('Seviliyor'); }, get hint() { return t('Rakiplerin kullanıcıları bunları özellikle övüyor.'); }, match: (f) => f.kind === 'loved' },
  { id: 'offered', get title() { return t('Onlar tanıtıyor'); }, get hint() { return t('Rakiplerin mağaza sayfasında var, sizin sayfanızda geçmiyor. Sizde varsa sayfanıza eklemeyi düşünün.'); }, match: (f) => f.kind === 'offered' },
];

function AppIcon({ src, className = 'w-11 h-11' }: { src?: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt="" referrerPolicy="no-referrer" className={`${className} rounded-xl shrink-0`} /> : <span className={`${className} rounded-xl bg-slate-800 shrink-0`} />;
}

const sameApp = (a: AppCandidate, b: AppCandidate) => !!((a.ios && a.ios.id === b.ios?.id) || (a.android && a.android.id === b.android?.id));

function AppPicker({
  projectId,
  selected,
  onChange,
}: {
  projectId: string;
  selected: AppCandidate[];
  onChange: (apps: AppCandidate[]) => void;
}) {
  const [suggestions, setSuggestions] = useState<AppCandidate[] | null>(null);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<{ term: string; apps: AppCandidate[] } | null>(null);
  const term = query.trim();

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/projects/${projectId}/competitors/suggestions`)
      .then((r) => r.json())
      .then((d) => !cancelled && setSuggestions(d.apps ?? []))
      .catch(() => !cancelled && setSuggestions([]));
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  useEffect(() => {
    if (term.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/store-search?q=${encodeURIComponent(term)}`, { signal: controller.signal })
        .then((r) => r.json())
        .then((d) => setFound({ term, apps: pairStoreResults(d.ios ?? [], d.android ?? []) }))
        .catch(() => !controller.signal.aborted && setFound({ term, apps: [] }));
    }, 450);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term]);

  const searching = term.length >= 2;
  const list = searching ? (found?.term === term ? found.apps : null) : suggestions;
  // Picked apps stay visible even when they are not in the current list.
  const shown = list && !searching ? [...selected.filter((s) => !list.some((a) => sameApp(a, s))), ...list] : list;
  const full = selected.length >= MAX_APPS;

  return (
    <div className="space-y-4">
      <label className="relative block">
        <span className="sr-only">{t('Başka bir uygulama ara')}</span>
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('Başka bir uygulama ara')}
          className="w-full h-11 pl-10 pr-10 rounded-xl bg-slate-950 border border-slate-700 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
        {query && (
          <button type="button" onClick={() => setQuery('')} aria-label={t('Aramayı temizle')} className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        )}
      </label>

      {!shown ? (
        <p className="flex items-center gap-2 text-sm text-slate-400 py-6 justify-center">
          <Loader2 className="w-4 h-4 animate-spin" /> {searching ? t('Aranıyor…') : t('Benzer uygulamalar bulunuyor…')}
        </p>
      ) : shown.length === 0 ? (
        <p className="text-sm text-slate-400 py-6 text-center">{searching ? t('“{0}” bulunamadı.', term) : t('Benzer uygulama bulunamadı. Yukarıdan arayabilirsiniz.')}</p>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
          {shown.map((app) => {
            const on = selected.some((s) => sameApp(s, app));
            return (
              <li key={app.key}>
                <button
                  type="button"
                  aria-pressed={on}
                  disabled={!on && full}
                  onClick={() => onChange(on ? selected.filter((s) => !sameApp(s, app)) : [...selected, app])}
                  className={`w-full flex items-center gap-3 p-2.5 rounded-xl border text-left transition-colors disabled:opacity-40 ${
                    on ? 'border-emerald-500 bg-emerald-500/10' : 'border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <AppIcon src={app.icon} />
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-medium text-slate-100 truncate">{app.name}</span>
                    <span className="block text-xs text-slate-500 truncate">{app.developer}</span>
                  </span>
                  {on && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {full && <p className="text-sm text-slate-400">{t('En fazla')} {t('{0} uygulama seçebilirsiniz.', MAX_APPS)}</p>}
    </div>
  );
}

type Icons = Map<string, string | undefined>;

function AskCustomers({ feature, projectId, label = t('Müşterilere sor') }: { feature: CompetitorFeature; projectId: string; label?: string }) {
  return (
    <Link
      href={`/projects/${projectId}/simulator?idea=${encodeURIComponent(feature.idea)}`}
      title={feature.idea}
      className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700"
    >
      <Users className="w-4 h-4" /> {label}
    </Link>
  );
}

function FeatureCard({ feature, icons, actions, children }: { feature: CompetitorFeature; icons: Icons; actions: React.ReactNode; children?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const apps = [...new Set(feature.evidence.map((e) => e.app))];
  const first = feature.evidence[0];
  const rest = feature.evidence.slice(1);
  const proof = (e: (typeof feature.evidence)[number], i: number) => (
    <figure key={i} className="text-sm">
      <blockquote className="text-slate-300 leading-relaxed">“{e.text}”</blockquote>
      <figcaption className="text-xs text-slate-500 mt-0.5">
        {e.app} · {e.rating ? `${'★'.repeat(e.rating)} · ${formatDate(e.date)}` : t('mağaza sayfası')}
      </figcaption>
    </figure>
  );
  return (
    <li className="p-5 flex flex-col lg:flex-row gap-4 lg:gap-8">
      <div className="lg:w-2/5 space-y-2">
        <h3 className="text-base font-semibold text-slate-50">{feature.name}</h3>
        <p className="text-sm text-slate-400 leading-relaxed">{feature.summary}</p>
        <div className="flex items-center gap-1.5 pt-1">
          {apps.map((a) => (
            <span key={a} title={a}>
              <AppIcon src={icons.get(a)} className="w-6 h-6" />
            </span>
          ))}
          <span className="text-xs text-slate-500 ml-1">{feature.kind === 'offered' ? apps.join(', ') : t('{0} yorum', feature.evidence.length)}</span>
        </div>
        {feature.ours && <p className="text-sm text-amber-300">{t('Sizde olabilir. Mağaza sayfanızda geçiyor: “')}{feature.ours}”</p>}
      </div>
      <div className="flex-1 min-w-0 space-y-3">
        {first && proof(first, 0)}
        {open && rest.map((e, i) => proof(e, i + 1))}
        {feature.ownDemand && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 space-y-2">
            <div className="text-xs font-medium text-emerald-300">{t('Sizin kullanıcılarınız da söylüyor (')}{t('{0} yorum)', feature.ownDemand.length)}</div>
            {feature.ownDemand.slice(0, 2).map((e, i) => proof(e, i))}
          </div>
        )}
        {children}
        <div className="flex flex-wrap items-center gap-2">
          {actions}
          {rest.length > 0 && (
            <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="inline-flex items-center gap-1 h-9 px-3 rounded-lg text-sm text-slate-300 hover:bg-slate-800">
              {open ? t('Daha az göster') : t('{0} {1} daha', rest.length, feature.kind === 'offered' ? 'kaynak' : 'yorum')}
              <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

function Results({ report, projectId, icons, onDecide }: { report: CompetitorReport; projectId: string; icons: Icons; onDecide: (feature: CompetitorFeature, status: FeatureDecision['status']) => void }) {
  // Decided features live in their own tabs.
  const features = report.features.filter((f) => !f.decisionId);
  const [picked, setPicked] = useState<string | null>(null);
  const view = VIEWS.find((v) => v.id === picked) ?? VIEWS.find((v) => features.some(v.match)) ?? VIEWS[0];
  const shown = features.filter(view.match);
  const total = report.apps.reduce((s, a) => s + a.reviewCount, 0);

  return (
    <div className="space-y-5">
      <ul className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {report.apps.map((a) => (
          <li key={a.key} className="flex items-center gap-3 p-4 rounded-xl border border-slate-800 bg-slate-900/60">
            <AppIcon src={a.icon} />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-100 truncate">{a.name}</div>
              <div className="flex flex-wrap items-center gap-x-3 text-sm text-slate-300 tabular-nums">
                {!!a.storeRating.ios && (
                  <span className="inline-flex items-center gap-1">
                    <AppStoreIcon className="w-3.5 h-3.5" aria-label="App Store" /> {formatRating(a.storeRating.ios)}
                  </span>
                )}
                {!!a.storeRating.android && (
                  <span className="inline-flex items-center gap-1">
                    <GooglePlayIcon className="w-3.5 h-3.5" aria-label="Google Play" /> {formatRating(a.storeRating.android)}
                  </span>
                )}
                <span className="text-slate-500">{t('{0} yorum okundu', a.reviewCount)}</span>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {report.incomplete && <p role="status" className="text-sm text-amber-300">{t('AI bazı bölümleri tamamlayamadı. Eksik bölüm varsa yeniden karşılaştırın.')}</p>}

      {features.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-700 py-12 px-6 text-center text-sm text-slate-400">
          {report.features.length > 0 ? t('Bütün önerilere karar verdiniz. Yenileri için başka uygulamaları inceleyin.') : t('{0} yorumda ve mağaza sayfalarında belirgin bir özellik bulunamadı. Başka uygulamalarla deneyin.', total)}
        </p>
      ) : (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden">
          <div role="tablist" aria-label={t('Özellik türü')} className="flex gap-6 px-5 border-b border-slate-800 overflow-x-auto overflow-y-hidden">
            {VIEWS.map((k) => (
              <button
                key={k.id}
                type="button"
                role="tab"
                aria-selected={view.id === k.id}
                onClick={() => setPicked(k.id)}
                className={`-mb-px py-3.5 text-sm whitespace-nowrap border-b-2 ${view.id === k.id ? 'border-emerald-400 text-slate-50 font-semibold' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
              >
                {k.title} <span className="text-xs text-slate-500 tabular-nums">{features.filter(k.match).length}</span>
              </button>
            ))}
          </div>
          <p className="px-5 pt-4 text-sm text-slate-400">{view.hint}</p>
          <ul className="divide-y divide-slate-800">
            {shown.length === 0 && <li className="px-5 py-10 text-center text-sm text-slate-400">{t('Bu incelemede böyle bir özellik çıkmadı.')}</li>}
            {shown.map((f) => (
                <FeatureCard
                  key={f.id}
                  feature={f}
                  icons={icons}
                  actions={
                    <>
                      <button type="button" onClick={() => onDecide(f, 'idea')} className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm font-medium bg-emerald-600 hover:bg-emerald-500 text-white">
                        <Bookmark className="w-4 h-4" /> {t('Fikir olarak kaydet')}
                      </button>
                      <button type="button" onClick={() => onDecide(f, 'have')} className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700">
                        <Check className="w-4 h-4" /> {t('Bizde var')}
                      </button>
                      <AskCustomers feature={f} projectId={projectId} />
                    </>
                  }
                />
              ))}
          </ul>
        </section>
      )}
      <p className="text-xs text-slate-500">
        {t('{0} tarihinde son 6 ayın en fazla 100’er yorumu ve mağaza sayfaları okunarak hazırlandı. Özellikleri AI çıkardı; her birinin altında dayandığı metin var.', formatDate(report.createdAt))}
      </p>
    </div>
  );
}

/** Saves by itself shortly after typing stops, and at once when the field is left. */
function NoteField({ saved, onSave }: { saved: string; onSave: (note: string) => Promise<void> }) {
  const [note, setNote] = useState(saved);
  const changed = note !== saved;
  const save = useRef(onSave);
  useEffect(() => {
    save.current = onSave;
  });
  useEffect(() => {
    if (!changed) return;
    const timer = setTimeout(() => save.current(note), 700);
    return () => clearTimeout(timer);
  }, [note, changed]);
  return (
    <label className="block">
      <span className="flex justify-between text-xs text-slate-500">
        {t('Notunuz (raporda görünür)')} {note.trim() && <span aria-live="polite">{changed ? t('Kaydediliyor…') : t('Kaydedildi')}</span>}
      </span>
      <textarea
        rows={2}
        value={note}
        maxLength={2000}
        onChange={(e) => setNote(e.target.value)}
        onBlur={() => changed && onSave(note)}
        placeholder={t('Neden önemli, kim üstlenir, ne zaman?')}
        className="mt-1 w-full rounded-lg bg-slate-950 border border-slate-700 p-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
      />
    </label>
  );
}

function Decisions({
  list,
  projectId,
  icons,
  simulations,
  onUpdate,
  onRemove,
}: {
  list: FeatureDecision[];
  projectId: string;
  icons: Icons;
  simulations: SavedSimulation[];
  onUpdate: (id: string, change: { status?: FeatureDecision['status']; note?: string }) => Promise<void>;
  onRemove: (id: string) => void;
}) {
  return (
    <ul className="rounded-2xl border border-slate-800 bg-slate-900/60 divide-y divide-slate-800">
      {list.map((d) => {
        const lab = labResultFor(d.feature.idea, simulations);
        const idea = d.status === 'idea';
        return (
          <FeatureCard
            key={d.id}
            feature={d.feature}
            icons={icons}
            actions={
              <>
                {idea && <AskCustomers feature={d.feature} projectId={projectId} label={lab ? t('Yeniden sor') : undefined} />}
                <button
                  type="button"
                  onClick={() => onUpdate(d.id, { status: idea ? 'have' : 'idea' })}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700"
                >
                  {idea ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />} {idea ? t('Bizde var') : t('Fikirlere taşı')}
                </button>
                <button type="button" onClick={() => onRemove(d.id)} className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm text-slate-400 hover:text-rose-300 hover:bg-slate-800">
                  <Trash2 className="w-4 h-4" /> {t('Listeden çıkar')}
                </button>
              </>
            }
          >
            {idea && lab && (
              <p className="text-sm text-slate-200">
                {t('Müşteri Lab:')} {t('{0} kişide', lab.report.personaResults.length)} <strong>{percent(lab.report.acceptanceRatePct)} {t('kabul')}</strong>
              </p>
            )}
            {idea && <NoteField saved={d.note} onSave={(note) => onUpdate(d.id, { note })} />}
          </FeatureCard>
        );
      })}
    </ul>
  );
}

type Tab = 'discover' | 'idea' | 'have';

export default function FeatureLabPage() {
  const projectId = useParams().id as string;
  const [state, setState] = useState<CompetitorState | null>(null);
  const [selected, setSelected] = useState<AppCandidate[]>([]);
  const [picking, setPicking] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('discover');
  const [simulations, setSimulations] = useState<SavedSimulation[]>([]);
  const [projectName, setProjectName] = useState('');
  const { showSuccess, showError } = useToast();

  // For the report: the app's name and what Müşteri Lab said about each idea.
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch(`/api/projects/${projectId}/settings`).then((r) => r.json()),
      fetch(`/api/projects/${projectId}/lab-history`).then((r) => r.json()),
    ])
      .then(([settings, history]) => {
        if (cancelled) return;
        setProjectName(settings.project?.name ?? '');
        setSimulations(history.simulations ?? []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/projects/${projectId}/competitors`)
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        if (d.error) throw new Error(d.error);
        setState({ selected: d.selected ?? [], report: d.report ?? null, decisions: d.decisions ?? [] });
        setSelected(d.selected ?? []);
      })
      .catch((err) => !cancelled && setError(errorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const compare = async () => {
    setRunning(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/competitors`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apps: selected }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('Karşılaştırma tamamlanamadı. Yeniden deneyin.'));
      setState(data);
      setSelected(data.selected);
      setPicking(false);
      const added = data.report?.added;
      if (added !== undefined) showSuccess(added > 0 ? t('{0} yeni öneri eklendi', added) : t('Yeni bir öneri çıkmadı'), t('Önceki öneriler duruyor.'));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setRunning(false);
    }
  };

  const decide = async (method: 'POST' | 'PATCH' | 'DELETE', body: object, done?: string) => {
    try {
      const res = await fetch(`/api/projects/${projectId}/competitors/decisions`, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setState(data);
      if (done) showSuccess(done);
    } catch (err) {
      showError(t('Kaydedilemedi'), errorMessage(err));
    }
  };

  const ideas = state?.decisions.filter((d) => d.status === 'idea') ?? [];
  const have = state?.decisions.filter((d) => d.status === 'have') ?? [];
  const icons: Icons = useMemo(() => new Map([...(state?.selected ?? []), ...(state?.report?.apps ?? [])].map((a) => [a.name, a.icon])), [state]);
  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: 'discover', label: t('Keşfet') },
    { id: 'idea', label: t('Kaydedilen fikirler'), count: ideas.length },
    { id: 'have', label: t('Bizde olanlar'), count: have.length },
  ];
  const showPicker = picking || (state !== null && !state.report);

  return (
    <>
    {ideas.length > 0 && <IdeaReport projectName={projectName || projectId} ideas={ideas} simulations={simulations} />}
    <div className="space-y-6 print:hidden">
      <PageHeader
        title={t('Özellik Lab')}
        description={t('Size benzeyen uygulamaları seçin. Mağaza sayfalarından ve yorumlarından sizin için özellik fikirleri çıkaralım.')}
        actions={
          tab === 'idea' && ideas.length > 0 ? (
            <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 h-10 px-4 rounded-lg text-sm font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700">
              <Printer className="w-4 h-4" /> {t('Rapor (PDF)')}
            </button>
          ) : tab === 'discover' && state?.report && !showPicker && !running ? (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setPicking(true)} className="inline-flex items-center gap-2 h-10 px-4 rounded-lg text-sm font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700">
                <Plus className="w-4 h-4" /> {t('Uygulamaları değiştir')}
              </button>
              <button type="button" onClick={compare} className="inline-flex items-center gap-2 h-10 px-4 rounded-lg text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white">
                <RefreshCw className="w-4 h-4" /> {t('Yeniden keşfet')}
              </button>
            </div>
          ) : undefined
        }
      />

      {error && <p role="alert" className="text-sm text-rose-300 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3">{error}</p>}
      {!state && !error && (
        <p className="flex items-center justify-center gap-2 py-16 text-sm text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin" /> {t('Yükleniyor…')}
        </p>
      )}

      {state && (
        <div role="tablist" aria-label={t('Özellik Lab')} className="flex gap-6 border-b border-slate-800 overflow-x-auto overflow-y-hidden">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`-mb-px py-2.5 text-sm whitespace-nowrap border-b-2 ${tab === t.id ? 'border-emerald-400 text-slate-50 font-semibold' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
            >
              {t.label} {t.count ? <span className="text-xs text-slate-500 tabular-nums">{t.count}</span> : null}
            </button>
          ))}
        </div>
      )}

      {state && tab !== 'discover' ? (
        (tab === 'idea' ? ideas : have).length > 0 ? (
          <Decisions
            list={tab === 'idea' ? ideas : have}
            projectId={projectId}
            icons={icons}
            simulations={simulations}
            onUpdate={(decisionId, change) => decide('PATCH', { decisionId, ...change }, change.note !== undefined ? undefined : change.status === 'have' ? t('Bizde olanlara taşındı') : t('Fikirlere taşındı'))}
            onRemove={(decisionId) => decide('DELETE', { decisionId }, t('Listeden çıkarıldı'))}
          />
        ) : (
          <p className="rounded-2xl border border-dashed border-slate-700 py-12 px-6 text-center text-sm text-slate-400">
            {tab === 'idea' ? t('Keşfet sekmesinde beğendiğiniz özellikleri kaydedin. Burada notlarınızı ekleyip rapor olarak sunabilirsiniz.') : t('Keşfet sekmesinde “Bizde var” dediğiniz özellikler burada birikir ve yeniden önerilmez.')}
          </p>
        )
      ) : running ? (
        <div role="status" className="rounded-2xl border border-slate-800 bg-slate-900/60 py-14 px-6 text-center space-y-5">
          <ShufflingApps apps={selected} />
          <div>
            <h2 className="text-base font-semibold text-slate-50">{t('Yorumlar ve mağaza sayfaları okunuyor')}</h2>
            <p className="text-sm text-slate-400 mt-1">{t('Genelde yarım dakika, AI yoğunsa bir iki dakika sürer.')}</p>
          </div>
        </div>
      ) : showPicker ? (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6 space-y-5">
          <AppPicker projectId={projectId} selected={selected} onChange={setSelected} />
          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-800">
            {state?.report && (
              <button
                type="button"
                onClick={() => {
                  setPicking(false);
                  setSelected(state.selected);
                }}
                className="h-11 px-4 rounded-xl text-sm text-slate-300 hover:bg-slate-800"
              >
                {t('Vazgeç')}
              </button>
            )}
            <button type="button" onClick={compare} disabled={selected.length === 0} className="h-11 px-5 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50">
              {selected.length === 0 ? t('Uygulama seçin') : t('{0} uygulamayı incele', selected.length)}
            </button>
          </div>
        </section>
      ) : (
        state?.report && (
          <Results
            report={state.report}
            projectId={projectId}
            icons={icons}
            onDecide={(f, status) => decide('POST', { featureId: f.id, status }, status === 'idea' ? t('“{0}” fikirlere kaydedildi', f.name) : t('“{0}” bizde var diye işaretlendi', f.name))}
          />
        )
      )}
    </div>
    </>
  );
}
