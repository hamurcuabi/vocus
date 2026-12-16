'use client';

import React, { useEffect, useState } from 'react';
import { FlaskConical, Loader2, MessageSquare, Search, Trash2 } from 'lucide-react';
import type { LabHistory, SavedChat, SavedSimulation } from '@/lib/lab-history';
import { PersonaFigure } from './persona-figure';
import { locale, t } from '@/lib/i18n';

type Entry = { kind: 'simulation'; item: SavedSimulation } | { kind: 'chat'; item: SavedChat };

async function fetchHistory(projectId: string): Promise<LabHistory> {
  const res = await fetch(`/api/projects/${projectId}/lab-history`);
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.error || t('Geçmiş yüklenemedi.'));
  return { simulations: data.simulations, chats: data.chats };
}

const searchText = (e: Entry) =>
  (e.kind === 'simulation'
    ? [e.item.ideaText, e.item.report.proposalTitle, e.item.report.proposalDetails]
    : [e.item.persona.name, e.item.topic?.title ?? '', ...e.item.messages.map((m) => m.text)]
  )
    .join(' ')
    .toLocaleLowerCase('tr');

const formatWhen = (iso: string) =>
  new Date(iso).toLocaleString(locale(), { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Past simulations and persona chats, newest first. */
export function LabHistoryList({
  projectId,
  onOpenSimulation,
  onOpenChat,
}: {
  projectId: string;
  onOpenSimulation: (saved: SavedSimulation) => void;
  onOpenChat: (saved: SavedChat) => void;
}) {
  const [history, setHistory] = useState<LabHistory | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState<'all' | Entry['kind']>('all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetchHistory(projectId).then(
      (h) => !cancelled && setHistory(h),
      (err: Error) => !cancelled && setError(err.message),
    );
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const remove = async (id: string) => {
    if (!confirm(t('Bu kayıt kalıcı olarak silinsin mi?'))) return;
    const res = await fetch(`/api/projects/${projectId}/lab-history`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entryId: id }),
    });
    if (!res.ok) return setError(t('Kayıt silinemedi.'));
    setHistory((h) => h && { simulations: h.simulations.filter((s) => s.id !== id), chats: h.chats.filter((c) => c.id !== id) });
  };

  if (error) return <p role="alert" className="text-sm text-rose-300">{error}</p>;
  if (!history) {
    return (
      <p className="flex items-center gap-2 text-sm text-slate-400 py-10 justify-center">
        <Loader2 className="w-4 h-4 animate-spin" /> {t('Geçmiş yükleniyor…')}
      </p>
    );
  }

  const all: Entry[] = [
    ...history.simulations.map((item) => ({ kind: 'simulation' as const, item })),
    ...history.chats.map((item) => ({ kind: 'chat' as const, item })),
  ].sort((a, b) => b.item.savedAt.localeCompare(a.item.savedAt));

  if (all.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-700 py-14 px-6 text-center">
        <h2 className="text-base font-semibold text-white">{t('Henüz kayıt yok')}</h2>
        <p className="text-sm text-slate-400 mt-1">{t('Çalıştırdığınız simülasyonlar ve personalarla sohbetleriniz burada birikir.')}</p>
      </div>
    );
  }

  const q = query.trim().toLocaleLowerCase('tr');
  const shown = all.filter((e) => (kind === 'all' || e.kind === kind) && (!q || searchText(e).includes(q)));

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <label className="relative flex-1">
          <span className="sr-only">{t('Geçmişte ara')}</span>
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('Geçmişte ara')}
            className="w-full h-10 pl-9 pr-3 rounded-lg bg-slate-900 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </label>
        <div className="flex gap-1.5">
          {(
            [
              ['all', t('Tümü'), all.length],
              ['simulation', t('Simülasyonlar'), history.simulations.length],
              ['chat', t('Sohbetler'), history.chats.length],
            ] as const
          ).map(([id, label, count]) => (
            <button
              key={id}
              type="button"
              aria-pressed={kind === id}
              onClick={() => setKind(id)}
              className={`h-10 px-3 rounded-lg text-sm border whitespace-nowrap ${
                kind === id ? 'bg-slate-800 border-slate-600 text-slate-50 font-medium' : 'border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {label} <span className="text-xs text-slate-500 tabular-nums">{count}</span>
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 && <p className="text-sm text-slate-400 py-8 text-center">{t('Aramanıza uyan kayıt yok.')}</p>}
      <ul className="rounded-2xl border border-slate-800 bg-slate-900 divide-y divide-slate-800 overflow-hidden">
        {shown.map((e) => (
          <li key={e.item.id} className="flex items-center hover:bg-slate-800/50">
            <button
              type="button"
              onClick={() => (e.kind === 'simulation' ? onOpenSimulation(e.item) : onOpenChat(e.item))}
              className="flex-1 min-w-0 flex items-center gap-4 p-4 text-left"
            >
              {e.kind === 'simulation' ? (
                <span className="w-12 h-12 rounded-xl shrink-0 flex items-center justify-center bg-emerald-500/15 text-emerald-300">
                  <FlaskConical className="w-5 h-5" />
                </span>
              ) : (
                <PersonaFigure persona={e.item.persona} crop="face" className="w-12 h-12 rounded-xl shrink-0" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-slate-100">
                  {e.kind === 'simulation' ? e.item.report.proposalTitle : [t('{0} ile sohbet', e.item.persona.name), e.item.topic?.title].filter(Boolean).join(': ')}
                </span>
                <span className="block text-sm text-slate-400 truncate">
                  {e.kind === 'simulation' ? (
                    t('%{0} kabul · {1} kişi', e.item.report.acceptanceRatePct, e.item.report.personaResults.length)
                  ) : (
                    <>
                      <MessageSquare className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />
                      {e.item.messages.find((m) => m.role === 'user')?.text}
                    </>
                  )}
                </span>
                <span className="block text-xs text-slate-500 mt-0.5">{formatWhen(e.item.savedAt)}</span>
              </span>
            </button>
            <button type="button" onClick={() => remove(e.item.id)} aria-label={t('Kaydı sil')} className="p-3 mr-2 rounded-lg text-slate-500 hover:text-rose-300 hover:bg-slate-800">
              <Trash2 className="w-4 h-4" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
