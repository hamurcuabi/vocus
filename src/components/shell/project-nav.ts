import {
  LayoutDashboard,
  FlaskConical,
  MessageSquareText,
  Lightbulb,
  GitBranch,
  Users,
  Settings,
  type LucideIcon,
} from 'lucide-react';

export interface ProjectNavItem {
  /** Path under /projects/[id]; '' is the project root. */
  segment: string;
  label: string;
  description: string;
  icon: LucideIcon;
  badge?: string;
  /** Other segments that belong to this section (e.g. the monthly report under Overview). */
  alsoActiveOn?: string[];
}

// The project is organised by job to be done, not by role: one place per question the user brings.
export const PROJECT_NAV: ProjectNavItem[] = [
  {
    segment: 'summary',
    label: 'Genel Bakış',
    description: 'Puan, hacim, kritik riskler ve dönem özeti',
    icon: LayoutDashboard,
    alsoActiveOn: ['reports'],
  },
  {
    segment: '',
    label: 'Yorumlar',
    description: 'Yorumları incele, cevapla, işe dönüştür',
    icon: MessageSquareText,
  },
  {
    segment: 'pm',
    label: 'İçgörüler',
    description: 'Ürün talepleri ve kullanıcıyı kaybettiren sorunlar',
    icon: Lightbulb,
  },
  {
    segment: 'dev',
    label: 'Sürümler',
    description: 'Sürüm bazlı puan, hata ve modül dağılımı',
    icon: GitBranch,
  },
  {
    segment: 'features',
    label: 'Özellik Lab',
    description: 'Benzer uygulamalardan özellik fikirleri çıkar',
    icon: FlaskConical,
    badge: 'Beta',
  },
  {
    segment: 'simulator',
    label: 'Müşteri Lab',
    description: 'Fikirleri sanal müşterilerle dene',
    icon: Users,
    badge: 'Beta',
  },
];

export const PROJECT_SETTINGS_NAV: ProjectNavItem = {
  segment: 'settings',
  label: 'Ayarlar',
  description: 'Mağazalar, AI ve entegrasyonlar',
  icon: Settings,
};

export function projectHref(projectId: string, segment: string) {
  return segment ? `/projects/${projectId}/${segment}` : `/projects/${projectId}`;
}

/** Splits /projects/[id]/[segment]/... into its parts; null outside a project. */
export function parseProjectPath(pathname: string): { projectId: string; segment: string } | null {
  const match = pathname.match(/^\/projects\/([^/]+)(?:\/([^/]+))?/);
  if (!match) return null;
  return { projectId: decodeURIComponent(match[1]), segment: match[2] || '' };
}

export function isNavItemActive(item: ProjectNavItem, segment: string) {
  return item.segment === segment || (item.alsoActiveOn?.includes(segment) ?? false);
}
