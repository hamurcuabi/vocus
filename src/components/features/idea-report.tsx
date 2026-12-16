import React from 'react';
import type { CompetitorFeature, FeatureDecision, FeatureKind } from '@/lib/competitors';
import type { SavedSimulation } from '@/lib/lab-history';
import { formatDate } from '@/lib/utils';

/** Why the idea is on the list, in words a manager can read without seeing the screen. */
const SOURCE: Record<FeatureKind, (f: CompetitorFeature) => string> = {
  offered: () => 'Rakibin mağaza sayfasında tanıtılıyor',
  wanted: (f) => `Rakibin ${f.evidence.length} kullanıcı yorumunda isteniyor`,
  loved: (f) => `Rakibin ${f.evidence.length} kullanıcı yorumunda övülüyor`,
  broken: (f) => `Rakipte kötü çalışıyor: ${f.evidence.length} şikayet`,
};

/** Latest Müşteri Lab run of exactly this idea. */
export const labResultFor = (idea: string, simulations: SavedSimulation[]) => simulations.find((s) => s.ideaText.trim() === idea.trim());

/** Print-only: the saved ideas as a document to present. */
export function IdeaReport({ projectName, ideas, simulations }: { projectName: string; ideas: FeatureDecision[]; simulations: SavedSimulation[] }) {
  const apps = [...new Set(ideas.flatMap((d) => d.feature.evidence.map((e) => e.app)))];
  return (
    <div className="hidden print:block text-slate-100">
      <header className="border-b-2 border-slate-700 pb-3">
        <h1 className="text-2xl font-bold text-white">{projectName}: özellik fikirleri</h1>
        <p className="text-sm text-slate-400 mt-1">
          {ideas.length} fikir · Kaynak: {apps.join(', ')} · {formatDate(new Date().toISOString())}
        </p>
      </header>

      <table className="w-full text-sm mt-5 border-collapse">
        <thead>
          <tr className="text-left text-slate-400">
            <th className="font-medium py-1.5 pr-3 w-6" />
            <th className="font-medium py-1.5 pr-3">Fikir</th>
            <th className="font-medium py-1.5 pr-3">Nereden çıktı</th>
            <th className="font-medium py-1.5 pr-3">Kendi yorumlarımız</th>
            <th className="font-medium py-1.5">Müşteri Lab</th>
          </tr>
        </thead>
        <tbody>
          {ideas.map((d, i) => {
            const lab = labResultFor(d.feature.idea, simulations);
            return (
              <tr key={d.id} className="border-t border-slate-800 align-top">
                <td className="py-1.5 pr-3 text-slate-400">{i + 1}</td>
                <td className="py-1.5 pr-3 font-medium">{d.feature.name}</td>
                <td className="py-1.5 pr-3 text-slate-300">{[...new Set(d.feature.evidence.map((e) => e.app))].join(', ')}</td>
                <td className="py-1.5 pr-3 text-slate-300">{d.feature.ownDemand ? `${d.feature.ownDemand.length} yorumda geçiyor` : '—'}</td>
                <td className="py-1.5">{lab ? `%${lab.report.acceptanceRatePct} kabul` : 'Denenmedi'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {ideas.map((d, i) => {
        const { feature } = d;
        const lab = labResultFor(feature.idea, simulations);
        return (
          <section key={d.id} className="rounded-lg border border-slate-800 p-4 mt-4">
            <h2 className="text-base font-semibold text-white">
              {i + 1}. {feature.name}
            </h2>
            <p className="text-sm mt-1">{feature.idea}</p>
            <p className="text-sm text-slate-400 mt-2">{SOURCE[feature.kind](feature)}.</p>
            {feature.evidence.slice(0, 3).map((e, n) => (
              <p key={n} className="text-sm text-slate-300 mt-1.5 pl-3 border-l-2 border-slate-700">
                “{e.text}” <span className="text-slate-500">({e.app}{e.rating ? `, ${e.rating}★` : ', mağaza sayfası'})</span>
              </p>
            ))}
            {feature.ownDemand?.[0] && (
              <p className="text-sm text-slate-300 mt-2">
                <strong>Kendi kullanıcılarımız da söylüyor ({feature.ownDemand.length} yorum):</strong> “{feature.ownDemand[0].text}”
              </p>
            )}
            {lab && (
              <p className="text-sm mt-2">
                <strong>Müşteri Lab (AI tahmini):</strong> {lab.report.personaResults.length} sanal müşteride %{lab.report.acceptanceRatePct} kabul. {lab.report.executiveSummary}
              </p>
            )}
            {d.note.trim() && (
              <p className="text-sm mt-2 whitespace-pre-line">
                <strong>Not:</strong> {d.note.trim()}
              </p>
            )}
          </section>
        );
      })}
      <p className="text-xs text-slate-500 mt-5">Özellikler rakiplerin herkese açık mağaza sayfaları ve yorumlarından AI ile çıkarıldı. Alıntılar kaynağından aynen alındı.</p>
    </div>
  );
}
