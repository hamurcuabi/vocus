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
import { t } from '@/lib/i18n';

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
    get label() { return t('Genel Bakış'); },
    get description() { return t('Puan, hacim, kritik riskler ve dönem özeti'); },
    icon: LayoutDashboard,
    alsoActiveOn: ['reports'],
  },
  {
    segment: '',
    get label() { return t('Yorumlar'); },
    get description() { return t('Yorumları incele, cevapla, işe dönüştür'); },
    icon: MessageSquareText,
  },
  {
    segment: 'pm',
    get label() { return t('İçgörüler'); },
    get description() { return t('Ürün talepleri ve kullanıcıyı kaybettiren sorunlar'); },
    icon: Lightbulb,
  },
  {
    segment: 'dev',
    get label() { return t('Sürümler'); },
    get description() { return t('Sürüm bazlı puan, hata ve modül dağılımı'); },
    icon: GitBranch,
  },
  {
    segment: 'features',
    get label() { return t('Özellik Lab'); },
    get description() { return t('Benzer uygulamalardan özellik fikirleri çıkar'); },
    icon: FlaskConical,
    badge: 'Beta',
  },
  {
    segment: 'simulator',
    get label() { return t('Müşteri Lab'); },
    get description() { return t('Fikirleri sanal müşterilerle dene'); },
    icon: Users,
    badge: 'Beta',
  },
];

export const PROJECT_SETTINGS_NAV: ProjectNavItem = {
  segment: 'settings',
  get label() { return t('Ayarlar'); },
  get description() { return t('Mağazalar, AI ve entegrasyonlar'); },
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
