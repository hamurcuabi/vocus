'use client';

import React, { useState } from 'react';
import { ModalLayer } from '@/components/ui/modal-layer';
import { CustomerPersona, PersonaCategoryGroup } from '@/lib/customer-personas';
import { X, Plus, Sparkles, UserPlus } from 'lucide-react';

interface CreatePersonaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (newPersona: CustomerPersona) => void;
  projectId: string;
}

const EMOJI_OPTIONS = ['🧑‍💼', '👩‍💻', '👨‍🔧', '🧑‍🎨', '👵', '👨‍🎓', '🧕', '🧑‍🏫', '👨‍⚕️', '👑', '💼', '🛒', '🎮', '✈️', '⚡'];

export function CreatePersonaModal({
  isOpen,
  onClose,
  onCreated,
  projectId
}: CreatePersonaModalProps) {
  const [name, setName] = useState('');
  const [age, setAge] = useState<number>(30);
  const [occupation, setOccupation] = useState('');
  const [avatar, setAvatar] = useState('🧑‍💼');
  const [gender, setGender] = useState<'' | 'Kadın' | 'Erkek'>('');
  const [city, setCity] = useState('');
  const [hobbies, setHobbies] = useState('');
  const [segmentTitle, setSegmentTitle] = useState('');
  const [categoryGroup, setCategoryGroup] = useState<PersonaCategoryGroup>('BUSINESS_FREELANCE');
  const [description, setDescription] = useState('');
  const [feesSensitivity, setFeesSensitivity] = useState<'HIGH' | 'MEDIUM' | 'LOW'>('HIGH');
  const [uiSensitivity, setUiSensitivity] = useState<'HIGH' | 'MEDIUM' | 'LOW'>('MEDIUM');
  const [supportSensitivity, setSupportSensitivity] = useState<'HIGH' | 'MEDIUM' | 'LOW'>('HIGH');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !segmentTitle.trim()) return;

    setIsSubmitting(true);
    const newPersona: CustomerPersona = {
      id: `custom_${Date.now()}`,
      name: name.trim(),
      age: Number(age) || 30,
      occupation: occupation.trim() || 'Kullanıcı',
      avatar,
      badgeColor: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
      segmentTitle: segmentTitle.trim(),
      categoryGroup,
      archetype: 'CUSTOM_USER',
      description: description.trim() || `${name}, ${segmentTitle} segmentinde yer alan bir kullanıcıdır.`,
      primaryUseCases: ['Günlük finansal işlemler', 'Özel bütçe yönetimi'],
      topPainPoints: ['Hizmet kesintileri', 'Karmaşık adımlar'],
      typicalTone: 'Doğal, samimi, kullanıcı diliyle konuşan.',
      matchingReviewSharePct: 10,
      avgRatingInSegment: 3.5,
      representativeQuotes: [`Bu uygulama günlük hayatımı kolaylaştırmalı, sorunsuz çalışmasını bekliyorum.`],
      isCustom: true,
      profile: {
        gender: gender || undefined,
        city: city.trim() || undefined,
        hobbies: hobbies.split(',').map((h) => h.trim()).filter(Boolean)
      },
      sensitivities: {
        feesAndPricing: feesSensitivity,
        uiFriction: uiSensitivity,
        supportAccessibility: supportSensitivity,
        speedAndUptime: 'HIGH'
      },
      systemPrompt: systemPrompt.trim() || `Sen ${name}'sin (${age} yaşında, ${occupation}). Karakterin: ${description}. Bir yeni özellik önerildiğinde bu bakış açısıyla filtreli olmayan gerçek tüketici tepkini verirsin.`
    };

    try {
      const res = await fetch(`/api/projects/${projectId}/personas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          persona: newPersona
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        onCreated(newPersona);
        onClose();
      }
    } catch (err) {
      console.error('Failed to create custom persona:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalLayer>
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="p-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-amber-400" />
            <h3 className="font-bold text-white text-base">Yeni karakter ekle</h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 text-xs">
          
          {/* Avatar & Name */}
          <div className="grid grid-cols-4 gap-3">
            <div className="col-span-1 space-y-1">
              <label className="text-slate-400 font-semibold">Avatar:</label>
              <select
                value={avatar}
                onChange={(e) => setAvatar(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xl text-center focus:outline-none focus:ring-1 focus:ring-amber-500"
              >
                {EMOJI_OPTIONS.map(em => <option key={em} value={em}>{em}</option>)}
              </select>
            </div>
            <div className="col-span-3 space-y-1">
              <label className="text-slate-400 font-semibold">İsim Soyisim:</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Örn: Hasan Yurtseven"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
            </div>
          </div>

          {/* Age & Occupation */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-slate-400 font-semibold">Yaş:</label>
              <input
                type="number"
                min={15}
                max={90}
                value={age}
                onChange={(e) => setAge(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-slate-400 font-semibold">Meslek / Durum:</label>
              <input
                type="text"
                value={occupation}
                onChange={(e) => setOccupation(e.target.value)}
                placeholder="Örn: Gurbetçi / İnşaat Mühendisi"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
            </div>
          </div>

          {/* Personal details: shape the character and its profile card */}
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-slate-400 font-semibold">Cinsiyet:</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as typeof gender)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:ring-1 focus:ring-amber-500"
              >
                <option value="">Belirtme</option>
                <option value="Kadın">Kadın</option>
                <option value="Erkek">Erkek</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-slate-400 font-semibold">Şehir:</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-slate-400 font-semibold">Hobiler:</label>
              <input
                type="text"
                value={hobbies}
                onChange={(e) => setHobbies(e.target.value)}
                placeholder="Virgülle ayırın"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
            </div>
          </div>

          {/* Segment & Category */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-slate-400 font-semibold">Kullanıcı tipi:</label>
              <input
                type="text"
                required
                value={segmentTitle}
                onChange={(e) => setSegmentTitle(e.target.value)}
                placeholder="Örn: Yurt Dışı Gurbetçi & Para Transferi"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-slate-400 font-semibold">Grup:</label>
              <select
                value={categoryGroup}
                onChange={(e) => setCategoryGroup(e.target.value as PersonaCategoryGroup)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:ring-1 focus:ring-amber-500"
              >
                <option value="GENZ_DIGITAL">Genç & Dijital</option>
                <option value="BUSINESS_FREELANCE">Esnaf & Ticari</option>
                <option value="FAMILY_TRADITIONAL">Aile & Geleneksel</option>
                <option value="INVESTMENT_POWER">Yatırımcı</option>
                <option value="CHURN_SENSITIVE">Ayrılmaya yakın</option>
                <option value="SHOPPING_LIFESTYLE">E-Ticaret & Yaşam</option>
                <option value="GLOBAL_TRAVEL">Seyahat & Küresel</option>
              </select>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1">
            <label className="text-slate-400 font-semibold">Karakter Tanımı & Kullanım Alışkanlıkları:</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Uygulamayı ne için kullanır? Nelerden hoşlanır, nelerden nefret eder?"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500 resize-none"
            />
          </div>

          {/* Sensitivities */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            <div className="space-y-1">
              <label className="text-[11px] text-slate-400">Ücrete duyarlılığı:</label>
              <select
                value={feesSensitivity}
                onChange={(e) => setFeesSensitivity(e.target.value as any)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg p-1.5 text-slate-200"
              >
                <option value="HIGH">Yüksek</option>
                <option value="MEDIUM">Orta</option>
                <option value="LOW">Düşük</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-400">Zor arayüze tepkisi:</label>
              <select
                value={uiSensitivity}
                onChange={(e) => setUiSensitivity(e.target.value as any)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg p-1.5 text-slate-200"
              >
                <option value="HIGH">Yüksek</option>
                <option value="MEDIUM">Orta</option>
                <option value="LOW">Düşük</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-400">Destek İhtiyacı:</label>
              <select
                value={supportSensitivity}
                onChange={(e) => setSupportSensitivity(e.target.value as any)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg p-1.5 text-slate-200"
              >
                <option value="HIGH">Yüksek</option>
                <option value="MEDIUM">Orta</option>
                <option value="LOW">Düşük</option>
              </select>
            </div>
          </div>

          {/* Submit */}
          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-slate-400 hover:text-white bg-slate-800"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !name.trim() || !segmentTitle.trim()}
              className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold transition-all disabled:opacity-50"
            >
              {isSubmitting ? 'Kaydediliyor...' : 'Karakteri ekle'}
            </button>
          </div>
        </form>

      </div>
    </div>
    </ModalLayer>
  );
}
