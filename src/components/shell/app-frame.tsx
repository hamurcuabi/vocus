'use client';

import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { X } from 'lucide-react';
import { LogoAlt } from '../logo-alt';
import { TopBar } from './top-bar';
import { ProjectSidebar } from './project-sidebar';
import { parseProjectPath } from './project-nav';
import { t } from '@/lib/i18n';

/**
 * Page chrome. Inside a project: top bar + left rail (drawer on mobile).
 * Elsewhere (app list, help): top bar + centred content.
 */
export function AppFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const project = parseProjectPath(pathname);
  const [menuOpen, setMenuOpen] = useState(false);

  if (pathname === '/login') return <main className="flex-1 px-4">{children}</main>;

  if (!project) {
    return (
      <>
        <TopBar project={null} />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">{children}</main>
      </>
    );
  }

  return (
    <>
      <TopBar project={project} onOpenMenu={() => setMenuOpen(true)} />
      <div className="flex-1 flex print-block">
        <aside className="hidden md:block shrink-0 w-16 xl:w-60 border-r border-slate-800/80 bg-slate-950/40 print:hidden">
          <div className="sticky top-14 h-[calc(100vh-3.5rem)]">
            <ProjectSidebar projectId={project.projectId} segment={project.segment} />
          </div>
        </aside>

        <main className="flex-1 min-w-0 print-block">
          <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 print:p-0 print:max-w-none">{children}</div>
        </main>
      </div>

      {menuOpen && (
        <div className="md:hidden fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={t('Proje menüsü')}>
          <button
            type="button"
            aria-label={t('Menüyü kapat')}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMenuOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-slate-950 border-r border-slate-800 shadow-2xl animate-fade-in-up flex flex-col">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-800/80">
              <Link href="/" aria-label={t('VoCus ana sayfa')} onClick={() => setMenuOpen(false)}>
                <LogoAlt className="h-8 w-auto" />
              </Link>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label={t('Menüyü kapat')}
                className="p-2 -mr-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/70"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <ProjectSidebar
                projectId={project.projectId}
                segment={project.segment}
                compact={false}
                onNavigate={() => setMenuOpen(false)}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
