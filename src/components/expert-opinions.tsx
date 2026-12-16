'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Markdown } from '@/components/ui/markdown';
import { t } from '@/lib/i18n';
import type { DeepDive, DeepDives } from '@/lib/pm-personas';
import { formatDate } from '@/lib/utils';

export const PRIORITY_LABEL: Record<string, string> = {
  get CRITICAL_P0() { return t('Kritik'); },
  get HIGH_P1() { return t('Yüksek'); },
  get MEDIUM_P2() { return t('Orta'); },
  get LOW_P3() { return t('Düşük'); },
};

/** Saved expert opinions of the app, and a way to add the one that just arrived. */
export function useDeepDives(projectId: string) {
  const [dives, setDives] = useState<DeepDives>({});
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/projects/${projectId}/pm-deep-dive`)
      .then((r) => r.json())
      .then((d) => !cancelled && setDives(d.dives ?? {}))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [projectId]);
  const add = useCallback((reviewId: string, dive: DeepDive) => setDives((all) => ({ ...all, [reviewId]: { ...all[reviewId], [dive.personaId]: dive } })), []);
  return { dives, add };
}

export function OpinionBody({ dive }: { dive: DeepDive }) {
  return (
    <div className="space-y-4">
      <Markdown text={dive.analysisMarkdown} />
      {dive.keyActionItems.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-slate-50 mb-1.5">{t('Sonraki adımlar')}</h4>
          <Markdown text={dive.keyActionItems.map((item) => `- ${item.replace(/^\s*\d+[.)]\s*/, '')}`).join('\n')} />
        </div>
      )}
    </div>
  );
}

/** The opinions under an idea. Each opens in place. */
export function SavedOpinions({ list }: { list: DeepDive[] }) {
  if (list.length === 0) return null;
  return (
    <div>
      <h4 className="text-xs font-semibold text-slate-500 mb-1.5">{t('Uzman görüşleri')}</h4>
      <div className="rounded-xl border border-slate-800 divide-y divide-slate-800">
        {list.map((dive) => (
          <details key={dive.personaId} className="group">
            <summary className="flex items-center gap-3 p-3 cursor-pointer list-none rounded-xl hover:bg-slate-800/50 [&::-webkit-details-marker]:hidden">
              <span className="text-xl shrink-0" aria-hidden="true">{dive.personaAvatar}</span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm text-slate-100">{dive.featureTitle}</span>
                <span className="block text-xs text-slate-500">
                  {[dive.personaName, t(dive.personaTitle), t('Öncelik: {0}', PRIORITY_LABEL[dive.priorityRating] ?? dive.priorityRating), formatDate(dive.createdAt)].join(' · ')}
                </span>
              </span>
              <ChevronDown className="w-4 h-4 shrink-0 text-slate-500 transition-transform group-open:rotate-180" />
            </summary>
            <div className="px-4 pb-4 pt-1">
              <OpinionBody dive={dive} />
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}
