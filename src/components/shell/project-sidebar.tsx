'use client';

import Link from 'next/link';
import {
  PROJECT_NAV,
  PROJECT_SETTINGS_NAV,
  projectHref,
  isNavItemActive,
  type ProjectNavItem,
} from './project-nav';
import { RefreshStatus } from './refresh-status';
import { t } from '@/lib/i18n';

function NavLink({
  item,
  projectId,
  segment,
  compact,
  onNavigate,
}: {
  item: ProjectNavItem;
  projectId: string;
  segment: string;
  compact: boolean;
  onNavigate?: () => void;
}) {
  const active = isNavItemActive(item, segment);
  const Icon = item.icon;
  return (
    <Link
      href={projectHref(projectId, item.segment)}
      onClick={onNavigate}
      title={compact ? item.label : undefined}
      aria-current={active ? 'page' : undefined}
      className={`group relative flex items-center gap-3 rounded-lg text-sm transition-colors ${
        compact ? 'justify-center w-10 h-10 xl:w-auto xl:h-auto xl:justify-start xl:px-3 xl:py-2' : 'px-3 py-2'
      } ${
        active
          ? 'bg-slate-800/90 text-slate-50 font-semibold'
          : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50'
      }`}
    >
      {active && <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-full bg-emerald-400" />}
      <Icon className={`w-[18px] h-[18px] shrink-0 ${active ? 'text-emerald-400' : ''}`} />
      <span className={compact ? 'hidden xl:inline flex-1 truncate' : 'flex-1 truncate'}>{item.label}</span>
      {item.badge && (
        <span
          className={`${compact ? 'hidden xl:inline' : ''} text-[10px] font-semibold px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-300`}
        >
          {item.badge}
        </span>
      )}
    </Link>
  );
}

/**
 * Project navigation. `compact` is the desktop rail: icons only on md/lg, full labels from xl.
 * Without `compact` (mobile drawer) labels are always shown.
 */
export function ProjectSidebar({
  projectId,
  segment,
  compact = true,
  onNavigate,
}: {
  projectId: string;
  segment: string;
  compact?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label={t('Proje menüsü')} className="flex flex-col h-full py-4 px-3">
      <div className={`flex flex-col gap-1 ${compact ? 'items-center xl:items-stretch' : ''}`}>
        {PROJECT_NAV.map((item) => (
          <NavLink key={item.segment} item={item} projectId={projectId} segment={segment} compact={compact} onNavigate={onNavigate} />
        ))}
      </div>
      <div className={`mt-auto pt-4 border-t border-slate-800/80 flex flex-col ${compact ? 'items-center xl:items-stretch' : ''}`}>
        <RefreshStatus projectId={projectId} compact={compact} />
        <NavLink item={PROJECT_SETTINGS_NAV} projectId={projectId} segment={segment} compact={compact} onNavigate={onNavigate} />
      </div>
    </nav>
  );
}
