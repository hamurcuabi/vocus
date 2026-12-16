'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, ChevronsUpDown, Plus } from 'lucide-react';
import { ProjectAvatar } from './project-avatar';
import { projectHref } from './project-nav';
import { CreateAppWizard } from '../create-app-wizard';
import { t } from '@/lib/i18n';

interface ProjectSummary {
  id: string;
  name: string;
  icon?: string;
}

/**
 * Project picker in the top bar. Switching keeps the current section, so a user comparing
 * two apps can stay on, say, Sürümler.
 */
export function ProjectSwitcher({ projectId, segment }: { projectId: string; segment: string }) {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [open, setOpen] = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/projects')
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) setProjects(d.projects || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [projectId, open]); // also after an app was added or removed, which keeps this component mounted

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const current = projects.find((p) => p.id === projectId);
  const name = current?.name ?? '';

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-lg hover:bg-slate-800/70 transition-colors max-w-[14rem]"
      >
        <ProjectAvatar icon={current?.icon} name={name} size="sm" />
        <span className="text-sm font-semibold text-slate-100 truncate">{name}</span>
        <ChevronsUpDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-1.5 w-64 rounded-xl border border-slate-800 bg-slate-900 shadow-2xl shadow-black/40 p-1.5 z-50 animate-fade-in-up">
          <div className="px-2.5 pt-1.5 pb-1 text-[11px] font-medium text-slate-500">{t('Uygulamalar')}</div>
          <ul role="listbox" className="max-h-72 overflow-y-auto">
            {projects.map((p) => (
              <li key={p.id}>
                <Link
                  href={projectHref(p.id, segment)}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-slate-200 hover:bg-slate-800 transition-colors"
                >
                  <ProjectAvatar icon={p.icon} name={p.name} size="sm" />
                  <span className="flex-1 truncate">{p.name}</span>
                  {p.id === projectId && <Check className="w-4 h-4 text-emerald-400" />}
                </Link>
              </li>
            ))}
          </ul>
          <div className="border-t border-slate-800 mt-1.5 pt-1.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setWizardOpen(true);
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
            >
              <Plus className="w-4 h-4" />
              {t('Uygulama ekle')}
            </button>
            <Link
              href="/"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
            >
              {t('Tüm uygulamalar')}
            </Link>
          </div>
        </div>
      )}
      {wizardOpen && <CreateAppWizard onClose={() => setWizardOpen(false)} />}
    </div>
  );
}
