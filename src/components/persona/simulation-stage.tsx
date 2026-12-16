'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { CustomerPersona } from '@/lib/customer-personas';
import { getPersonaProfile } from '@/lib/persona-profile';
import { PersonaFigure, type PersonaMood } from './persona-figure';
import { t } from '@/lib/i18n';

const TURN_MS = 2800;

/** What the persona is weighing up, taken from their own profile. Not a result. */
function thoughtsOf(persona: CustomerPersona): { text: string; mood: PersonaMood }[] {
  const p = getPersonaProfile(persona);
  const s = persona.sensitivities;
  const list: { text: string; mood: PersonaMood }[] = [{ text: t('Bir okuyayım bakalım, bu benim için ne değiştiriyor?'), mood: 'thinking' }];
  if (s.feesAndPricing === 'HIGH') list.push({ text: t('Bunun bana bir maliyeti olacak mı?'), mood: 'thinking' });
  if (s.uiFriction === 'HIGH') list.push({ text: t('Umarım kullanması kolaydır, uğraşmak istemiyorum.'), mood: 'neutral' });
  if (s.supportAccessibility === 'HIGH') list.push({ text: t('Sorun çıkarsa kime ulaşacağım?'), mood: 'thinking' });
  if (s.speedAndUptime === 'HIGH') list.push({ text: t('Hızlı çalışacaksa konuşuruz.'), mood: 'neutral' });
  if (p.goal) list.push({ text: t('Aklımdaki şey belli: {0}{1}. Buna yarar mı?', p.goal.charAt(0).toLocaleLowerCase('tr'), p.goal.slice(1)), mood: 'happy' });
  if (p.motto) list.push({ text: p.motto, mood: 'neutral' });
  return list;
}

/** Shown while the simulation request is running: the selected personas take turns on stage. */
export function SimulationStage({
  personas,
  title,
  onOpenProfile,
}: {
  personas: CustomerPersona[];
  /** The interpreted idea; undefined while the AI is still reading the text. */
  title?: string;
  onOpenProfile: (persona: CustomerPersona) => void;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, []);

  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const id = setInterval(() => setElapsed(Date.now() - start), 200);
    return () => clearInterval(id);
  }, []);

  const turn = Math.floor(elapsed / TURN_MS);
  const active = personas[turn % personas.length];
  const thought = useMemo(() => {
    if (!active) return null;
    const list = thoughtsOf(active);
    // A different line every time the same persona comes back on stage.
    return list[(turn + Math.floor(turn / personas.length)) % list.length];
  }, [active, turn, personas.length]);

  if (!active || !thought) return null;
  return (
    <section ref={ref} className="rounded-2xl border border-slate-800 bg-slate-900 overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-800 flex items-start justify-between gap-4">
        <div className="min-w-0" role="status">
          <h2 className="text-base font-semibold text-white">{title ? t('{0} kişi fikrinizi değerlendiriyor', personas.length) : t('Fikriniz okunuyor')}</h2>
          <p className="text-sm text-slate-400 mt-0.5">{title ?? t('Yazdıklarınız toparlanıyor, ardından gruba sunulacak.')}</p>
        </div>
        <span className="text-sm text-slate-500 tabular-nums shrink-0">{Math.floor(elapsed / 1000)} {t('sn')}</span>
      </div>

      <div className="grid sm:grid-cols-[13rem_1fr] gap-5 p-5 items-center">
        <button type="button" onClick={() => onOpenProfile(active)} className="group text-left mx-auto sm:mx-0 w-44 sm:w-full">
          <PersonaFigure
            key={active.id}
            persona={active}
            mood={thought.mood}
            animated
            className="w-full rounded-2xl animate-fade-in-up group-hover:ring-2 ring-emerald-500"
          />
        </button>
        <div key={turn} className="min-w-0 animate-fade-in-up" aria-hidden="true">
          <div className="text-lg font-semibold text-white">{active.name}</div>
          <div className="text-sm text-slate-400">
            {t('{0} yaş ·', active.age)} {active.occupation}
          </div>
          <div className="mt-3 inline-block max-w-md rounded-2xl rounded-tl-sm bg-slate-800 border border-slate-700 px-4 py-3 text-base text-slate-100 leading-relaxed">
            {thought.text}
            <span className="inline-flex gap-1 ml-2 align-middle">
              {[0, 1, 2].map((i) => (
                <span key={i} className="persona-dot w-1.5 h-1.5 rounded-full bg-slate-400" style={{ animationDelay: `${i * 0.18}s` }} />
              ))}
            </span>
          </div>
        </div>
      </div>

      <div className="px-5 pb-5 flex flex-wrap gap-2">
        {personas.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onOpenProfile(p)}
            title={p.name}
            className={`rounded-full transition-all duration-300 ${p.id === active.id ? 'ring-2 ring-emerald-500 scale-110' : 'opacity-60 hover:opacity-100'}`}
          >
            <PersonaFigure persona={p} crop="face" className="w-10 h-10 rounded-full" />
          </button>
        ))}
      </div>
    </section>
  );
}
