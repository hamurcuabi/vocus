'use client';

import React, { useCallback, useState, useEffect, useMemo } from 'react';
import { useParams } from 'next/navigation';
import { PageHeader } from '@/components/shell/page-header';
import {
  History,
  Users,
  Sparkles,
  Play,
  RotateCcw,
  Copy,
  Check,
  AlertTriangle,
  MessageSquare,
  ThumbsUp,
  ThumbsDown,
  Info,
  Loader2,
  CheckCircle2,
  UserPlus,
  Filter
} from 'lucide-react';
import { Card } from '@/components/ui/primitives';
import { useToast } from '@/components/toast-provider';
import { CustomerPersona } from '@/lib/customer-personas';
import { FocusGroupSimulationReport } from '@/lib/simulation-engine';
import { PersonaChatModal } from '@/components/persona-chat-modal';
import { CreatePersonaModal } from '@/components/create-persona-modal';
import { PersonaFigure, type PersonaMood } from '@/components/persona/persona-figure';
import { PersonaProfileModal } from '@/components/persona/persona-profile-modal';
import { LabHistoryList } from '@/components/persona/lab-history';
import { SimulationStage } from '@/components/persona/simulation-stage';
import type { SavedChat, SavedSimulation } from '@/lib/lab-history';
import { topicFromReport, type ChatTopic } from '@/lib/chat-topic';
import type { InterpretedIdea } from '@/lib/idea-interpreter';
import { percent, t } from '@/lib/i18n';

type Verdict = FocusGroupSimulationReport['personaResults'][number]['verdict'];

