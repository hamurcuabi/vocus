'use client';

import React, { useState } from 'react';
import { ModalLayer } from '@/components/ui/modal-layer';
import { AnalyzedReview } from '@/lib/types';
import { PM_PERSONAS, PMPersonaId, DeepDiveResponse } from '@/lib/pm-personas';
import {
  Sparkles,
  X,
  Copy,
  Check,
  Loader2,
  FileText,
  Target,
  ArrowRight,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  BookmarkPlus
} from 'lucide-react';
import { useToast } from './toast-provider';
import { t } from '@/lib/i18n';

const PRIORITY_LABEL: Record<string, string> = { get CRITICAL_P0() { return t('Kritik'); }, get HIGH_P1() { return t('Yüksek'); }, get MEDIUM_P2() { return t('Orta'); }, get LOW_P3() { return t('Düşük'); } };

interface PMDeepDiveModalProps {
  isOpen: boolean;
  onClose: () => void;
  review: AnalyzedReview | null;
  projectId: string;
}

export function PMDeepDiveModal({ isOpen, onClose, review, projectId }: PMDeepDiveModalProps) {
  const { showSuccess, showError, showInfo } = useToast();
  const [selectedPersonaId, setSelectedPersonaId] = useState<PMPersonaId>('lead_pm');
  const [loading, setLoading] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<DeepDiveResponse | null>(null);
  const [hasCopied, setHasCopied] = useState(false);

  if (!isOpen || !review) return null;

  const currentPersona = PM_PERSONAS[selectedPersonaId];

  const handleRunDeepDive = async (personaIdToUse: PMPersonaId = selectedPersonaId) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/pm-deep-dive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          review,
          persona_id: personaIdToUse
        })
      });
      const data = await res.json();
      if (res.ok && data.success && data.result) {
        setAnalysisResult(data.result);
        showSuccess(t('Analiz Tamamlandı'), t('{0} analizi başarıyla hazırladı.', PM_PERSONAS[personaIdToUse].name));
      } else {
        showError(t('Analiz Başarısız'), data.error || t('Analiz hazırlanamadı. Yeniden deneyin.'));
      }
    } catch (err: any) {
      showError(t('Bağlantı Hatası'), err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyMarkdown = () => {
    if (!analysisResult) return;
    const text = t('# {0}\n**Uzman:** {1} ({2})\n**Öncelik:** {3}\n\n{4}\n\n### Temel Aksiyonlar:\n{5}', analysisResult.featureTitle, analysisResult.personaName, analysisResult.personaTitle, PRIORITY_LABEL[analysisResult.priorityRating] ?? analysisResult.priorityRating, analysisResult.analysisMarkdown, analysisResult.keyActionItems.map(a => `- ${a}`).join('\n'));
    navigator.clipboard.writeText(text);
    setHasCopied(true);
    showInfo(t('Kopyalandı'), t('Analiz panoya kopyalandı.'));
    setTimeout(() => setHasCopied(false), 2000);
  };

  return (
    <ModalLayer>
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl max-h-[92vh] bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 bg-slate-950/60 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-indigo-600 flex items-center justify-center text-xl shadow-lg shrink-0">
              💡
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full">
                  {t('AI Product Advisory Council')}
                </span>
                <span className="text-xs text-slate-400 font-mono">
                  {review.platform} • v{review.app_version}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-bold text-white mt-0.5 truncate max-w-xl">
                {review.pm_insight?.feature_opportunity || review.summary || t('Özellik / Fikir Derinleştirme')}
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body: Two columns on wide screens */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
          
          {/* Left Column: Persona Selector & Review Quote (lg:col-span-4) */}
          <div className="lg:col-span-4 space-y-4">
            
            {/* Raw Context Quote */}
            <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800/80 space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                {t('Kullanıcı yorumu')}
              </span>
              <p className="text-xs text-slate-300 italic leading-relaxed">
                &ldquo;{review.original_text || review.summary}&rdquo;
              </p>
              <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                <span>{review.user_name || t('Kullanıcı')}</span>
                <span className="text-amber-400 font-mono">{'★'.repeat(review.rating)}</span>
              </div>
            </div>

            {/* Persona Selector List */}
            <div className="space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block px-1">
                {t('Hangi uzmana soralım?')}
              </span>
              <div className="space-y-1.5">
                {Object.values(PM_PERSONAS).map((p) => {
                  const isSelected = selectedPersonaId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedPersonaId(p.id);
                        handleRunDeepDive(p.id);
                      }}
                      className={`w-full p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                        isSelected
                          ? `${p.badgeColor} shadow-md font-semibold`
                          : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:bg-slate-800/70 hover:border-slate-700'
                      }`}
                    >
                      <span className="text-2xl shrink-0">{p.avatar}</span>
                      <div className="truncate">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-white truncate">{p.name}</span>
                        </div>
                        <span className="text-[10px] text-slate-400 block truncate">{t(p.title)}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Persona Deep-Dive Result & PRD (lg:col-span-8) */}
          <div className="lg:col-span-8 flex flex-col justify-between space-y-4">
            
            {loading ? (
              <div className="flex-1 min-h-[300px] flex flex-col items-center justify-center space-y-3 bg-slate-950/50 rounded-xl border border-slate-800">
                <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
                <div className="text-center">
                  <p className="text-sm font-semibold text-white">{currentPersona.name} {t('analiz hazırlıyor...')}</p>
                  <p className="text-xs text-slate-400 mt-1">{t(currentPersona.focus)}</p>
                </div>
              </div>
            ) : analysisResult ? (
              <div className="flex-1 space-y-4">
                
                {/* Result Header Badge */}
                <div className="p-3.5 rounded-xl bg-slate-950/90 border border-slate-800 flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl">{analysisResult.personaAvatar}</span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-white">{analysisResult.personaName}</span>
                        <span className="text-[10px] font-mono text-slate-400 bg-slate-800 px-2 py-0.5 rounded">
                          {analysisResult.personaTitle}
                        </span>
                      </div>
                      <span className="text-[11px] font-medium text-amber-300 truncate block mt-0.5">
                        {analysisResult.featureTitle}
                      </span>
                    </div>
                  </div>

                  <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                    analysisResult.priorityRating === 'CRITICAL_P0'
                      ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                      : analysisResult.priorityRating === 'HIGH_P1'
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  }`}>
                    {t('Öncelik:')} {PRIORITY_LABEL[analysisResult.priorityRating] ?? analysisResult.priorityRating}
                  </span>
                </div>

                {/* Markdown Analysis Container */}
                <div className="bg-slate-950/80 p-4 rounded-xl border border-slate-800 text-xs text-slate-200 leading-relaxed font-sans max-h-[360px] overflow-y-auto space-y-3">
                  <div className="prose prose-invert prose-xs max-w-none whitespace-pre-line">
                    {analysisResult.analysisMarkdown}
                  </div>
                </div>

                {/* Key Action Items Checklist */}
                {analysisResult.keyActionItems.length > 0 && (
                  <div className="p-3 rounded-xl bg-indigo-950/20 border border-indigo-500/30 space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-300 flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5" /> {t('Sonraki adımlar')}
                    </span>
                    <ul className="space-y-1 text-xs text-slate-300">
                      {analysisResult.keyActionItems.map((act, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400 shrink-0 mt-0.5" />
                          <span>{act}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex-1 min-h-[300px] flex flex-col items-center justify-center p-6 text-center bg-slate-950/40 rounded-xl border border-dashed border-slate-800 space-y-3">
                <span className="text-3xl">🧭</span>
                <div>
                  <h3 className="text-sm font-bold text-white">{t('Bir uzman seçin')}</h3>
                  <p className="text-xs text-slate-400 max-w-md mt-1">
                    {t('Sol taraftan istediğiniz uzmanı seçin veya aşağıdaki butona basarak')} <strong>{currentPersona.name} ({t(currentPersona.title)})</strong> {t('gözünden detaylı ürün analizini başlatın.')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRunDeepDive(selectedPersonaId)}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 flex items-center gap-2 cursor-pointer transition-all shadow-sm"
                >
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>{t('{0} ile derinleştir', currentPersona.name)}</span>
                </button>
              </div>
            )}

            {/* Bottom Actions Bar */}
            {analysisResult && (
              <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-3">
                <span className="text-[11px] text-slate-400">
                  {t('Kopyalayıp iş takip aracınıza yapıştırabilirsiniz.')}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleCopyMarkdown}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      hasCopied
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white border border-slate-700'
                    }`}
                  >
                    {hasCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
                    <span>{hasCopied ? t('Kopyalandı!') : t('1-Pager PRD Kopyala')}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

        </div>

      </div>
    </div>
    </ModalLayer>
  );
}
