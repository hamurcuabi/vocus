'use client';

import { isKnownVersion, versionLabel } from '@/lib/review-labels';
import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from './ui/primitives';
import { Star, TrendingUp, TrendingDown, ArrowRight } from 'lucide-react';
import { AppStoreIcon, GooglePlayIcon } from '@/components/ui/store-icons';
import { t } from '@/lib/i18n';

export interface VersionMetric {
  version: string;
  total: number;
  avgRating: number;
  ratingsDistribution: { 1: number; 2: number; 3: number; 4: number; 5: number };
  iosAvg: number;
  androidAvg: number;
  bugs: number;
  crashes: number;
}

interface VersionRatingChartProps {
  data: VersionMetric[];
}

export function VersionRatingChart({ data }: VersionRatingChartProps) {
  if (!data || data.length === 0) {
    return null;
  }

  // Delta between the two newest known versions (data arrives newest first, unknown last).
  const known = data.filter(d => isKnownVersion(d.version));
  const latest = known[0];
  const previous = known[1];
  const ratingDelta = previous && latest ? Number((latest.avgRating - previous.avgRating).toFixed(2)) : 0;

  return (
    <Card className="border-slate-800 bg-slate-900/70 backdrop-blur-xl p-6 space-y-6">
      {/* Title & Delta Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
            <h3 className="font-extrabold text-base sm:text-lg text-white">
              {t('Sürümlere göre puan')}
            </h3>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {t('Her sürümde verilen ortalama puan, yıldız dağılımı ve App Store / Google Play farkı.')}
          </p>
        </div>

        {previous && latest && (
          <div className="flex items-center gap-2 self-start sm:self-auto bg-slate-950/80 px-3.5 py-1.5 rounded-xl border border-slate-800">
            <span className="text-[11px] text-slate-400 font-mono">{versionLabel(previous.version)} → {versionLabel(latest.version)}:</span>
            <div className={`flex items-center gap-1 text-xs font-bold ${
              ratingDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}>
              {ratingDelta >= 0 ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
              <span>{ratingDelta >= 0 ? `+${ratingDelta}` : ratingDelta}★</span>
            </div>
          </div>
        )}
      </div>

      {/* Visual Bar Comparison Chart */}
      <div className="space-y-4">
        {data.map((item) => {
          // Rating out of 5 mapped to percentage (5.0 = 100%)
          const percentage = Math.min(100, Math.max(0, (item.avgRating / 5) * 100));

          // Color coded gradient depending on rating health
          const getBarGradient = (rating: number) => {
            if (rating >= 4.0) return 'from-emerald-500 to-teal-400';
            if (rating >= 3.0) return 'from-amber-500 to-yellow-400';
            return 'from-rose-500 to-red-400';
          };

          return (
            <div key={item.version} className="space-y-1.5 p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 hover:border-slate-700 transition-all">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-white px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                    {versionLabel(item.version)}
                  </span>
                  <span className="text-[11px] text-slate-400">({t('{0} yorum)', item.total)}</span>
                </div>

                <div className="flex items-center gap-3">
                  {/* Platform breakdown */}
                  <div className="hidden sm:flex items-center gap-2 text-[11px] text-slate-400">
                    <span className="flex items-center gap-1"><AppStoreIcon className="w-3 h-3 text-slate-300" /> {item.iosAvg ? `${item.iosAvg}★` : '—'}</span>
                    <span>•</span>
                    <span className="flex items-center gap-1"><GooglePlayIcon className="w-3 h-3 text-emerald-400" /> {item.androidAvg ? `${item.androidAvg}★` : '—'}</span>
                  </div>

                  {/* Rating value */}
                  <div className="flex items-center gap-1 font-mono font-black text-amber-400 text-sm">
                    <span>{item.avgRating}</span>
                    <span className="text-xs text-slate-500 font-normal">/ 5.0</span>
                  </div>
                </div>
              </div>

              {/* Progress Bar Container */}
              <div className="w-full h-3 rounded-full bg-slate-900 border border-slate-800/80 overflow-hidden relative">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${getBarGradient(item.avgRating)} transition-all duration-500`}
                  style={{ width: `${percentage}%` }}
                />
              </div>

              {/* Mini Rating Star Distribution (1 to 5) */}
              <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
                <div className="flex items-center gap-2 font-mono">
                  <span>5★: {item.ratingsDistribution[5] || 0}</span>
                  <span>4★: {item.ratingsDistribution[4] || 0}</span>
                  <span>3★: {item.ratingsDistribution[3] || 0}</span>
                  <span>2★: {item.ratingsDistribution[2] || 0}</span>
                  <span className="text-rose-400">1★: {item.ratingsDistribution[1] || 0}</span>
                </div>
                <div className="text-[10px] font-semibold text-slate-500">
                  {t('{0} Hata •', item.bugs)} {t('{0} Çökme', item.crashes)}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
