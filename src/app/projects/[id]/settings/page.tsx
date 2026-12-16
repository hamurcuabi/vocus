'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ProjectSettings } from '@/lib/types';
import { Card, CardHeader, CardTitle, CardContent, Button } from '@/components/ui/primitives';
import {
  Settings,
  Cloud,
  Cpu,
  Calendar,
  Save,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  Key,
  Bell,
  Send,
  Activity,
  Radio,
  RefreshCw,
  Trash2,
  ExternalLink,
  HelpCircle,
  Info,
  Lock,
  Eye,
  XCircle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AppStoreIcon, GooglePlayIcon } from '@/components/ui/store-icons';



import Link from 'next/link';
import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import { BrandVoiceCard } from '@/components/brand-voice-card';
import { formatRating, formatRatingCount, useStoreListing } from '@/components/store-ratings';
import { StoreScreenshots } from '@/components/store-screenshots';
import { useToast } from '@/components/toast-provider';
import { locale, t } from '@/lib/i18n';

export default function ProjectSettingsPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.id as string;
  const { showError, showSuccess, showWarning, showInfo } = useToast();

  const [project, setProject] = useState<ProjectSettings | null>(null);
  const { listing, loading: listingLoading } = useStoreListing(projectId);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);


  // Form states
  const [country, setCountry] = useState('tr');
  const [language, setLanguage] = useState('tr');

  // AI config


  // Ingestion config & Auto-Poller
  const [ingestionDays, setIngestionDays] = useState(14);
  const [ingestionCount, setIngestionCount] = useState(30);
  const [frequency, setFrequency] = useState<ProjectSettings['ingestion']['frequency']>('daily');
  const [isTriggeringPoll, setIsTriggeringPoll] = useState(false);
  const [pollStatusMsg, setPollStatusMsg] = useState<string | null>(null);

  // Webhook alert config
  const [webhookEnabled, setWebhookEnabled] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookMinUrgency, setWebhookMinUrgency] = useState(4);
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [webhookTestStatus, setWebhookTestStatus] = useState<string | null>(null);

  // Official Enterprise Store API state
  const [sourceMode, setSourceMode] = useState<'scraper' | 'official_api' | 'hybrid'>('scraper');
  const [appStoreConnectEnabled, setAppStoreConnectEnabled] = useState(false);
  const [ascIssuerId, setAscIssuerId] = useState('');
  const [ascKeyId, setAscKeyId] = useState('');
  const [ascPrivateKey, setAscPrivateKey] = useState('');
  const [googlePlayEnabled, setGooglePlayEnabled] = useState(false);
  const [gplayServiceAccountJson, setGplayServiceAccountJson] = useState('');
  const [testingStoreApi, setTestingStoreApi] = useState(false);
  const [storeApiTestStatus, setStoreApiTestStatus] = useState<string | null>(null);



  useEffect(() => {
    fetch(`/api/projects/${projectId}/settings`)
      .then(res => res.json())
      .then(data => {
        if (data.project) {
          const p = data.project as ProjectSettings;
          setProject(p);
          setCountry(p.country || 'tr');
          setLanguage(p.language || 'tr');
          setIngestionDays(p.ingestion?.defaultDateRangeDays || 14);
          setIngestionCount(p.ingestion?.defaultFetchCount || 30);
          setFrequency(p.ingestion?.frequency || 'daily');
          setSourceMode(p.ingestion?.sourceMode || p.storeApis?.source || 'scraper');
          setAppStoreConnectEnabled(!!p.storeApis?.appStoreConnect?.enabled);
          setAscIssuerId(p.storeApis?.appStoreConnect?.issuerId || '');
          setAscKeyId(p.storeApis?.appStoreConnect?.keyId || '');
          setAscPrivateKey(p.storeApis?.appStoreConnect?.privateKey || '');
          setGooglePlayEnabled(!!p.storeApis?.googlePlay?.enabled);
          setGplayServiceAccountJson(p.storeApis?.googlePlay?.serviceAccountJson || '');
          setWebhookEnabled(!!p.webhook?.enabled);
          setWebhookUrl(p.webhook?.url || '');
          setWebhookMinUrgency(p.webhook?.minUrgency || 4);
        }
        setLoading(false);
      })
      .catch(err => {
        console.error('Error loading project settings:', err);
        setLoading(false);
      });

  }, [projectId]);

  const handleTriggerPollNow = async () => {
    setIsTriggeringPoll(true);
    setPollStatusMsg(null);
    const post = async (path: string) => {
      const res = await fetch(`/api/projects/${projectId}/${path}`, { method: 'POST' });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || t('Yorumlar çekilemedi.'));
      return data;
    };
    try {
      const { message } = await post('fetch');
      while (!(await post('analyze-batch')).completed);
      setPollStatusMsg(`✓ ${message}`);
      const { project: updated } = await fetch(`/api/projects/${projectId}/settings`).then((r) => r.json());
      if (updated) setProject(updated);
    } catch (e) {
      setPollStatusMsg((e as Error).message);
    } finally {
      setIsTriggeringPoll(false);
    }
  };

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingApp, setDeletingApp] = useState(false);

  const handleDeleteApp = async () => {
    setDeletingApp(true);
    try {
      const res = await fetch(`/api/projects/${projectId}`, { method: 'DELETE' });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      router.push('/');
    } catch (err) {
      showError(t('Uygulama silinemedi'), (err as Error).message);
      setDeletingApp(false);
    }
  };

  const handleTestWebhook = async () => {
    if (!webhookUrl) {
      showWarning(t('Adres eksik'), t('Önce bildirim adresini girin.'));
      return;
    }
    setTestingWebhook(true);
    setWebhookTestStatus(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/webhook/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          webhook: {
            enabled: true,
            url: webhookUrl,
            minUrgency: webhookMinUrgency
          }
        })
      });
      const data = await res.json();
      if (data.success) {
        setWebhookTestStatus(t('✓ Deneme bildirimi gönderildi.'));
        showSuccess(t('Deneme bildirimi gönderildi'), t('Kanalınızı kontrol edin.'));
      } else {
        const errMsg = data.error || t('Adresi kontrol edin.');
        setWebhookTestStatus(t('Hata: {0}', errMsg));
        showError(t('Bildirim gönderilemedi'), errMsg);
      }
    } catch (err: any) {
      setWebhookTestStatus(t('Hata: {0}', err.message));
      showError(t('Bildirim gönderilemedi'), err.message);
    } finally {
      setTestingWebhook(false);
    }
  };

  const handleTestStoreApi = async () => {
    if (!appStoreConnectEnabled && !googlePlayEnabled) {
      showWarning(t('Mağaza bağlanmadı'), t('Önce App Store Connect veya Google Play hesabınızı bağlayın.'));
      return;
    }

    setTestingStoreApi(true);
    setStoreApiTestStatus(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/fetch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ count: 5 })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setStoreApiTestStatus(t('✓ Başarılı: {0} üzerinden doğrulandı.', data.source || t('Resmi Mağaza API')));
        showSuccess(t('Mağaza API Bağlantısı Başarılı'), data.message);
      } else {
        const errMsg = data.error || t('Mağaza API bağlantı hatası.');
        setStoreApiTestStatus(t('Hata: {0}', errMsg));
        showError(t('Mağaza API Hatası'), errMsg);
      }
    } catch (err: any) {
      setStoreApiTestStatus(t('Hata: {0}', err.message));
      showError(t('Bağlantı Hatası'), err.message);
    } finally {
      setTestingStoreApi(false);
    }
  };


  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveSuccess(false);

    try {
      const res = await fetch(`/api/projects/${projectId}/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          country,
          language,
          webhook: {
            enabled: webhookEnabled,
            url: webhookUrl,
            notifyOnCriticalOnly: true,
            minUrgency: Number(webhookMinUrgency)
          },
          ingestion: {
            frequency,
            defaultDateRangeDays: Number(ingestionDays),
            defaultFetchCount: Number(ingestionCount),
            sourceMode: sourceMode
          },
          storeApis: {
            source: sourceMode,
            appStoreConnect: {
              enabled: appStoreConnectEnabled,
              issuerId: ascIssuerId,
              keyId: ascKeyId,
              privateKey: ascPrivateKey
            },
            googlePlay: {
              enabled: googlePlayEnabled,
              serviceAccountJson: gplayServiceAccountJson
            }
          }
        })
      });


      if (res.ok) {
        setSaveSuccess(true);
        showSuccess(t('Ayarlar Kaydedildi'), t('Proje yapılandırması başarıyla güncellendi.'));
        setTimeout(() => setSaveSuccess(false), 2500);
      } else {
        const data = await res.json().catch(() => ({}));
        showError(t('Kayıt Başarısız'), data.error || t('Ayarlar kaydedilirken hata oluştu.'));
      }
    } catch (err: any) {
      console.error('Error saving settings:', err);
      showError(t('Kayıt Hatası'), err.message || t('Bağlantı hatası.'));
    } finally {
      setSaving(false);
    }
  };

  const [resettingReviews, setResettingReviews] = useState(false);
  const [resetSuccessMsg, setResetSuccessMsg] = useState('');
  const [showResetDialog, setShowResetDialog] = useState(false);

  const handleResetReviews = async () => {
    try {
      setResettingReviews(true);
      setResetSuccessMsg('');
      const res = await fetch(`/api/projects/${projectId}/reviews`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.success) {
        setResetSuccessMsg(t('Tüm yorumlar ve analizler başarıyla sıfırlandı.'));
        showSuccess(t('Veriler Sıfırlandı'), t('Tüm yorumlar ve AI analiz geçmişi temizlendi.'));
        setShowResetDialog(false);
        setTimeout(() => setResetSuccessMsg(''), 4000);
      } else {
        const errMsg = data.error || t('Yorumlar silinemedi');
        setResetSuccessMsg(t('Hata: {0}', errMsg));
        showError(t('Sıfırlama Başarısız'), errMsg);
      }
    } catch (err: any) {
      setResetSuccessMsg(t('Hata: {0}', err.message));
      showError(t('Sıfırlama Hatası'), err.message);
    } finally {
      setResettingReviews(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-xs uppercase tracking-widest text-slate-400 font-mono">{t('Yükleniyor...')}</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      {/* Top Bar */}
      <div className="flex items-end justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">{t('Ayarlar')}</h1>
          <p className="text-sm text-slate-400 mt-1">{t('Uygulamanız, mağaza bağlantısı ve bildirimler.')}</p>
        </div>

        <div className="flex items-center gap-2">
          {saveSuccess && (
            <span className="flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-500/15 px-3 py-1.5 rounded-xl border border-emerald-500/30">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{t('Kaydedildi')}</span>
            </span>
          )}
          <Button
            onClick={handleSave}
            disabled={saving}
            variant="gradient"
            size="sm"
            className="flex items-center gap-2 font-bold"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? t('Kaydediliyor...') : t('Kaydet')}</span>
          </Button>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* App identity comes from the stores and is fixed once the app is added */}
        <Card className="border-slate-800 bg-slate-900/60 p-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden flex items-center justify-center shrink-0">
              {project?.icon?.startsWith('http') ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={project.icon} alt="" className="w-full h-full object-cover" />
              ) : (
                <span className="text-2xl">{project?.icon || '📱'}</span>
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-white">{project?.name}</h2>
              <p className="text-sm text-slate-400">{t('Uygulama bilgileri mağazadan alınır ve değiştirilemez.')}</p>
            </div>
          </div>
          <dl className="mt-5 pt-5 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-5">
            {(
              [
                ['App Store', listing?.ios, project?.iosAppId, `https://apps.apple.com/${country || 'tr'}/app/id${project?.iosAppId}`],
                ['Google Play', listing?.android, project?.androidPackageName, `https://play.google.com/store/apps/details?id=${project?.androidPackageName}`]
              ] as const
            ).map(([store, page, storeId, href]) => (
              <div key={store} className="min-w-0">
                <dt className="text-xs text-slate-500">{store}</dt>
                {page?.rating !== undefined && (
                  <dd className="mt-1 flex items-baseline gap-2">
                    <span className="text-2xl font-semibold text-slate-50 tabular-nums">{formatRating(page.rating)}</span>
                    <span className="text-amber-400" aria-hidden="true">★</span>
                    <span className="text-sm text-slate-400">{formatRatingCount(page)}</span>
                  </dd>
                )}
                <dd className="mt-1 text-sm text-slate-400 break-all">
                  {storeId ? (
                    <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-emerald-300">
                      {storeId} <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                    </a>
                  ) : (
                    t('Eklenmedi')
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <StoreScreenshots listing={listing} loading={listingLoading} />
        </Card>

        <BrandVoiceCard projectId={projectId} />

        {/* Section 1.5: Enterprise Store Ingestion & Official API Connectors */}
        <Card className="border-slate-800 bg-slate-900/60 p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Cloud className="w-4 h-4 text-emerald-400" />
              <span>{t('Yorumlar nereden gelsin?')}</span>
            </div>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">
            {t('Çoğu ekip için herkese açık mağaza sayfaları yeterlidir. Resmi API, kendi mağaza hesabınızı bağlamak isterseniz gerekir.')}
          </p>

          {/* Ingestion Mode Selector Tabs */}
          <div role="radiogroup" aria-label={t('Yorum kaynağı')} className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(
              [
                { id: 'scraper', title: t('Mağaza sayfası'), desc: t('Hemen çalışır, anahtar gerekmez. Herkese açık yorumları okur.') },
                { id: 'official_api', title: t('Resmi API'), desc: t('App Store Connect ve Google Play hesabınızla bağlanır.') },
                { id: 'hybrid', title: t('İkisi birlikte'), desc: t('Önce resmi API denenir, yorum gelmezse mağaza sayfası kullanılır.') }
              ] as const
            ).map((m) => {
              const selected = sourceMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setSourceMode(m.id)}
                  className={`flex flex-col items-start p-4 rounded-xl border text-left transition-colors ${
                    selected ? 'border-emerald-500 bg-emerald-500/10' : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                  }`}
                >
                  <span className="w-full flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-100">{m.title}</span>
                    {selected && <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" aria-hidden="true" />}
                  </span>
                  <span className="mt-1 text-xs text-slate-400 leading-relaxed">{m.desc}</span>
                </button>
              );
            })}
          </div>

          {/* Official API Credentials (Visible when official_api or hybrid is selected) */}
          {(sourceMode === 'official_api' || sourceMode === 'hybrid') && (
            <div className="space-y-4 pt-3 border-t border-slate-800/80 animate-fade-in-up">
              {/* Apple App Store Connect Box */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
                    <AppStoreIcon className="w-4 h-4 text-slate-300" />
                    <span>App Store Connect</span>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={appStoreConnectEnabled}
                      onChange={(e) => setAppStoreConnectEnabled(e.target.checked)}
                      className="w-4 h-4 rounded text-emerald-500 focus:ring-emerald-500 bg-slate-900 border-slate-700"
                    />
                    <span className="text-xs text-slate-300 font-semibold">{t('Bağla')}</span>
                  </label>
                </div>

                {appStoreConnectEnabled && (
                  <div className="space-y-3 pt-1">
                    {/* Setup Guide Link & Instructions */}
                    <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 text-[11px] text-slate-300 space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-semibold text-emerald-300">
                        <span className="flex items-center gap-1.5">
                          <HelpCircle className="w-3.5 h-3.5 text-emerald-400" />
                          {t('Bu bilgiler nereden alınır?')}
                        </span>
                        <a
                          href="https://appstoreconnect.apple.com/access/api"
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 text-emerald-400 hover:text-emerald-300 hover:underline font-mono"
                        >
                          <span>{t('App Store Connect API')}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <p className="text-slate-400 leading-relaxed">
                        1. <strong className="text-slate-200">{t('App Store Connect > Kullanıcılar ve Erişim > Entegrasyonlar')}</strong> {t('sekmesine gidin.')}<br/>
                        2. <em>{t('App Store Connect API')}</em> {t('seçeneğini açın. Ekranın üstündeki')} <strong className="text-slate-200">Issuer ID</strong> {t('bilgisini kopyalayın.')}<br/>
                        {t('3. Yeni bir API anahtarı ekleyin (Erişim:')} <em>{t('Müşteri Desteği')}</em> {t('veya')} <em>{t('Yönetici')}</em>{t('). Oluşan')} <strong className="text-slate-200">Key ID</strong> {t('ve indirilen')} <strong className="text-slate-200">{t('.p8 dosyasının')}</strong> {t('metin içeriğini yapıştırın.')}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block text-slate-400 font-semibold mb-1">Issuer ID</label>
                        <input
                          type="text"
                          placeholder={t('ör. 57246542-96fe-1a63-e053-0824d011072a')}
                          value={ascIssuerId}
                          onChange={(e) => setAscIssuerId(e.target.value)}
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 font-mono text-[11px]"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-400 font-semibold mb-1">Key ID</label>
                        <input
                          type="text"
                          placeholder={t('ör. 2X9R4HXF34')}
                          value={ascKeyId}
                          onChange={(e) => setAscKeyId(e.target.value)}
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 font-mono text-[11px]"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-slate-400 font-semibold mb-1">{t('Özel anahtar (.p8 dosyasının içeriği)')}</label>
                        <textarea
                          rows={2}
                          placeholder={'-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----'}
                          value={ascPrivateKey}
                          onChange={(e) => setAscPrivateKey(e.target.value)}
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 font-mono text-[11px] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Google Play Developer API Box */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
                    <GooglePlayIcon className="w-4 h-4 text-emerald-400" />
                    <span>Google Play</span>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={googlePlayEnabled}
                      onChange={(e) => setGooglePlayEnabled(e.target.checked)}
                      className="w-4 h-4 rounded text-emerald-500 focus:ring-emerald-500 bg-slate-900 border-slate-700"
                    />
                    <span className="text-xs text-slate-300 font-semibold">{t('Bağla')}</span>
                  </label>
                </div>

                {googlePlayEnabled && (
                  <div className="space-y-3 pt-1">
                    {/* Setup Guide Link & Instructions */}
                    <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 text-[11px] text-slate-300 space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-semibold text-emerald-300">
                        <span className="flex items-center gap-1.5">
                          <HelpCircle className="w-3.5 h-3.5 text-emerald-400" />
                          {t('Bu bilgiler nereden alınır?')}
                        </span>
                        <a
                          href="https://play.google.com/console/developers/api-access"
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 text-emerald-400 hover:text-emerald-300 hover:underline font-mono"
                        >
                          <span>{t('Google Play API erişimi')}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <p className="text-slate-400 leading-relaxed">
                        1. <strong className="text-slate-200">{t('Google Play Console > API Erişimi')}</strong> {t('sayfasına gidin ve bir Google Cloud Projesine bağlayın.')}<br/>
                        2. <em>{t('Hizmet hesabı')}</em> {t('oluşturun ve')} <strong className="text-slate-200">{t('"Kullanıcı Yorumlarını Yanıtlama"')}</strong> {t('yetkisi verin.')}<br/>
                        {t('3. Google Cloud Console\'dan bu servis hesabı için bir')} <strong className="text-slate-200">{t('JSON Anahtarı')}</strong> {t('oluşturup indirin ve dosyanın içeriğini aşağıya yapıştırın.')}
                      </p>
                    </div>

                    <div className="text-xs">
                      <label className="block text-slate-400 font-semibold mb-1">{t('Google Cloud servis hesabı JSON anahtarı')}</label>
                      <textarea
                        rows={3}
                        placeholder='{ "type": "service_account", "project_id": "...", "private_key": "...", "client_email": "..." }'
                        value={gplayServiceAccountJson}
                        onChange={(e) => setGplayServiceAccountJson(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 font-mono text-[11px] focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>

              <p className="flex items-start gap-2 text-sm text-slate-400 leading-relaxed">
                <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0 text-emerald-400" />
                {t('VoCus bu bağlantıyla yalnızca yorumları okur. Uygulama yükleyemez, gelir raporlarınıza veya kaynak kodunuza erişemez.')}
              </p>
            </div>
          )}

          {/* Store API connection test: nothing to test for public store pages */}
          {sourceMode !== 'scraper' && (
          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-4">
            <div className="text-xs">
              {storeApiTestStatus && (
                <span className={storeApiTestStatus.startsWith('✓') ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                  {storeApiTestStatus}
                </span>
              )}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleTestStoreApi}
              disabled={testingStoreApi}
              className="text-xs border-emerald-500/30 text-emerald-300 hover:bg-emerald-950/40 shrink-0 cursor-pointer"
            >
              {testingStoreApi ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  {t('Deneniyor…')}
                </>
              ) : (
                <>
                  <Activity className="w-3.5 h-3.5 mr-1.5 text-emerald-400" />
                  {t('Yorum çekmeyi dene')}
                </>
              )}
            </Button>
          </div>
          )}
        </Card>


        {/* Section 4: Slack, Discord & MS Teams Real-Time Alerting */}
        <Card className="border-slate-800 bg-slate-900/60 p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Bell className="w-4 h-4 text-rose-400" />
              <span>{t('Slack, Discord ve Teams bildirimleri')}</span>
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={webhookEnabled}
                onChange={(e) => setWebhookEnabled(e.target.checked)}
                className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 bg-slate-950 border-slate-800"
              />
              <span className="text-xs text-slate-300 font-semibold">{t('Bildirimleri aç')}</span>
            </label>
          </div>

          <p className="text-xs text-slate-400">
            {t('Acil bir yorum geldiğinde ekibinizin Slack, Discord veya Microsoft Teams kanalına mesaj gider.')}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="md:col-span-2">
              <label className="block text-slate-400 font-semibold mb-1">{t('Bildirim adresi (webhook)')}</label>
              <input
                type="url"
                placeholder="https://hooks.slack.com/…"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                disabled={!webhookEnabled}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 disabled:opacity-50 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-slate-400 font-semibold mb-1">{t('Hangi yorumlarda?')}</label>
              <select
                value={webhookMinUrgency}
                onChange={(e) => setWebhookMinUrgency(Number(e.target.value))}
                disabled={!webhookEnabled}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value={5}>{t('Yalnızca kritik yorumlar')}</option>
                <option value={4}>{t('Kritik ve yüksek')}</option>
                <option value={3}>{t('Orta ve üstü')}</option>
              </select>
            </div>
          </div>

          {/* Test Alert Button */}
          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleTestWebhook}
                disabled={!webhookEnabled || !webhookUrl || testingWebhook}
                className="text-xs font-semibold flex items-center gap-1.5"
              >
                <Send className="w-3 h-3 text-indigo-400" />
                <span>{testingWebhook ? t('Gönderiliyor…') : t('Deneme bildirimi gönder')}</span>
              </Button>
              {webhookTestStatus && (
                <span className={`text-xs font-medium ${webhookTestStatus.startsWith('✓') ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {webhookTestStatus}
                </span>
              )}
            </div>
          </div>
        </Card>

        {/* Section 5: Real-Time Store Webhook Poller (Automatic Ingestion) */}
        <Card className="border-slate-800 bg-slate-900/60 p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Radio className="w-4 h-4 text-emerald-400" />
              <span>{t('Yorum çekme')}</span>
            </div>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">
            {t('VoCus açıkken yeni yorumlar kendiliğinden çekilir ve AI ile incelenir.')}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <label htmlFor="fetch-frequency" className="block text-slate-400 font-semibold mb-1">{t('Ne sıklıkla çekilsin?')}</label>
              <select
                id="fetch-frequency"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as typeof frequency)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="every_6h">{t('6 saatte bir')}</option>
                <option value="daily">{t('Günde bir')}</option>
                <option value="manual">{t('Yalnızca ben istediğimde')}</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-400 font-semibold mb-1">{t('Geriye dönük gün sayısı')}</label>
              <select
                value={ingestionDays}
                onChange={(e) => setIngestionDays(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value={7}>{t('Son 7 gün')}</option>
                <option value={14}>{t('Son 14 gün')}</option>
                <option value={30}>{t('Son 30 gün')}</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-400 font-semibold mb-1">{t('Bir seferde en çok')}</label>
              <select
                value={ingestionCount}
                onChange={(e) => setIngestionCount(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value={20}>{t('20 yorum')}</option>
                <option value={30}>{t('30 yorum')}</option>
                <option value={50}>{t('50 yorum')}</option>
              </select>
            </div>
          </div>

          {/* Test & Trigger Now row */}
          <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleTriggerPollNow}
                disabled={isTriggeringPoll}
                className="text-xs font-semibold flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${isTriggeringPoll ? 'animate-spin' : ''}`} />
                <span>{isTriggeringPoll ? t('Yorumlar çekiliyor…') : t('Şimdi çek')}</span>
              </Button>

              {pollStatusMsg && (
                <span className={`text-xs font-medium ${pollStatusMsg.startsWith('✓') ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {pollStatusMsg}
                </span>
              )}
            </div>

            {project?.ingestion?.lastPolledAt && (
              <div className="text-[11px] text-slate-400 flex items-center gap-1.5 font-mono">
                <Activity className="w-3.5 h-3.5 text-emerald-400" />
                <span>{t('Son çekim:')} {new Date(project.ingestion.lastPolledAt).toLocaleString(locale(), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</span>
                {project.ingestion.lastDetectedNewCount !== undefined && (
                  <span className="text-slate-500">({t('{0} yeni)', project.ingestion.lastDetectedNewCount)}</span>
                )}
              </div>
            )}
          </div>
        </Card>

        {/* Section: Danger Zone */}
        <Card className="border-rose-900/40 bg-rose-950/10 p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-rose-900/30 pb-3">
            <div className="flex items-center gap-2 text-sm font-bold text-rose-300">
              <AlertTriangle className="w-4 h-4 text-rose-400" />
              <span>{t('Silme')}</span>
            </div>
            {resetSuccessMsg && (
              <span className="text-xs font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-lg">
                ✓ {resetSuccessMsg}
              </span>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h4 className="text-sm font-semibold text-white">{t('Bütün yorumları ve analizleri sil')}</h4>
              <p className="text-xs text-slate-400 mt-1 max-w-xl">
                {t('Çekilen yorumlar, durumları ve analizleri kalıcı olarak silinir. Ayarlarınız kalır.')}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowResetDialog(true)}
              disabled={resettingReviews}
              className="border-rose-900/60 bg-rose-950/30 text-rose-300 hover:bg-rose-900/50 hover:text-rose-100 flex items-center gap-2 text-xs font-bold shrink-0 cursor-pointer"
            >
              <Trash2 className={`w-3.5 h-3.5 text-rose-400 ${resettingReviews ? 'animate-spin' : ''}`} />
              <span>{resettingReviews ? t('Siliniyor…') : t('Bütün yorumları sil')}</span>
            </Button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-rose-900/30">
            <div>
              <h4 className="text-sm font-semibold text-white">{t('Uygulamayı kaldır')}</h4>
              <p className="text-xs text-slate-400 mt-1 max-w-xl">
                {t('Uygulama listenizden çıkar. Yorumları, raporları, fikirleri ve sohbetleri kalıcı olarak silinir.')}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDeleteDialogOpen(true)}
              className="border-rose-900/60 bg-rose-950/30 text-rose-300 hover:bg-rose-900/50 hover:text-rose-100 flex items-center gap-2 text-xs font-bold shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-400" />
              <span>{t('Uygulamayı kaldır')}</span>
            </Button>
          </div>
        </Card>
      </form>

      {showResetDialog && (
        <ConfirmDeleteDialog
          title={t('Bütün yorumlar silinsin mi?')}
          description={t('{0} için çekilen yorumlar, durumları ve analizleri silinir. Ayarlarınız kalır. Bu işlem geri alınamaz.', project?.name)}
          confirmLabel={t('Yorumları sil')}
          busy={resettingReviews}
          onClose={() => setShowResetDialog(false)}
          onConfirm={handleResetReviews}
        />
      )}
      {deleteDialogOpen && (
        <ConfirmDeleteDialog
          title={t('{0} kaldırılsın mı?', project?.name)}
          description={t('Yorumları, raporları, kaydettiğiniz fikirler ve Müşteri Lab geçmişi de silinir. Mağazadaki uygulamanız etkilenmez. Bu işlem geri alınamaz.')}
          confirmLabel={t('Kaldır')}
          busy={deletingApp}
          onClose={() => setDeleteDialogOpen(false)}
          onConfirm={handleDeleteApp}
        />
      )}
    </div>
  );
}
