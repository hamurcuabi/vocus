import React from 'react';
import Link from 'next/link';
import { t } from '@/lib/i18n';

/** One heading pattern for every project page: the title matches the sidebar label. */
export function PageHeader({
  title,
  description,
  actions,
  tabs,
  printMeta,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  tabs?: React.ReactNode;
  /** Printed under the title instead of the description: app, period, date. */
  printMeta?: React.ReactNode;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-white">{title}</h1>
          {description && (
            <p className={`text-sm text-slate-400 mt-1 max-w-2xl ${printMeta ? 'print:hidden' : ''}`}>{description}</p>
          )}
          {printMeta && <p className="hidden print:block text-sm text-slate-400 mt-1">{printMeta}</p>}
        </div>
        {actions && <div className="flex items-center gap-2 flex-wrap shrink-0 print:hidden">{actions}</div>}
      </div>
      {tabs && <div className="print:hidden">{tabs}</div>}
    </div>
  );
}

export interface PageTab {
  href: string;
  label: string;
  active: boolean;
}

/** Underlined sub-navigation for sections that hold more than one view. */
export function PageTabs({ tabs }: { tabs: PageTab[] }) {
  return (
    <div className="border-b border-slate-800/80 flex items-center gap-6 overflow-x-auto overflow-y-hidden">
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.active ? 'page' : undefined}
          className={`-mb-px py-2.5 text-sm whitespace-nowrap border-b-2 transition-colors ${
            t.active
              ? 'border-emerald-400 text-slate-50 font-semibold'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}

export function overviewTabs(projectId: string, active: 'summary' | 'reports'): PageTab[] {
  return [
    { href: `/projects/${projectId}/summary`, label: t('Dönem özeti'), active: active === 'summary' },
    { href: `/projects/${projectId}/reports`, label: t('Aylık rapor'), active: active === 'reports' },
  ];
}
