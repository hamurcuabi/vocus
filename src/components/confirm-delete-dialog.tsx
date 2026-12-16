'use client';

import React, { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { ModalLayer } from '@/components/ui/modal-layer';
import { t } from '@/lib/i18n';

interface ConfirmDeleteDialogProps {
  title: string;
  description: string;
  confirmLabel: string;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function ConfirmDeleteDialog({ title, description, confirmLabel, busy, onClose, onConfirm }: ConfirmDeleteDialogProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  return (
    <ModalLayer>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
        <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-text" className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl p-6">
          <h2 id="confirm-title" className="text-lg font-semibold text-slate-50">{title}</h2>
          <p id="confirm-text" className="mt-2 text-sm text-slate-400 leading-relaxed">{description}</p>
          <div className="mt-6 flex justify-end gap-3">
            <button type="button" autoFocus disabled={busy} onClick={onClose} className="h-10 px-4 rounded-xl text-sm font-medium text-slate-200 border border-slate-700 hover:bg-slate-800 disabled:opacity-50">
              {t('Vazgeç')}
            </button>
            <button type="button" disabled={busy} onClick={onConfirm} className="h-10 px-4 rounded-xl text-sm font-semibold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-50 inline-flex items-center gap-2">
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </ModalLayer>
  );
}
