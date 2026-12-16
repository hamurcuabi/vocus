'use client';

import React from 'react';
import Link from 'next/link';
import { HelpCircle, Menu, Settings } from 'lucide-react';
import { LogoAlt } from '../logo-alt';
import { ThemeToggle } from '../theme-toggle';
import { ProjectSwitcher } from './project-switcher';
import { t } from '@/lib/i18n';

export function TopBar({
  project,
  onOpenMenu,
}: {
  project: { projectId: string; segment: string } | null;
  onOpenMenu?: () => void;
}) {
  return (
    <header className="sticky top-0 z-40 h-14 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-xl print:hidden">
      <div className="h-full px-3 sm:px-4 flex items-center gap-2">
        {project && onOpenMenu && (
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label={t('Menüyü aç')}
            className="md:hidden p-2 -ml-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/70"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}

        <Link
          href="/"
          className={`${project ? 'hidden sm:flex' : 'flex'} items-center shrink-0`}
          aria-label={t('VoCus ana sayfa')}
        >
          <LogoAlt className="h-8 w-auto" />
        </Link>

        {project && (
          <>
            <span className="hidden sm:inline text-slate-700 text-lg font-light select-none" aria-hidden>
              /
            </span>
            <ProjectSwitcher projectId={project.projectId} segment={project.segment} />
          </>
        )}

        <div className="ml-auto flex items-center gap-1.5">
          <Link
            href="/how-it-works"
            className="inline-flex items-center gap-1.5 px-2.5 h-9 rounded-xl text-xs font-medium text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 transition-colors"
          >
            <HelpCircle className="w-4 h-4" />
            <span className="hidden sm:inline">{t('Nasıl çalışır')}</span>
          </Link>
          <Link
            href="/app-settings"
            aria-label={t('Genel ayarlar')}
            title={t('Genel ayarlar')}
            className="w-9 h-9 inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 transition-colors"
          >
            <Settings className="w-4 h-4" />
          </Link>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
