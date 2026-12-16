import { NextResponse } from 'next/server';
import { listModels } from '@/lib/ai-openai';
import { findProvider, type AiSettings } from '@/lib/ai-providers';
import { getAiSettings, updateAppSettings } from '@/lib/app-settings';
import { t } from '@/lib/i18n';
import { refreshApp } from '@/lib/refresh-job';
import { requeueKeywordReviews } from '@/lib/review-pipeline';
import { getProjects } from '@/lib/storage';

/** Google lists its models in its own way; the call is only needed to see that the key works. */
async function checkGemini(apiKey: string) {
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', {
    headers: { 'x-goog-api-key': apiKey },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
}

/**
 * Connects an AI. Without a model it only checks the address and the key, and returns the models to
 * choose from. With a model (or for Gemini, which needs none) it saves the connection.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const fail = (error: string) => NextResponse.json({ success: false, error }, { status: 400 });

  const provider = findProvider(body.provider);
  if (!provider) return fail(t('AI sağlayıcısı seçilmedi.'));
  const settings: AiSettings = { provider: provider.id };

  if (provider.id === 'custom') {
    const baseUrl = typeof body.baseUrl === 'string' ? body.baseUrl.trim() : '';
    if (!URL.canParse(baseUrl) || !/^https?:$/.test(new URL(baseUrl).protocol)) return fail(t('Adres http:// veya https:// ile başlamalı.'));
    settings.baseUrl = baseUrl;
  }

  // An empty key field keeps the saved key, but never sends it to a different service.
  const saved = getAiSettings();
  const key = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
  const sameService = saved?.provider === provider.id && saved.baseUrl === settings.baseUrl;
  if (provider.id !== 'ollama') settings.apiKey = key || (sameService ? saved.apiKey : undefined);
  if (provider.needsKey && !settings.apiKey) return fail(t('Anahtarı girin.'));

  try {
    if (provider.id === 'gemini') {
      await checkGemini(settings.apiKey!);
    } else {
      const models = await listModels(settings);
      if (!body.model) {
        if (models.length) return NextResponse.json({ success: true, models });
        return fail(provider.id === 'ollama' ? t('Ollama’da yüklü model yok. Önce bir model indirin.') : t('Bu adreste kullanılabilir model bulunamadı.'));
      }
      if (!models.includes(body.model)) return fail(t('Bu model artık yok. Listeden başka bir model seçin.'));
      settings.model = body.model;
    }
  } catch (err) {
    const status = (err as { status?: number }).status;
    if (status === 401 || status === 403 || status === 400) return fail(t('{0} bu anahtarı kabul etmedi. Kopyaladığınız anahtarı kontrol edin.', provider.name));
    if (status) return fail(t('{0} şu an yanıt vermiyor (hata {1}). Biraz sonra yeniden deneyin.', provider.name, status));
    return fail(provider.id === 'ollama' ? t('Ollama’ya ulaşılamadı. Bilgisayarınızda açık olduğundan emin olun.') : t('{0} adresine ulaşılamadı. Adresi ve internet bağlantınızı kontrol edin.', provider.name));
  }

  updateAppSettings({ ai: settings });
  await requeueKeywordReviews();
  for (const { id } of getProjects()) void refreshApp(id, { analyzeOnly: true });
  return NextResponse.json({ success: true });
}