const VERDICTS: Record<Verdict, { label: string; mood: PersonaMood; tone: string }> = {
  VERY_POSITIVE: { get label() { return t('Çok olumlu'); }, mood: 'happy', tone: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  POSITIVE: { get label() { return t('Olumlu'); }, mood: 'happy', tone: 'bg-teal-500/20 text-teal-300 border-teal-500/40' },
  NEUTRAL: { get label() { return t('Kararsız'); }, mood: 'neutral', tone: 'bg-blue-500/20 text-blue-300 border-blue-500/40' },
  NEGATIVE: { get label() { return t('Olumsuz'); }, mood: 'angry', tone: 'bg-orange-500/20 text-orange-300 border-orange-500/40' },
  HIGH_CHURN_RISK: { get label() { return t('Bırakabilir'); }, mood: 'angry', tone: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
};

const CHURN_LABEL: Record<FocusGroupSimulationReport['churnRiskLevel'], string> = {
  get LOW() { return t('Düşük'); },
  get MEDIUM() { return t('Orta'); },
  get HIGH() { return t('Yüksek'); },
  get CRITICAL() { return t('Kritik'); },
};

const CATEGORY_NAMES: Record<string, { label: string; icon: string }> = {
  ALL: { get label() { return t('Tümü'); }, icon: '👥' },
  GENZ_DIGITAL: { get label() { return t('Genç & Dijital'); }, icon: '🎮' },
  BUSINESS_FREELANCE: { label: 'Esnaf & Ticari', icon: '🏪' },
  FAMILY_TRADITIONAL: { label: 'Aile & Geleneksel', icon: '🛡️' },
  INVESTMENT_POWER: { get label() { return t('Yatırımcı'); }, icon: '⚡' },
  CHURN_SENSITIVE: { get label() { return t('Ayrılmaya yakın'); }, icon: '🚨' },
  SHOPPING_LIFESTYLE: { get label() { return t('E-Ticaret & Yaşam'); }, icon: '🛍️' },
  GLOBAL_TRAVEL: { get label() { return t('Seyahat & Küresel'); }, icon: '✈️' }
};

const PRESET_SCENARIOS = [
  {
    get title() { return t('Para Transferlerine 10 Adetten Sonra 2.5 TL İşlem Ücreti'); },
    get description() { return t('Aylık ilk 10 ücretsiz FAST/EFT transferinden sonra her ek işlem için 2.5 TL masraf kesilecek. Ancak tüm oyun ödemelerinde para iadesi %15 yerine %20 yapılacak.'); },
    get tag() { return t('Fiyatlandırma & Ücret'); }
  },
  {
    get title() { return t('Zorunlu NFC Kimlik Doğrulama ve Biyometrik Onay'); },
    get description() { return t('Dolandırıcılığı önlemek için hesap güvenliği seviyesi artırılacak; her yeni cihaz girişinde ve 5.000 TL üzeri transferlerde yeni kimlik kartının NFC ile okutulması zorunlu tutulacak.'); },
    get tag() { return t('Güvenlik & Regülasyon'); }
  },
  {
    get title() { return t('Gen-Z Gaming & Dijital Abonelikler VIP Cashback Paketi'); },
    get description() { return t('Steam, Epic Games, Spotify, Netflix ve YouTube Premium aboneliklerinde koşulsuz %25 anında nakit iade sağlayan gençlik kulübü özelliği.'); },
    get tag() { return t('Büyüme & Sadakat'); }
  },
  {
    get title() { return t('Canlı Borsa, Kripto ve Altın Yatırım Ekranı'); },
    get description() { return t('Bireysel yatırımcılar için anlık fiyat grafikleri, 7/24 döviz/altın arbitrajı ve hisse senedi alım-satım özelliği arayüze entegre edilecek.'); },
    get tag() { return t('Yeni Ürün & Yatırım'); }
  }
];

export default function CustomerSimulatorPage() {
  const params = useParams();
  const projectId = params.id as string;
  const { showSuccess, showError } = useToast();

  const [activeTab, setActiveTab] = useState<'simulator' | 'personas' | 'history'>('simulator');
  const [personas, setPersonas] = useState<CustomerPersona[]>([]);
  const [loadingPersonas, setLoadingPersonas] = useState(true);
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  // Simulation Form State
  const [ideaText, setIdeaText] = useState('');
  const [idea, setIdea] = useState<InterpretedIdea | null>(null);
  const [profilePersona, setProfilePersona] = useState<CustomerPersona | null>(null);
  const [selectedPersonaIds, setSelectedPersonaIds] = useState<string[]>([]);
  const [isSimulating, setIsSimulating] = useState(false);
  const [simulationReport, setSimulationReport] = useState<FocusGroupSimulationReport | null>(null);
  const [copied, setCopied] = useState(false);

  // Modals State
  const [savedChat, setSavedChat] = useState<SavedChat | null>(null);
  const [chatTopic, setChatTopic] = useState<ChatTopic | null>(null);
  const [interviewPersona, setInterviewPersona] = useState<CustomerPersona | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Fetch personas
  const loadPersonas = async () => {
    try {
      setLoadingPersonas(true);
      const res = await fetch(`/api/projects/${projectId}/personas`);
      const data = await res.json();
      if (data.success && data.personas) {
        setPersonas(data.personas);
        setSelectedPersonaIds(data.personas.map((p: CustomerPersona) => p.id));
      }
    } catch (err: any) {
      console.error('Failed to load personas:', err);
    } finally {
      setLoadingPersonas(false);
    }
  };

  useEffect(() => {
    loadPersonas().then(() => {
      // Coming from Özellik Lab: the idea is already written, the user only has to press the button.
      const url = new URL(window.location.href);
      const idea = url.searchParams.get('idea');
      if (!idea) return;
      setIdeaText(idea.slice(0, 2000));
      url.searchParams.delete('idea');
      window.history.replaceState(null, '', url);
    });
  }, [projectId]);

  // Recalibrate with latest reviews
  const handleRecalibrate = async () => {
    try {
      setIsCalibrating(true);
      const res = await fetch(`/api/projects/${projectId}/personas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'recalibrate' })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setPersonas(data.personas);
        showSuccess(t('Karakterler güncellendi'), data.message || t('Son yorumlara göre güncellendi.'));
      } else {
        showError(t('Hata'), data.error || t('Güncellenemedi.'));
      }
    } catch (err: any) {
      showError(t('Bağlantı Hatası'), err.message);
    } finally {
      setIsCalibrating(false);
    }
  };

  // AI Discover New Personas
  const handleDiscoverNewPersonas = async () => {
    try {
      setIsDiscovering(true);
      const res = await fetch(`/api/projects/${projectId}/personas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'discover' })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setPersonas(data.personas);
        setSelectedPersonaIds(data.personas.map((p: CustomerPersona) => p.id));
        showSuccess(t('Yeni karakterler eklendi'), data.message || t('Yorumlardan yeni karakterler bulundu.'));
      } else {
        showError(t('Hata'), data.error || t('Yeni karakter bulunamadı.'));
      }
    } catch (err: any) {
      showError(t('Bağlantı Hatası'), err.message);
    } finally {
      setIsDiscovering(false);
    }
  };

  // Reset to default 14
  const handleResetPersonas = async () => {
    if (!confirm(t('Eklediğiniz karakterler silinip başlangıç kadrosuna dönülsün mü?'))) return;
    try {
      setLoadingPersonas(true);
      const res = await fetch(`/api/projects/${projectId}/personas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset' })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setPersonas(data.personas);
        setSelectedPersonaIds(data.personas.map((p: CustomerPersona) => p.id));
        showSuccess(t('Sıfırlandı'), data.message);
      }
    } catch (err: any) {
      showError(t('Hata'), err.message);
    } finally {
      setLoadingPersonas(false);
    }
  };

  // Filtered personas by category
  const filteredPersonas = useMemo(() => {
    if (categoryFilter === 'ALL') return personas;
    return personas.filter(p => p.categoryGroup === categoryFilter);
  }, [personas, categoryFilter]);

  const stagePersonas = useMemo(() => personas.filter((p) => selectedPersonaIds.includes(p.id)), [personas, selectedPersonaIds]);
  const closeProfile = useCallback(() => setProfilePersona(null), []);

  // Run Simulation
  const handleRunSimulation = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!ideaText.trim() || selectedPersonaIds.length === 0) return;

    try {
      setIsSimulating(true);
      setIdea(null);
      setSimulationReport(null);

      // First let the AI tidy up what was typed, then show that version to the personas.
      const ideaRes = await fetch(`/api/projects/${projectId}/simulator/interpret`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: ideaText })
      });
      const ideaData = await ideaRes.json();
      if (!ideaRes.ok || !ideaData.success) throw new Error(ideaData.error || t('Fikir okunamadı.'));
      const interpreted: InterpretedIdea = ideaData.idea;
      setIdea(interpreted);
      if (interpreted.question) return;

      const res = await fetch(`/api/projects/${projectId}/simulator`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          proposalTitle: interpreted.title,
          proposalDetails: interpreted.details,
          ideaText: ideaText.trim(),
          assumptions: interpreted.assumptions,
          selectedPersonaIds
        })
      });

      const data = await res.json();
      if (res.ok && data.success && data.report) {
        setSimulationReport(data.report);
        if (data.saved) showSuccess(t('Simülasyon tamamlandı'), t('Sonuç Geçmiş sekmesine kaydedildi.'));
        else showError(t('Geçmişe kaydedilemedi'), t('Sonuç aşağıda, ama sayfayı yenilerseniz kaybolur.'));
      } else {
        showError(t('Sonuç alınamadı'), data.error || t('Yeniden deneyin.'));
      }
    } catch (err: any) {
      showError(t('Hata'), err.message);
    } finally {
      setIsSimulating(false);
    }
  };

  // While a result is on screen the persona already knows the idea and what they said about it.
  const startChat = (persona: CustomerPersona) => {
    setChatTopic(activeTab === 'simulator' ? topicFromReport(simulationReport, persona.id) : null);
    setInterviewPersona(persona);
  };

  const openSavedSimulation = (saved: SavedSimulation) => {
    setIdeaText(saved.ideaText);
    setIdea({ title: saved.report.proposalTitle, details: saved.report.proposalDetails, assumptions: saved.assumptions });
    setSimulationReport(saved.report);
    setActiveTab('simulator');
    requestAnimationFrame(() => document.getElementById('simulation-report')?.scrollIntoView({ block: 'start' }));
  };

  const applyPreset = (preset: typeof PRESET_SCENARIOS[0]) => {
    setIdeaText(preset.description);
    setIdea(null);
  };

  // Quick selection helpers
  const handleSelectAll = () => setSelectedPersonaIds(personas.map(p => p.id));
  const handleClearSelection = () => setSelectedPersonaIds([]);
  const handleSelectRiskOnly = () => {
    const riskIds = personas.filter(p => p.categoryGroup === 'CHURN_SENSITIVE' || p.categoryGroup === 'BUSINESS_FREELANCE').map(p => p.id);
    setSelectedPersonaIds(riskIds);
  };
  const handleSelectGenZOnly = () => {
    const genzIds = personas.filter(p => p.categoryGroup === 'GENZ_DIGITAL' || p.categoryGroup === 'SHOPPING_LIFESTYLE').map(p => p.id);
    setSelectedPersonaIds(genzIds);
  };

  const handleCopyReport = () => {
    if (!simulationReport) return;
    const { proposalTitle, overallScore, acceptanceRatePct, churnRiskLevel, executiveSummary, personaResults, unintendedConsequences, pmActionableAdvice } = simulationReport;

    const markdown = t('# VoCus Müşteri Lab sonucu\n## Fikir: {0}\n\n- **Genel Kabul Oranı:** %{1}\n- **Tahmini Memnuniyet Puanı:** {2} / 5.0 ({3}{4}★)\n- **Ayrılma Riski:** {5}\n- **En çok tepki gösterenler:** {6}\n\n### Özet\n{7}\n\n### Kim ne dedi? ({8} kişi)\n{9}\n\n### Gözden kaçabilecek riskler\n{10}\n\n### Ne yapmalı?\n{11}\n', proposalTitle, acceptanceRatePct, overallScore, simulationReport.projectedRatingDelta > 0 ? '+' : '', simulationReport.projectedRatingDelta, CHURN_LABEL[churnRiskLevel] ?? churnRiskLevel, simulationReport.highestRiskSegment, executiveSummary, personaResults.length, personaResults.map(p => t('#### {0} {1} ({2}) - {3}★ [{4}]\n> "{5}"\n- **Beğendiği Noktalar:** {6}\n- **Tepki Gösterdiği Noktalar:** {7}\n- **Ayrılma riski:** %{8}\n- **Şartı / Talebi:** {9}\n', p.personaAvatar, p.personaName, p.segmentTitle, p.sentimentScore, VERDICTS[p.verdict]?.label ?? p.verdict, p.reactionQuote, p.pros.join(', '), p.cons.join(', '), p.churnProbabilityPct, p.conditionalDemand)).join('\n'), unintendedConsequences.map((c, i) => `${i + 1}. ${c}`).join('\n'), pmActionableAdvice.map((a, i) => `${i + 1}. ${a}`).join('\n'));

    navigator.clipboard.writeText(markdown);
    setCopied(true);
    showSuccess(t('Kopyalandı'), t('Rapor panoya kopyalandı.'));
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="space-y-8 pb-12">
      <PageHeader
        title={<span className="inline-flex items-center gap-2">{t('Müşteri Lab')} <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-300 align-middle">Beta</span></span>}
        description={t('Yeni bir özelliği, ücret ya da tasarım değişikliğini yayına almadan önce sanal müşterilere sorun.')}
      />

      {/* Top Header Hero */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/60 backdrop-blur-xl p-5 sm:p-6 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-white">{t('{0} sanal müşteri', personas.length)}</h2>
            <p className="text-xs text-slate-400">{t('Farklı kullanıcı tiplerini canlandıran kurgusal karakterler. Aklınızdaki fikri yazın, her birinin tepkisini görün.')}</p>
          </div>

          {/* Right Action Tools */}
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            {/* AI Discover Button */}
            <button
              onClick={handleDiscoverNewPersonas}
              disabled={isDiscovering || isCalibrating}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 text-purple-300 transition-all cursor-pointer shadow-sm disabled:opacity-50"
              title={t('Yorumlarda öne çıkan ama listede olmayan kullanıcı tiplerini bulur')}
            >
              <Sparkles className={`w-3.5 h-3.5 text-purple-400 ${isDiscovering ? 'animate-spin' : ''}`} />
              <span>{isDiscovering ? t('Yorumlar okunuyor…') : t('Yorumlardan karakter bul')}</span>
            </button>

            {/* Custom Create Button */}
            <button
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 transition-all cursor-pointer shadow-sm"
              title={t('Kendi karakterinizi oluşturun')}
            >
              <UserPlus className="w-3.5 h-3.5 text-amber-400" />
              <span>{t('Karakter ekle')}</span>
            </button>

            {/* Recalibrate Button */}
            <button
              onClick={handleRecalibrate}
              disabled={isCalibrating || isDiscovering}
              className="p-2 rounded-xl text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-all cursor-pointer shrink-0"
              title={t('Karakterleri son yorumlara göre günceller')}
            >
              <RotateCcw className={`w-4 h-4 text-emerald-400 ${isCalibrating ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Tab Switcher & Category Filter Strip */}
        <div className="mt-5 pt-4 border-t border-slate-800/80 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setActiveTab('simulator')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                activeTab === 'simulator'
                  ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                  : 'bg-slate-950/80 border border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>{t('Simülasyon')}</span>
            </button>
            <button
              onClick={() => setActiveTab('personas')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                activeTab === 'personas'
                  ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                  : 'bg-slate-950/80 border border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>{t('Karakterler (')}{personas.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                activeTab === 'history'
                  ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                  : 'bg-slate-950/80 border border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <History className="w-4 h-4" />
              <span>{t('Geçmiş')}</span>
            </button>
          </div>

          <div className="text-xs text-slate-400 flex items-center gap-2 font-mono">
            <span>{selectedPersonaIds.length} / {t('{0} kişi seçili', personas.length)}</span>
          </div>
        </div>
      </div>

      {/* Category filter (persona list only) */}
      {activeTab === 'personas' && (
      <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1">
        <span className="text-xs font-semibold text-slate-500 flex items-center gap-1 shrink-0 mr-1">
          <Filter className="w-3.5 h-3.5" /> {t('Kategori:')}
        </span>
        {Object.entries(CATEGORY_NAMES).map(([key, cat]) => {
          const count = key === 'ALL' ? personas.length : personas.filter(p => p.categoryGroup === key).length;
          const isActive = categoryFilter === key;
          return (
            <button
              key={key}
              onClick={() => setCategoryFilter(key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-slate-100 text-slate-950 font-bold shadow'
                  : 'bg-slate-900/80 border border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <span>{cat.icon}</span>
              <span>{cat.label}</span>
              <span className="text-[10px] opacity-75 font-mono">({count})</span>
            </button>
          );
        })}
      </div>
      )}

      {/* TAB 1: SIMULATOR */}
      {activeTab === 'simulator' && (
        <div className="space-y-8">
          
          <Card className="p-5 sm:p-6 border-slate-800 bg-slate-900/70">
            <form onSubmit={handleRunSimulation} className="space-y-5">
              <div className="space-y-2">
                <label htmlFor="idea" className="block text-base font-semibold text-white">
                  {t('Neyi denemek istiyorsunuz?')}
                </label>
                <textarea
                  id="idea"
                  rows={4}
                  maxLength={2000}
                  value={ideaText}
                  disabled={isSimulating}
                  onChange={(e) => setIdeaText(e.target.value)}
                  placeholder={t('Birkaç cümleyle, aklınıza geldiği gibi yazın. Örn: ayda 10 transferden sonra 2,5 TL ücret alsak ama oyun ödemelerinde iadeyi artırsak nasıl olur')}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-4 text-base text-slate-100 leading-relaxed placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-60"
                />
                {idea?.question && (
                  <p role="alert" className="text-sm text-amber-300">
                    {t('Tam anlayamadım.')} {idea.question}
                  </p>
                )}
                <div className="flex flex-col-reverse sm:flex-row sm:items-start justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm text-slate-500">{t('Örnekler:')}</span>
                    {PRESET_SCENARIOS.map((preset) => (
                      <button
                        key={preset.tag}
                        type="button"
                        title={preset.title}
                        disabled={isSimulating}
                        onClick={() => applyPreset(preset)}
                        className="px-3 py-1.5 rounded-full text-sm text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700"
                      >
                        {preset.tag}
                      </button>
                    ))}
                  </div>
                  <button
                    type="submit"
                    disabled={isSimulating || !ideaText.trim() || selectedPersonaIds.length === 0}
                    className="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSimulating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                    {isSimulating ? t('Değerlendiriliyor…') : t('{0} kişiye sor', selectedPersonaIds.length)}
                  </button>
                </div>
              </div>

              {/* Persona Selection Matrix */}
              <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
                <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
                  <span className="font-semibold text-slate-300">
                    {t('Kimlere soralım? (')}{selectedPersonaIds.length} / {personas.length})
                  </span>

                  {/* Fast selection buttons */}
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={handleSelectAll}
                      className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                    >
                      {t('Tümünü Seç (')}{personas.length})
                    </button>
                    <button
                      type="button"
                      onClick={handleSelectRiskOnly}
                      className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 cursor-pointer"
                    >
                      {t('Ayrılmaya yakın')}
                    </button>
                    <button
                      type="button"
                      onClick={handleSelectGenZOnly}
                      className="px-2 py-0.5 rounded bg-violet-500/20 text-violet-300 border border-violet-500/30 cursor-pointer"
                    >
                      {t('Genç & Dijital')}
                    </button>
                    <button
                      type="button"
                      onClick={handleClearSelection}
                      className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 cursor-pointer"
                    >
                      {t('Temizle')}
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-500">{t('Karaktere tıklayınca profili açılır, isme tıklayınca gruba eklenir veya çıkar.')}</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                  {personas.map((p) => {
                    const isSelected = selectedPersonaIds.includes(p.id);
                    return (
                      <div
                        key={p.id}
                        className={`flex items-center gap-1 rounded-xl border p-1.5 transition-colors ${
                          isSelected ? 'border-emerald-500/60 bg-emerald-500/10' : 'border-slate-800 bg-slate-900 opacity-70 hover:opacity-100'
                        }`}
                      >
                        <button type="button" onClick={() => setProfilePersona(p)} aria-label={t('{0} profilini aç', p.name)} className="shrink-0 rounded-lg hover:ring-2 ring-emerald-500">
                          <PersonaFigure persona={p} crop="face" className="w-11 h-11 rounded-lg" />
                        </button>
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => setSelectedPersonaIds((ids) => (isSelected ? ids.filter((id) => id !== p.id) : [...ids, p.id]))}
                          className="flex-1 min-w-0 flex items-center gap-2 text-left px-1.5 py-1"
                        >
                          <span className="flex-1 min-w-0">
                            <span className="block text-sm font-medium text-slate-100 truncate">{p.name}</span>
                            <span className="block text-xs text-slate-500 truncate">{p.segmentTitle}</span>
                          </span>
                          {isSelected && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </form>
          </Card>

          {isSimulating && (
            <SimulationStage personas={stagePersonas} title={idea?.title || undefined} onOpenProfile={setProfilePersona} />
          )}

          {/* SIMULATION RESULTS VIEW */}
          {simulationReport && (
            <div id="simulation-report" className="space-y-6 scroll-mt-24 animate-in fade-in duration-300">
              
              {/* Header & Copy Button */}
              <div className="flex items-center justify-between flex-wrap gap-3 pb-2 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-400" />
                  <h2 className="text-lg font-bold text-white">
                    {t('Sonuç:')} {t('{0} kişinin tepkisi', simulationReport.personaResults.length)}
                  </h2>
                </div>
                <button
                  onClick={handleCopyReport}
                  className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-all cursor-pointer shadow-sm"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
                  <span>{copied ? t('Kopyalandı!') : t('Raporu kopyala')}</span>
                </button>
              </div>

              {/* What was actually shown to the personas */}
              <Card className="p-5 border-slate-800 bg-slate-900/60">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="text-xs text-slate-500">{t('Fikrinizi böyle anladım')}</div>
                    <h3 className="text-base font-semibold text-white">{simulationReport.proposalTitle}</h3>
                    <p className="text-sm text-slate-300 leading-relaxed">{simulationReport.proposalDetails}</p>
                    {idea?.assumptions.length ? (
                      <p className="text-sm text-slate-400 pt-1">{t('Varsaydıklarım:')} {idea.assumptions.join(' · ')}</p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIdeaText(simulationReport.proposalDetails);
                      document.getElementById('idea')?.focus();
                    }}
                    className="shrink-0 h-9 px-3 rounded-lg text-sm text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700"
                  >
                    {t('Düzelt')}
                  </button>
                </div>
              </Card>

              {/* Overall KPI Gauge Bar */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card className="p-4 border-slate-800 bg-slate-900/60">
                  <div className="text-xs text-slate-400">{t('Genel Kabul Oranı')}</div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                    {percent(simulationReport.acceptanceRatePct)}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-2">
                    {simulationReport.acceptanceRatePct >= 60 ? t('Olumlu karşılama') : t('Ciddi direnç bekleniyor')}
                  </div>
                </Card>

                <Card className="p-4 border-slate-800 bg-slate-900/60">
                  <div className="text-xs text-slate-400">{t('Tahmini Puan Etkisi')}</div>
                  <div className="text-2xl sm:text-3xl font-extrabold flex items-baseline gap-1 mt-1">
                    <span className={simulationReport.projectedRatingDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                      {simulationReport.projectedRatingDelta > 0 ? '+' : ''}{simulationReport.projectedRatingDelta}★
                    </span>
                    <span className="text-xs text-slate-400 font-normal">({simulationReport.overallScore}/5.0)</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-2">
                    {t('Mağaza puanına tahmini etkisi')}
                  </div>
                </Card>

                <Card className="p-4 border-slate-800 bg-slate-900/60">
                  <div className="text-xs text-slate-400">{t('Ayrılma riski')}</div>
                  <div className="text-2xl sm:text-3xl font-extrabold mt-1">
                    <span className={
                      simulationReport.churnRiskLevel === 'CRITICAL' ? 'text-rose-400' :
                      simulationReport.churnRiskLevel === 'HIGH' ? 'text-orange-400' :
                      simulationReport.churnRiskLevel === 'MEDIUM' ? 'text-amber-400' : 'text-emerald-400'
                    }>
                      {CHURN_LABEL[simulationReport.churnRiskLevel] ?? simulationReport.churnRiskLevel}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-2">
                    {t('Uygulamayı bırakma ihtimali')}
                  </div>
                </Card>

                <Card className="p-4 border-slate-800 bg-slate-900/60">
                  <div className="text-xs text-slate-400">{t('En çok tepki gösterenler')}</div>
                  <div className="text-sm sm:text-base font-bold text-rose-300 mt-1">
                    {simulationReport.highestRiskSegment}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-2">
                    {t('Şikayetin en çok geleceği grup')}
                  </div>
                </Card>
              </div>

              {/* Executive Summary Box */}
              <Card className="p-4 sm:p-5 border-amber-500/30 bg-gradient-to-r from-amber-500/10 to-orange-950/20">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400 mb-1.5">
                  <Info className="w-4 h-4" />
                  {t('Özet')}
                </div>
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed font-medium">
                  {simulationReport.executiveSummary}
                </p>
              </Card>

              {/* PERSONA REACTIONS (SPEECH BUBBLES & CARDS) */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Users className="w-4 h-4 text-amber-400" />
                    {t('Kim ne dedi?')}
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {simulationReport.personaResults.map(res => {
                    const matchedPersona = personas.find(p => p.id === res.personaId);
                    return (
                      <Card
                        key={res.personaId}
                        className="p-4 sm:p-5 border-slate-800 bg-slate-900/80 shadow-md flex flex-col justify-between space-y-3.5 hover:border-slate-700 transition-all"
                      >
                        <div className="space-y-3">
                          {/* Top: Persona info & Verdict */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              {matchedPersona ? (
                                <button type="button" onClick={() => setProfilePersona(matchedPersona)} aria-label={t('{0} profilini aç', res.personaName)} className="shrink-0 rounded-xl hover:ring-2 ring-emerald-500">
                                  <PersonaFigure persona={matchedPersona} crop="face" mood={VERDICTS[res.verdict]?.mood} className="w-14 h-14 rounded-xl" />
                                </button>
                              ) : (
                                <span className="text-2xl shrink-0">{res.personaAvatar}</span>
                              )}
                              <div>
                                <h4 className="font-bold text-white text-sm">{res.personaName}</h4>
                                <span className="text-[11px] text-slate-400 line-clamp-1">{res.segmentTitle}</span>
                              </div>
                            </div>

                            <div className="flex flex-col items-end gap-1 shrink-0">
                              <span className="text-xs font-bold text-amber-400 font-mono">
                                {res.sentimentScore} / 5★
                              </span>
                              <span className={`text-xs font-medium px-2 py-0.5 rounded-full border whitespace-nowrap ${VERDICTS[res.verdict]?.tone ?? ''}`}>
                                {VERDICTS[res.verdict]?.label ?? res.verdict}
                              </span>
                            </div>
                          </div>

                          {/* Speech bubble */}
                          <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 text-xs text-slate-200 italic leading-relaxed">
                            &ldquo;{res.reactionQuote}&rdquo;
                          </div>

                          {/* Churn Risk Bar */}
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[10px]">
                              <span className="text-slate-400">{t('Ayrılma riski')}</span>
                              <span className={`font-bold font-mono ${
                                res.churnProbabilityPct > 60 ? 'text-rose-400' :
                                res.churnProbabilityPct > 30 ? 'text-amber-400' : 'text-emerald-400'
                              }`}>
                                {percent(res.churnProbabilityPct)}
                              </span>
                            </div>
                            <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                              <div
                                className={`h-1.5 rounded-full ${
                                  res.churnProbabilityPct > 60 ? 'bg-rose-500' :
                                  res.churnProbabilityPct > 30 ? 'bg-amber-400' : 'bg-emerald-500'
                                }`}
                                style={{ width: `${res.churnProbabilityPct}%` }}
                              />
                            </div>
                          </div>

                          {/* Pros & Cons */}
                          <div className="grid grid-cols-2 gap-1.5 text-[10px] pt-1">
                            <div className="p-2 rounded-lg bg-emerald-950/20 border border-emerald-500/20 space-y-0.5">
                              <span className="text-emerald-400 font-bold block flex items-center gap-1">
                                <ThumbsUp className="w-2.5 h-2.5" /> {t('Beğendiği:')}
                              </span>
                              <span className="text-slate-300">{res.pros.join(', ')}</span>
                            </div>

                            <div className="p-2 rounded-lg bg-rose-950/20 border border-rose-500/20 space-y-0.5">
                              <span className="text-rose-400 font-bold block flex items-center gap-1">
                                <ThumbsDown className="w-2.5 h-2.5" /> {t('Çekincesi:')}
                              </span>
                              <span className="text-slate-300">{res.cons.join(', ')}</span>
                            </div>
                          </div>

                          {/* Conditional demand */}
                          <div className="text-[10px] text-slate-300 bg-slate-950/50 p-2 rounded-lg border border-slate-800/80">
                            <strong className="text-amber-400">{t('Şartı:')}</strong> {res.conditionalDemand}
                          </div>
                        </div>

                        {/* 1-on-1 Interview Button */}
                        <button
                          type="button"
                          onClick={() => {
                            if (matchedPersona) startChat(matchedPersona);
                          }}
                          className="w-full py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white border border-slate-700 text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5 text-amber-400" />
                          <span>{t('{0} ile konuş', res.personaName)}</span>
                        </button>
                      </Card>
                    );
                  })}
                </div>
              </div>

              {/* UNINTENDED CONSEQUENCES & PM ADVICE */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Box 1: Blind Spots & Unintended Consequences */}
                <Card className="p-5 border-rose-500/30 bg-rose-950/15 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-300 uppercase tracking-wider">
                    <AlertTriangle className="w-4 h-4 text-rose-400" />
                    {t('Gözden kaçabilecek riskler')}
                  </div>
                  <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
                    {simulationReport.unintendedConsequences.map((cons, i) => (
                      <li key={i} className="flex items-start gap-2 bg-slate-900/60 p-2.5 rounded-lg border border-rose-500/20">
                        <span className="text-rose-400 font-bold shrink-0">•</span>
                        <span>{cons}</span>
                      </li>
                    ))}
                  </ul>
                </Card>

                {/* Box 2: PM Actionable Advice */}
                <Card className="p-5 border-emerald-500/30 bg-emerald-950/15 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-300 uppercase tracking-wider">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    {t('Ne yapmalı?')}
                  </div>
                  <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
                    {simulationReport.pmActionableAdvice.map((adv, i) => (
                      <li key={i} className="flex items-start gap-2 bg-slate-900/60 p-2.5 rounded-lg border border-emerald-500/20">
                        <span className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-300 font-bold flex items-center justify-center text-[10px] shrink-0 mt-0.5">
                          {i + 1}
                        </span>
                        <span>{adv}</span>
                      </li>
                    ))}
                  </ul>
                </Card>

              </div>

            </div>
          )}

        </div>
      )}

      {/* TAB 2: PERSONA ATLAS */}
      {activeTab === 'personas' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <span>{t('Karakterler')}</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {t('Tanımak istediğiniz karaktere tıklayın: yaşı, mesleği, hobileri, bir günü ve uygulamadan beklentileri açılır.')}
              </p>
            </div>
            
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowCreateModal(true)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 transition-all cursor-pointer flex items-center gap-1.5"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{t('Karakter ekle')}</span>
              </button>
              <button
                onClick={handleResetPersonas}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-all cursor-pointer"
              >
                {t('Başlangıç kadrosuna dön')}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredPersonas.map((persona) => (
              <button
                key={persona.id}
                type="button"
                onClick={() => setProfilePersona(persona)}
                className="group flex flex-col justify-start text-left rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 hover:border-emerald-500/60 transition-colors"
              >
                <PersonaFigure persona={persona} animated className="w-full aspect-[200/200]" />
                <div className="p-4 space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-semibold text-white truncate">{persona.name}</h3>
                    {persona.isCustom && <span className="text-xs px-1.5 rounded bg-violet-500/20 text-violet-300">{t('Özel')}</span>}
                  </div>
                  <p className="text-sm text-slate-400">
                    {t('{0} yaş ·', persona.age)} {persona.occupation}
                  </p>
                  <p className="text-sm text-slate-500 truncate">{persona.segmentTitle}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'history' && (
        <LabHistoryList
          projectId={projectId}
          onOpenSimulation={openSavedSimulation}
          onOpenChat={(chat) => {
            setSavedChat(chat);
            setInterviewPersona(chat.persona);
          }}
        />
      )}

      <PersonaProfileModal
        persona={profilePersona}
        onClose={closeProfile}
        onInterview={(p) => {
          setProfilePersona(null);
          startChat(p);
        }}
      />

      {/* 1-ON-1 INTERVIEW MODAL */}
      <PersonaChatModal
        isOpen={!!interviewPersona}
        onClose={() => {
          setInterviewPersona(null);
          setSavedChat(null);
          setChatTopic(null);
        }}
        topic={chatTopic}
        savedChat={savedChat}
        persona={interviewPersona}
        projectId={projectId}
      />

      {/* CREATE CUSTOM PERSONA MODAL */}
      <CreatePersonaModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreated={(newP) => {
          setPersonas(prev => [newP, ...prev]);
          setSelectedPersonaIds(prev => [newP.id, ...prev]);
          showSuccess(t('Eklendi'), t('"{0}" eklendi.', newP.name));
        }}
        projectId={projectId}
      />
    </div>
  );
}
