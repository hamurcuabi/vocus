'use client';

import { useEffect, useState } from 'react';
import type { StoreListing, StorePage } from '@/lib/store-listing';
import { locale, t } from '@/lib/i18n';

/** Store page data of a project; null while loading or when no store answered. */
export function useStoreListing(projectId: string): { listing: StoreListing | null; loading: boolean } {
  const [state, setState] = useState<{ listing: StoreListing | null; loading: boolean }>({ listing: null, loading: true });
  useEffect(() => {
    let cancelled = false;
    const done = (listing: StoreListing | null) => !cancelled && setState({ listing, loading: false });
    fetch(`/api/projects/${projectId}/store-listing`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => done(data?.listing ?? null))
      .catch(() => done(null));
    return () => {
      cancelled = true;
    };
  }, [projectId]);
  return state;
}

export const formatRating = (rating: number) => rating.toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** "375 bin puan" (the built-in Turkish short form "375 B" reads like billions) */
export function formatRatingCount(page: StorePage | null | undefined): string {
  if (!page?.ratingCount) return '';
  const n = page.ratingCount;
  const short = (value: number) => value.toLocaleString(locale(), { maximumFractionDigits: value < 10 ? 1 : 0 });
  if (n >= 1_000_000) return t('{0} milyon puan', short(n / 1_000_000));
  if (n >= 1_000) return t('{0} bin puan', short(n / 1_000));
  return t('{0} puan', n);
}
