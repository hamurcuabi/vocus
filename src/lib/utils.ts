import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(dateStr?: string) {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('tr-TR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  } catch {
    return dateStr;
  }
}

/**
 * Normalizes technical module names, raw file traces, or subsystem paths
 * into developer-friendly, human-readable Feature Sets.
 */
export function formatFeatureSet(comp?: string): string {
  if (!comp || comp === 'N/A' || comp === 'General Experience' || comp === 'Product Feature Set') {
    return 'Genel Deneyim & Arayüz';
  }
  const s = comp.toLowerCase();
  if (s.includes('kyc') || s.includes('techsign') || s.includes('liveness') || s.includes('ocr') || s.includes('kimlik')) {
    return 'Biyometrik Kimlik Onayı (KYC)';
  }
  if (s.includes('auth') || s.includes('security') || s.includes('resetpassword') || s.includes('login') || s.includes('pin') || s.includes('giriş') || s.includes('şifre')) {
    return 'Giriş & Güvenlik (Auth & Session)';
  }
  if (s.includes('card') || s.includes('kart') || s.includes('kurye')) {
    return 'Kart Başvurusu, ATM & Kurye';
  }
  if (s.includes('banking') || s.includes('transfer') || s.includes('iban') || s.includes('fast') || s.includes('havale')) {
    return 'Para Transferi & EFT (Banking)';
  }
  if (s.includes('payment') || s.includes('bills') || s.includes('fatura') || s.includes('ödeme')) {
    return 'Ödemeler & Fatura Servisleri';
  }
  if (s.includes('closeaccount') || s.includes('gdpr') || s.includes('kvkk') || s.includes('hesap kapat')) {
    return 'Hesap Yönetimi & Sözleşme';
  }
  if (s.includes('merchant') || s.includes('commercial') || s.includes('ticari')) {
    return 'Üye İşyeri & Ticari Hesap';
  }
  if (s.includes('notification') || s.includes('push') || s.includes('chat') || s.includes('assistbox') || s.includes('faq') || s.includes('destek')) {
    return 'Bildirim & Müşteri Desteği';
  }
  if (s.includes('dashboard') || s.includes('welcome') || s.includes('navigation') || s.includes('ui') || s.includes('tema')) {
    return 'Ana Ekran & Navigasyon';
  }
  // Strip any raw prefixes if already clean
  return comp.replace(/Android:.*?iOS:/g, '').replace(/Android:|iOS:/g, '').trim();
}

/** Message of an unknown thrown value, for user-facing error toasts. */
export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
