import { locale, t } from './i18n';
import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(dateStr?: string) {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString(locale(), {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  } catch {
    return dateStr;
  }
}

/** Product area of a review, or a general name when the analysis could not tell. */
export function formatFeatureSet(area?: string): string {
  return area && area !== 'N/A' ? t(area) : t('Genel Deneyim & Arayüz');
}

/** Message of an unknown thrown value, for user-facing error toasts. */
export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
