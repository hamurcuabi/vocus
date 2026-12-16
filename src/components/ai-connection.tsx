'use client';

import React, { useState } from 'react';
import { CheckCircle2, ExternalLink, Loader2 } from 'lucide-react';
import { AI_PROVIDERS, findProvider, type AiProviderId } from '@/lib/ai-providers';
import { t } from '@/lib/i18n';

export interface ConnectedAi {
  provider: AiProviderId;
  model: string | null;
  baseUrl: string | null;
  /** Last characters only. */
  key: string | null;
  fromEnv: boolean;
}

const INPUT = 'w-full h-11 px-3 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500';
const PRIMARY = 'h-11 px-5 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50 inline-flex items-center justify-center gap-2';

const HINTS: Record<AiProviderId, () => string> = {
  gemini: () => t('Ücretsiz anahtarla başlanabilir. Model kendiliğinden seçilir.'),
  openai: () => t('OpenAI hesabınızın API anahtarı gerekir. ChatGPT aboneliği yetmez.'),
  anthropic: () => t('Claude API anahtarı gerekir. Claude aboneliği yetmez.'),
  ollama: () => t('AI bu bilgisayarda çalışır, yorumlar dışarı çıkmaz. Küçük modellerin sonuçları zayıf olabilir.'),
  custom: () => t('OpenAI biçimini destekleyen her servis: OpenRouter, Groq, LM Studio, vLLM ve benzerleri.'),
};

export function AiConnection({ connected, onChange, onDisconnect }: { connected: ConnectedAi | null; onChange: () => void; onDisconnect: () => void }) {
  const [editing, setEditing] = useState(false);
  const [providerId, setProviderId] = useState<AiProviderId>(connected?.provider ?? 'gemini');
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState(connected?.baseUrl ?? '');
  const [models, setModels] = useState<string[] | null>(null);
  const [model, setModel] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const provider = findProvider(providerId)!;

  const reset = () => {
    setModels(null);
    setModel('');
    setError('');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/app/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: providerId, apiKey, baseUrl, model: models ? model : undefined }),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error);
      } else if (data.models) {
        setModels(data.models);
        setModel(connected?.provider === providerId && data.models.includes(connected.model) ? connected.model : data.models[0]);
      } else {
        setApiKey('');
        reset();
        setEditing(false);
        onChange();
      }
    } catch {
      setError(t('VoCus’a ulaşılamadı. Yeniden deneyin.'));
    } finally {
      setBusy(false);
    }
  };

  if (connected && !editing) {
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
        <div className="flex-1 min-w-48 text-sm">
          <p className="font-medium text-slate-100">{[findProvider(connected.provider)?.name, connected.model].filter(Boolean).join(' · ')}</p>
          <p className="text-slate-400">
            {[connected.baseUrl, connected.key, connected.fromEnv && t('.env.local dosyasından')].filter(Boolean).join(' · ') || t('Bu bilgisayarda çalışıyor')}
          </p>
        </div>
        <button type="button" onClick={() => setEditing(true)} className="h-10 px-4 rounded-xl text-sm font-medium border border-slate-700 text-slate-200 hover:bg-slate-800">
          {t('Değiştir')}
        </button>
        {!connected.fromEnv && (
          <button type="button" onClick={onDisconnect} className="h-10 px-4 rounded-xl text-sm font-medium text-slate-400 hover:text-slate-100 hover:bg-slate-800">
            {t('Bağlantıyı kaldır')}
          </button>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div role="radiogroup" aria-label={t('AI sağlayıcısı')} className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {AI_PROVIDERS.map((p) => (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={providerId === p.id}
            onClick={() => {
              setProviderId(p.id);
              setApiKey('');
              reset();
            }}
            className={`h-11 px-2 rounded-xl border text-sm font-medium ${providerId === p.id ? 'border-emerald-500 bg-emerald-500/10 text-slate-100' : 'border-slate-800 text-slate-300 hover:border-slate-600'}`}
          >
            {p.id === 'custom' ? t('Başka servis') : p.name}
          </button>
        ))}
      </div>
      <p className="text-sm text-slate-400">
        {HINTS[providerId]()}{' '}
        {provider.link && (
          <a href={provider.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-emerald-400 hover:underline">
            {providerId === 'ollama' ? t('Ollama’yı indir') : t('Anahtar al')} <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </p>

      {providerId === 'custom' && (
        <input type="url" required aria-label={t('API adresi')} placeholder="https://openrouter.ai/api/v1" value={baseUrl} onChange={(e) => { setBaseUrl(e.target.value); reset(); }} className={INPUT} />
      )}
      {providerId !== 'ollama' && (
        <input
          type="password"
          autoComplete="off"
          aria-label={t('API anahtarı')}
          placeholder={connected?.provider === providerId && connected.key ? t('Kayıtlı anahtar: {0}', connected.key) : provider.needsKey ? t('API anahtarı') : t('API anahtarı (gerekiyorsa)')}
          value={apiKey}
          onChange={(e) => {
            setApiKey(e.target.value);
            reset();
          }}
          className={INPUT}
        />
      )}
      {models && (
        <label className="block space-y-2 text-sm text-slate-300">
          {t('Model')}
          <select value={model} onChange={(e) => setModel(e.target.value)} className={INPUT}>
            {models.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </label>
      )}
      {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}

      <div className="flex gap-3">
        <button type="submit" disabled={busy} className={PRIMARY}>
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          {models ? t('Kaydet') : providerId === 'gemini' ? t('Bağlan') : t('Modelleri getir')}
        </button>
        {connected && (
          <button type="button" onClick={() => setEditing(false)} className="h-11 px-5 rounded-xl text-sm font-medium text-slate-400 hover:text-slate-100 hover:bg-slate-800">
            {t('Vazgeç')}
          </button>
        )}
      </div>
    </form>
  );
}
