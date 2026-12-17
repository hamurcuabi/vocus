'use client';

import React, { createContext, useContext, useState, useCallback } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { t } from '@/lib/i18n';
import { noAiMessage } from '@/lib/no-ai';

export type ToastType = 'error' | 'success' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
  duration?: number;
  /** A button in the toast that opens a page, e.g. the settings where the problem is fixed. */
  action?: { label: string; href: string };
}

interface ToastContextType {
  toasts: ToastItem[];
  addToast: (toast: Omit<ToastItem, 'id'>) => string;
  removeToast: (id: string) => void;
  showError: (title: string, message?: string) => string;
  showSuccess: (title: string, message?: string) => string;
  showWarning: (title: string, message?: string) => string;
  showInfo: (title: string, message?: string) => string;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    ({ type, title, message, duration, action }: Omit<ToastItem, 'id'>) => {
      const id = Math.random().toString(36).substring(2, 9);
      // Every screen that needs the AI shows the same error when none is connected: offer the way to fix it.
      if (!action && [title, message].some((text) => text?.includes(noAiMessage()))) {
        action = { label: t('Genel ayarlara git'), href: '/app-settings' };
      }
      // A toast with a button stays longer, so there is time to press it.
      duration ??= action ? 10_000 : 4500;
      const newToast: ToastItem = { id, type, title, message, duration, action };

      setToasts((prev) => [...prev, newToast]);

      if (duration > 0) {
        setTimeout(() => {
          removeToast(id);
        }, duration);
      }

      return id;
    },
    [removeToast]
  );

  const showError = useCallback(
    (title: string, message?: string) => addToast({ type: 'error', title, message }),
    [addToast]
  );

  const showSuccess = useCallback(
    (title: string, message?: string) => addToast({ type: 'success', title, message }),
    [addToast]
  );

  const showWarning = useCallback(
    (title: string, message?: string) => addToast({ type: 'warning', title, message }),
    [addToast]
  );

  const showInfo = useCallback(
    (title: string, message?: string) => addToast({ type: 'info', title, message }),
    [addToast]
  );

  return (
    <ToastContext.Provider
      value={{
        toasts,
        addToast,
        removeToast,
        showError,
        showSuccess,
        showWarning,
        showInfo
      }}
    >
      {children}
      <ToastContainer toasts={toasts} onRemove={removeToast} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast works only inside ToastProvider');
  }
  return context;
}

function ToastContainer({
  toasts,
  onRemove
}: {
  toasts: ToastItem[];
  onRemove: (id: string) => void;
}) {
  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none sm:max-w-md"
    >
      {toasts.map((toast) => (
        <ToastCard key={toast.id} toast={toast} onRemove={() => onRemove(toast.id)} />
      ))}
    </div>
  );
}

function ToastCard({
  toast,
  onRemove
}: {
  toast: ToastItem;
  onRemove: () => void;
}) {
  const getStyles = () => {
    switch (toast.type) {
      case 'error':
        return {
          border: 'border-rose-500/40',
          bg: 'bg-rose-950/85',
          glow: 'shadow-[0_8px_32px_rgba(244,63,94,0.18)]',
          badgeBg: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
          titleColor: 'text-rose-200',
          icon: <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
        };
      case 'success':
        return {
          border: 'border-emerald-500/40',
          bg: 'bg-emerald-950/85',
          glow: 'shadow-[0_8px_32px_rgba(16,185,129,0.18)]',
          badgeBg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
          titleColor: 'text-emerald-200',
          icon: <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
        };
      case 'warning':
        return {
          border: 'border-amber-500/40',
          bg: 'bg-amber-950/85',
          glow: 'shadow-[0_8px_32px_rgba(245,158,11,0.18)]',
          badgeBg: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
          titleColor: 'text-amber-200',
          icon: <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
        };
      case 'info':
      default:
        return {
          border: 'border-cyan-500/40',
          bg: 'bg-slate-900/90',
          glow: 'shadow-[0_8px_32px_rgba(6,182,212,0.15)]',
          badgeBg: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
          titleColor: 'text-cyan-200',
          icon: <Info className="w-5 h-5 text-cyan-400 shrink-0" />
        };
    }
  };

  const style = getStyles();

  return (
    <div
      className={`pointer-events-auto transform translate-y-0 transition-all duration-300 ease-out flex items-start gap-3 p-4 rounded-2xl backdrop-blur-xl border ${style.border} ${style.bg} ${style.glow} animate-slide-in-right shadow-2xl`}
      role="alert"
    >
      <div className="pt-0.5">{style.icon}</div>
      <div className="flex-1 min-w-0 pr-1">
        <h4 className={`text-xs font-bold ${style.titleColor} leading-tight`}>
          {toast.title}
        </h4>
        {toast.message && (
          <p className="mt-1 text-[11px] text-slate-300 leading-relaxed break-words font-medium">
            {toast.message}
          </p>
        )}
        {toast.action && (
          <Link
            href={toast.action.href}
            onClick={onRemove}
            className="mt-2.5 inline-flex items-center h-8 px-3 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-colors"
          >
            {toast.action.label}
          </Link>
        )}
      </div>
      <button
        onClick={onRemove}
        className="text-slate-400 hover:text-white transition-colors p-1 -mr-1 -mt-1 rounded-lg hover:bg-white/10 shrink-0 cursor-pointer"
        aria-label={t('Kapat')}
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
