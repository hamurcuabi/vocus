'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, MessageCircle } from 'lucide-react';
import type { VoiceStatus } from '@/lib/brand-voice';
import { Card } from '@/components/ui/primitives';

function Habits({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="text-xs text-slate-500 mb-1.5">{title}</h3>
      <ul className="space-y-1 text-sm text-slate-200 list-disc pl-4">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </div>
  );
}

/** Read-only: what VoCus learned about how this brand answers reviews. */
export function BrandVoiceCard({ projectId }: { projectId: string }) {
  const [status, setStatus] = useState<VoiceStatus | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/projects/${projectId}/brand-voice`)
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((data) => !cancelled && setStatus(data))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const voice = status?.voice;
  const facts: [string, string][] = voice
    ? ([
        ['Hitap', [voice.greeting, voice.address !== 'karışık' && `“${voice.address}” dili`].filter(Boolean).join(' · ')],
        ['Uzunluk', `Yaklaşık ${voice.typicalLength} karakter`],
        ['Emoji', voice.emojis.length ? `${voice.emojis.join(' ')} · kullanım oranı %${voice.emojiSharePct}` : 'Kullanılmıyor'],
        ['Destek adresi', voice.supportEmails.join(', ')],
      ].filter(([, v]) => v) as [string, string][])
    : [];

  return (
    <Card className="border-slate-800 bg-slate-900/60 p-6 space-y-5">
      <div className="flex items-start gap-3">
        <MessageCircle className="w-5 h-5 mt-0.5 text-emerald-400 shrink-0" />
        <div>
          <h2 className="text-base font-semibold text-white">Marka diliniz</h2>
          <p className="text-sm text-slate-400 mt-0.5">Cevaplarınızdan kendiliğinden öğrenilir ve yeni cevap geldikçe güncellenir.</p>
        </div>
      </div>

      {!status && !failed && (
        <p className="flex items-center gap-2 text-sm text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin" /> Cevaplarınız okunuyor…
        </p>
      )}
      {failed && <p role="alert" className="text-sm text-rose-300">Marka dili yüklenemedi. Sayfayı yenileyin.</p>}
      {status && !voice && (
        <p className="text-sm text-slate-300">
          {status.available < status.required
            ? `Öğrenmek için en az ${status.required} cevap gerekiyor, şu an ${status.available} var. O zamana kadar cevap taslakları nazik ve sade bir dille yazılır.`
            : !status.aiReady
              ? 'AI anahtarı eklenince cevaplarınızdan öğrenilecek.'
              : 'AI şu an yanıt vermedi. Bir sonraki açılışta yeniden denenecek.'}
        </p>
      )}

      {voice && (
        <>
          <p className="text-base text-slate-100 leading-relaxed">{voice.summary}</p>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {facts.map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="text-xs text-slate-500">{k}</dt>
                <dd className="text-sm text-slate-100 mt-0.5 break-words">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-5 border-t border-slate-800">
            <Habits title="Şikayetlerde" items={voice.toComplaints} />
            <Habits title="Övgülerde" items={voice.toPraise} />
          </div>
          <p className="text-xs text-slate-500">
            Öğrenilen cevap: {voice.storeReplies} mağazadan{voice.teamReplies > 0 && `, ${voice.teamReplies} ekibinizden`} · {new Date(voice.learnedAt).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </>
      )}
    </Card>
  );
}
