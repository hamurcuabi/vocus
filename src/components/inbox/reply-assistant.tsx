'use client';

import React, { useState } from 'react';
import { ArrowRight, Check, Copy, Loader2, Sparkles } from 'lucide-react';
import type { AnalyzedReview } from '@/lib/types';
import { useToast } from '../toast-provider';
import { errorMessage } from '@/lib/utils';
import { t } from '@/lib/i18n';

type Tone = 'brand' | 'empathetic' | 'professional' | 'technical' | 'concise';

const TONES: { id: Tone; label: string }[] = [
  { id: 'brand', get label() { return t('Marka dilimiz'); } },
  { id: 'empathetic', get label() { return t('Empatik'); } },
  { id: 'professional', get label() { return t('Profesyonel'); } },
  { id: 'technical', get label() { return t('Teknik'); } },
  { id: 'concise', get label() { return t('Kısa'); } },
];

interface GeneratedReply {
  replyText: string;
  adviceForDevsOrOps: string;
  fewShotExamplesCount?: number;
}

/**
 * Store reply drafting: generate with AI in the brand voice, edit, copy or publish.
 * Copy and publish are logged as feedback so later drafts learn from the final wording.
 */
export function ReplyAssistant({
  review,
  projectId,
  onPublished,
}: {
  review: AnalyzedReview;
  projectId: string;
  onPublished?: () => void;
}) {
  const { showError, showSuccess, showInfo } = useToast();
  const [tone, setTone] = useState<Tone>('brand');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generated, setGenerated] = useState<GeneratedReply | null>(null);
  const [text, setText] = useState('');
  const [copied, setCopied] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);

  const generate = async (toneToUse: Tone = tone) => {
    try {
      setIsGenerating(true);
      const res = await fetch(`/api/projects/${projectId}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ review, tone: toneToUse }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.reply) {
        setGenerated(data.reply);
        setText(data.reply.replyText);
      } else {
        showError(t('Cevap üretilemedi'), data.error || t('AI cevap oluştururken bir sorun oluştu.'));
      }
    } catch (err) {
      showError(t('Bağlantı hatası'), errorMessage(err));
    } finally {
      setIsGenerating(false);
    }
  };

  const logFeedback = async (finalText: string) => {
    try {
      const original = generated?.replyText || '';
      await fetch(`/api/projects/${projectId}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          feedback_type: finalText.trim() !== original.trim() ? 'REPLY_EDITED_BY_HUMAN' : 'REPLY_APPROVED',
          review_id: review.review_id,
          original_value: original,
          corrected_value: finalText,
          user_review_text: review.original_text || review.summary,
          user_rating: review.rating,
        }),
      });
    } catch {
      // Learning-loop telemetry is best effort.
    }
  };

  const copy = () => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopied(true);
    showInfo(t('Kopyalandı'), t('Cevap panoya kopyalandı.'));
    logFeedback(text);
    setTimeout(() => setCopied(false), 2000);
  };

  const publish = async () => {
    if (!text) return;
    try {
      setIsPublishing(true);
      const res = await fetch(`/api/projects/${projectId}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ review_id: review.review_id, publish_to_store: true, reply_content: text }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        await navigator.clipboard.writeText(text).catch(() => {});
        showSuccess(t('Cevaplandı olarak işaretlendi'), t('Cevap panoya kopyalandı. Mağazada görünmesi için App Store Connect veya Play Console’a yapıştırın.'));
        logFeedback(text);
        onPublished?.();
      } else {
        showError(t('Kaydedilemedi'), data.error || t('Cevap kaydedilemedi.'));
      }
    } catch (err) {
      showError(t('Kaydedilemedi'), errorMessage(err));
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1.5 flex-wrap" role="radiogroup" aria-label={t('Cevap tonu')}>
        <span className="text-xs text-slate-500 mr-1">{t('Ton')}</span>
        {TONES.map((t) => (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={tone === t.id}
            onClick={() => setTone(t.id)}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
              tone === t.id
                ? 'bg-slate-100 text-slate-900'
                : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isGenerating ? (
        <div className="py-6 flex items-center justify-center gap-2 text-sm text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
          {t('Cevap hazırlanıyor…')}
        </div>
      ) : !generated ? (
        <button
          type="button"
          onClick={() => generate()}
          className="w-full py-2.5 rounded-xl text-sm font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 flex items-center justify-center gap-2 transition-colors"
        >
          <Sparkles className="w-4 h-4" />
          {t('Cevap taslağı oluştur')}
        </button>
      ) : (
        <div className="space-y-2.5">
          {!!generated.fewShotExamplesCount && (
            <p className="text-xs text-slate-400">
              {t('Marka dilinize uyması için daha önce onaylanan')} {t('{0} cevaptan örnek alındı.', generated.fewShotExamplesCount)}
            </p>
          )}
          <textarea
            rows={5}
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-label={t('Cevap taslağı')}
            className="w-full bg-slate-950/70 border border-slate-800 rounded-xl p-3 text-sm text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500/40 resize-y"
          />
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span>{t('{0} karakter', text.length)}</span>
              <button type="button" onClick={() => generate()} className="text-emerald-400 hover:text-emerald-300 font-medium">
                {t('Yeniden oluştur')}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={copy}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? t('Kopyalandı') : t('Kopyala')}
              </button>
              <button
                type="button"
                onClick={publish}
                disabled={isPublishing}
                title={t('Cevabı kopyalar ve yorumu Çözüldü yapar. Mağazaya sizin yapıştırmanız gerekir.')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-60"
              >
                {isPublishing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ArrowRight className="w-3.5 h-3.5" />}
                {t('Kopyala ve cevaplandı yap')}
              </button>
            </div>
          </div>
          {generated.adviceForDevsOrOps && (
            <p className="text-xs text-slate-400 border-l-2 border-slate-700 pl-3">
              <span className="text-slate-300 font-medium">{t('Ekibe not:')} </span>
              {generated.adviceForDevsOrOps}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
