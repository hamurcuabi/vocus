'use client';

import React, { useEffect } from 'react';
import { ModalLayer } from '@/components/ui/modal-layer';
import { MessageSquare, Quote, X } from 'lucide-react';
import type { CustomerPersona } from '@/lib/customer-personas';
import { getLocalProfile } from '@/lib/persona-profile';
import { PersonaFigure } from './persona-figure';
import { t } from '@/lib/i18n';

const LEVEL: Record<'HIGH' | 'MEDIUM' | 'LOW', { label: string; filled: number; bar: string }> = {
  HIGH: { get label() { return t('Yüksek'); }, filled: 3, bar: 'bg-rose-500' },
  MEDIUM: { get label() { return t('Orta'); }, filled: 2, bar: 'bg-amber-500' },
  LOW: { get label() { return t('Düşük'); }, filled: 1, bar: 'bg-emerald-500' },
};

const SENSITIVITIES: { key: keyof CustomerPersona['sensitivities']; label: string }[] = [
  { key: 'feesAndPricing', get label() { return t('Ücret'); } },
  { key: 'uiFriction', get label() { return t('Zor arayüz'); } },
  { key: 'supportAccessibility', get label() { return t('Destek'); } },
  { key: 'speedAndUptime', get label() { return t('Hız ve kesinti'); } },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="text-xs font-semibold text-slate-500 mb-1.5">{title}</h3>
      {children}
    </section>
  );
}

function Chips({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((i) => (
        <li key={i} className="px-2.5 py-1 rounded-full text-xs text-slate-200 bg-slate-800 border border-slate-700">
          {i}
        </li>
      ))}
    </ul>
  );
}

export function PersonaProfileModal({
  persona,
  onClose,
  onInterview,
}: {
  persona: CustomerPersona | null;
  onClose: () => void;
  onInterview: (persona: CustomerPersona) => void;
}) {
  useEffect(() => {
    if (!persona) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [persona, onClose]);

  if (!persona) return null;
  const p = getLocalProfile(persona);
  const facts = [
    [t('Yaş'), String(persona.age)],
    [t('Cinsiyet'), p.gender && t(p.gender)],
    [t('Meslek'), persona.occupation],
    [t('Şehir'), p.city],
    [t('Eğitim'), p.education],
    [t('Aile'), p.family],
    [t('Gelir'), p.income],
    [t('Telefon'), p.device],
  ].filter((f): f is [string, string] => !!f[1]);

  return (
    <ModalLayer>
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-5"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('{0} profili', persona.name)}
        className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto md:overflow-hidden rounded-t-2xl sm:rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl md:grid md:grid-cols-[17rem_1fr]"
      >
        <button
          type="button"
          autoFocus
          onClick={onClose}
          aria-label={t('Kapat')}
          className="absolute right-3 top-3 z-10 p-2 rounded-lg text-slate-400 hover:text-slate-100 bg-slate-800 hover:bg-slate-700"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="md:max-h-[92vh] md:overflow-y-auto border-b md:border-b-0 md:border-r border-slate-800">
          <PersonaFigure persona={persona} mood="happy" animated className="w-full h-52 md:h-auto" />
          <div className="p-5 space-y-4">
            <div>
              <h2 className="text-xl font-bold text-white">{persona.name}</h2>
              <p className="text-sm text-slate-400 mt-0.5">{persona.segmentTitle}</p>
            </div>
            {p.motto && <p className="text-sm text-slate-200 leading-relaxed">“{p.motto}”</p>}
            <button
              type="button"
              onClick={() => onInterview(persona)}
              className="w-full inline-flex items-center justify-center gap-2 h-10 rounded-lg text-sm font-medium bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              <MessageSquare className="w-4 h-4" /> {t('Sohbet et')}
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-5 md:max-h-[92vh] md:overflow-y-auto">
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 md:pr-10">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-slate-500">{label}</dt>
                <dd className="text-sm text-slate-100">{value}</dd>
              </div>
            ))}
          </dl>

          {p.hobbies?.length ? (
            <Section title={t('Hobileri')}>
              <Chips items={p.hobbies} />
            </Section>
          ) : null}
          {p.traits?.length ? (
            <Section title={t('Kişiliği')}>
              <Chips items={p.traits} />
            </Section>
          ) : null}
          {p.routine && (
            <Section title={t('Bir günü')}>
              <p className="text-sm text-slate-200 leading-relaxed">{p.routine}</p>
            </Section>
          )}
          {(p.goal || p.worry) && (
            <div className="grid sm:grid-cols-2 gap-5">
              {p.goal && (
                <Section title={t('Hedefi')}>
                  <p className="text-sm text-slate-200">{p.goal}</p>
                </Section>
              )}
              {p.worry && (
                <Section title={t('En büyük endişesi')}>
                  <p className="text-sm text-slate-200">{p.worry}</p>
                </Section>
              )}
            </div>
          )}

          <div className="border-t border-slate-800 pt-5 space-y-5">
            <Section title={t('Uygulamayla ilişkisi')}>
              <p className="text-sm text-slate-200 leading-relaxed">{persona.description}</p>
            </Section>
            <div className="grid sm:grid-cols-2 gap-5">
              <Section title={t('Ne için kullanıyor')}>
                <ul className="text-sm text-slate-200 space-y-1 list-disc pl-4">
                  {(persona.primaryUseCases ?? []).map((u) => (
                    <li key={u}>{u}</li>
                  ))}
                </ul>
              </Section>
              <Section title={t('Neye kızıyor')}>
                <ul className="text-sm text-slate-200 space-y-1 list-disc pl-4">
                  {(persona.topPainPoints ?? []).map((u) => (
                    <li key={u}>{u}</li>
                  ))}
                </ul>
              </Section>
            </div>
            <Section title={t('Hassasiyetleri')}>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {SENSITIVITIES.map(({ key, label }) => {
                  const level = LEVEL[persona.sensitivities[key]] ?? LEVEL.MEDIUM;
                  return (
                    <div key={key}>
                      <div className="text-sm text-slate-200">{label}</div>
                      <div className="flex gap-1 my-1.5" aria-hidden="true">
                        {[1, 2, 3].map((n) => (
                          <span key={n} className={`h-1.5 flex-1 rounded-full ${n <= level.filled ? level.bar : 'bg-slate-800'}`} />
                        ))}
                      </div>
                      <div className="text-xs text-slate-500">{level.label}</div>
                    </div>
                  );
                })}
              </div>
            </Section>
            {persona.representativeQuotes?.[0] && (
              <Section title={persona.isCustom ? t('Örnek yorum') : t('Bu kitleye yakın bir mağaza yorumu')}>
                <p className="flex gap-2 text-sm text-slate-300 leading-relaxed">
                  <Quote className="w-4 h-4 shrink-0 mt-0.5 text-slate-500" /> {persona.representativeQuotes[0]}
                </p>
              </Section>
            )}
            <p className="text-xs text-slate-500">{persona.name} {t('kurgusal bir karakterdir; gerçek bir kullanıcıyı temsil etmez.')}</p>
          </div>
        </div>
      </div>
    </div>
    </ModalLayer>
  );
}
