'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { useToast } from '@/components/toast-provider';
import { t } from '@/lib/i18n';
import type { RefreshJob } from '@/lib/refresh-job';

/**
 * Follows the background fetch of the open app. One small store for the whole page: the status in the
 * sidebar, the buttons and the screens that show reviews all listen to it.
 */
const POLL_MS = 1_500;

let state: { projectId: string; job: RefreshJob | null } = { projectId: '', job: null };
const listeners = new Set<() => void>();
const reviewListeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;

const isActive = (job: RefreshJob | null) => !!job && job.stage !== 'done';

function update(projectId: string, job: RefreshJob | null) {
  const before = state;
  state = { projectId, job };
  listeners.forEach((notify) => notify());
  const moved = isActive(before.job) && (before.job?.stage !== job?.stage || before.job?.remaining !== job?.remaining);
  if (before.projectId === projectId && moved) reviewListeners.forEach((notify) => notify());
  clearTimeout(timer);
  if (isActive(job)) timer = setTimeout(() => read(projectId), POLL_MS);
}

async function read(projectId: string) {
  const job = await fetch(`/api/projects/${projectId}/refresh`).then((r) => r.json()).then((d) => d.job as RefreshJob | null).catch(() => state.job);
  if (state.projectId === projectId) update(projectId, job);
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};

export function useRefreshJob(projectId: string) {
  const current = useSyncExternalStore(subscribe, () => state, () => state);
  const job = current.projectId === projectId ? current.job : null;
  return { job, busy: isActive(job) };
}

export async function startRefresh(projectId: string, options: { analyzeOnly?: boolean } = {}) {
  const res = await fetch(`/api/projects/${projectId}/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(options),
  });
  const data = await res.json();
  if (!data.success) throw new Error(data.error);
  update(projectId, data.job);
}

/** Runs `reload` whenever the background work stored new reviews or analyses. */
export function useOnReviewsChanged(reload: () => void) {
  const latest = useRef(reload);
  useEffect(() => {
    latest.current = reload;
  });
  useEffect(() => {
    const notify = () => latest.current();
    reviewListeners.add(notify);
    return () => {
      reviewListeners.delete(notify);
    };
  }, []);
}

/** Small note in the sidebar. Says nothing when there is nothing going on. */
export function RefreshStatus({ projectId, compact }: { projectId: string; compact: boolean }) {
  const { job, busy } = useRefreshJob(projectId);
  const { showError, showSuccess } = useToast();
  const wasBusy = useRef(false);

  useEffect(() => {
    if (state.projectId !== projectId) update(projectId, null);
    read(projectId);
  }, [projectId]);

  useEffect(() => {
    if (wasBusy.current && job?.stage === 'done') {
      if (job.error) showError(t('Yorumlar tamamlanamadı'), job.error);
      else if (job.found !== undefined) showSuccess(job.found > 0 ? t('{0} yeni veya değişmiş yorum bulundu.', job.found) : t('Yeni yorum yok, liste güncel.'));
    }
    wasBusy.current = busy;
  }, [job, busy, showError, showSuccess]);

  if (!busy && !job?.error) return null;
  const text = !busy ? t('Yorumlar tamamlanamadı') : job?.stage === 'fetching' ? t('Yorumlar çekiliyor…') : t('Yorumlar inceleniyor…');
  const Icon = busy ? Loader2 : AlertTriangle;
  return (
    <div role="status" title={job?.error ?? text} className={`mb-3 flex items-center gap-2 text-xs text-slate-400 ${compact ? 'justify-center xl:justify-start xl:px-3' : 'px-3'}`}>
      <Icon className={`w-4 h-4 shrink-0 ${busy ? 'animate-spin text-emerald-400' : 'text-amber-400'}`} />
      <span className={compact ? 'hidden xl:inline' : ''}>{text}</span>
    </div>
  );
}
