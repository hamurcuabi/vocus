'use client';

import React from 'react';
import { ModalLayer } from '@/components/ui/modal-layer';
import { AlertTriangle, Trash2, RefreshCw, X, ShieldAlert } from 'lucide-react';

interface ConfirmResetDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  projectName?: string;
  reviewCount?: number;
  isResetting?: boolean;
}

export function ConfirmResetDialog({
  isOpen,
  onClose,
  onConfirm,
  projectName = 'Bu proje',
  reviewCount,
  isResetting = false
}: ConfirmResetDialogProps) {
  if (!isOpen) return null;

  return (
    <ModalLayer>
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-md rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden p-6 space-y-5 animate-in zoom-in-95 duration-200">
        {/* Glow accent */}
        <div className="absolute -top-20 -right-20 w-44 h-44 bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Close X icon */}
        <button
          onClick={onClose}
          disabled={isResetting}
          className="absolute right-4 top-4 p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header Icon + Titles */}
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center shrink-0 mt-0.5">
            <Trash2 className="w-5 h-5 text-rose-400" />
          </div>
          <div>
            <div className="text-[10px] font-mono text-rose-400 font-bold uppercase tracking-wider flex items-center gap-1">
              <ShieldAlert className="w-3 h-3" />
              <span>Kritik İşlem / Veri Temizleme</span>
            </div>
            <h3 className="text-lg font-bold text-white mt-0.5">
              Yorumları Sıfırlamak İstiyor Musunuz?
            </h3>
          </div>
        </div>

        {/* Content Body */}
        <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
          <p>
            <strong className="text-white font-semibold">{projectName}</strong> projesine ait
            {reviewCount !== undefined ? ` kayıtlı ${reviewCount} kullanıcı yorumu` : ' tüm kullanıcı yorumları'}, yapay zeka analiz sonuçları ve etiketlemeler kalıcı olarak temizlenecektir.
          </p>

          <div className="p-3 rounded-xl bg-rose-950/20 border border-rose-500/20 text-rose-200/90 text-[11px] space-y-1">
            <p className="font-semibold text-rose-300 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              Bu işlem geri alınamaz.
            </p>
            <p className="text-slate-400">
              Sıfırlama sonrası dilediğiniz zaman <strong>&ldquo;Yorumları Çek&rdquo;</strong> butonuna basarak mağazalardan güncel verileri tekrar çekip analiz edebilirsiniz.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-800/80">
          <button
            type="button"
            onClick={onClose}
            disabled={isResetting}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700/80 transition-colors cursor-pointer disabled:opacity-50"
          >
            Vazgeç
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={isResetting}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 transition-all shadow-lg shadow-rose-950/40 cursor-pointer disabled:opacity-50"
          >
            {isResetting ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Sıfırlanıyor...</span>
              </>
            ) : (
              <>
                <Trash2 className="w-3.5 h-3.5" />
                <span>Evet, Tümünü Sıfırla</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
    </ModalLayer>
  );
}
