'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, Plus, Settings } from 'lucide-react';
import { AppStoreIcon, GooglePlayIcon } from '@/components/ui/store-icons';
import type { ProjectSettings } from '@/lib/types';
import { CreateAppWizard } from '@/components/create-app-wizard';
import { formatRating, formatRatingCount, useStoreListing } from '@/components/store-ratings';
import { ProjectAvatar } from '@/components/shell/project-avatar';
import { t } from '@/lib/i18n';

function StoreBadges({ project }: { project: ProjectSettings }) {
  const { listing } = useStoreListing(project.id);
  const stores = [
    { id: project.iosAppId, label: 'App Store', Icon: AppStoreIcon, page: listing?.ios },
    { id: project.androidPackageName, label: 'Google Play', Icon: GooglePlayIcon, page: listing?.android },
  ].filter((s) => s.id);
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-400">
      {stores.map(({ label, Icon, page }) => (
        <span key={label} className="inline-flex items-center gap-1.5">
          <Icon className="w-4 h-4" aria-label={label} />
          {page?.rating !== undefined ? (
            <span className="text-slate-100 font-medium tabular-nums" title={[label, formatRatingCount(page)].filter(Boolean).join(' · ')}>
              {formatRating(page.rating)} <span className="text-amber-400">★</span>
            </span>
          ) : (
            label
          )}
        </span>
      ))}
    </div>
  );
}

export default function AppsPage() {
  const [projects, setProjects] = useState<ProjectSettings[]>([]);
  const [loading, setLoading] = useState(true);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [openingDemo, setOpeningDemo] = useState(false);
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    fetch('/api/projects')
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        setProjects(data.projects || []);
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const openDemo = async () => {
    setOpeningDemo(true);
    const res = await fetch('/api/app/demo', { method: 'POST' }).catch(() => null);
    if (res?.ok) router.push(`/projects/${(await res.json()).id}/summary`);
    else setOpeningDemo(false);
  };

  const closeWizard = useCallback(() => setWizardOpen(false), []);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">{t('Uygulamalar')}</h1>
          <p className="text-sm text-slate-400 mt-1">
            {t('App Store ve Google Play yorumlarını tek yerde okuyun, cevaplayın ve ürün kararlarına dönüştürün.')}
          </p>
        </div>
        {projects.length > 0 && (
          <button
            type="button"
            onClick={() => setWizardOpen(true)}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white"
          >
            <Plus className="w-4 h-4" /> {t('Uygulama ekle')}
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-sm text-slate-400 gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> {t('Yükleniyor…')}
        </div>
      ) : projects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 py-16 px-6 text-center space-y-4">
          <h2 className="text-xl font-semibold text-slate-100">{t('İlk uygulamanızı ekleyin')}</h2>
          <ol className="text-sm text-slate-400 max-w-md mx-auto space-y-1.5 text-left list-decimal pl-5">
            <li>{t('Uygulamanızı adıyla ya da mağaza linkiyle bulun.')}</li>
            <li>{t('Yorumlar App Store ve Google Play’den çekilir, AI ile sınıflandırılır.')}</li>
            <li>{t('Yorumları inceleyin, cevaplayın; Genel Bakış’ta özeti görün.')}</li>
          </ol>
          <button
            type="button"
            onClick={() => setWizardOpen(true)}
            className="inline-flex items-center gap-2 h-11 px-5 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white"
          >
            <Plus className="w-4 h-4" /> {t('Uygulama ekle')}
          </button>
          <div>
            <button type="button" onClick={openDemo} disabled={openingDemo} className="text-sm text-slate-400 hover:text-slate-100 underline underline-offset-4">
              {t('Önce örnek bir uygulamayla dene')}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((p) => (
            <div key={p.id} className="group relative rounded-2xl border border-slate-800 bg-slate-900/50 hover:border-slate-700 transition-colors">
              <Link href={`/projects/${p.id}/summary`} className="block p-5 space-y-4">
                <div className="flex items-center gap-3">
                  <span className="scale-125 origin-left">
                    <ProjectAvatar icon={p.icon} name={p.name} />
                  </span>
                  <div className="min-w-0 ml-2">
                    <h2 className="text-base font-semibold text-slate-100 truncate">{p.name}</h2>
                  </div>
                </div>
                <StoreBadges project={p} />
              </Link>
              <Link
                href={`/projects/${p.id}/settings`}
                aria-label={t('{0} ayarları', p.name)}
                title={t('Ayarlar')}
                className="absolute top-4 right-4 p-2 rounded-lg text-slate-500 hover:text-slate-100 hover:bg-slate-800 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
              >
                <Settings className="w-4 h-4" />
              </Link>
            </div>
          ))}
        </div>
      )}

      {wizardOpen && <CreateAppWizard onClose={closeWizard} />}
    </div>
  );
}
