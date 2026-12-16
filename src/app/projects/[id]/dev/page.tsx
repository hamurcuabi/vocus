'use client';

import { useState, useCallback, useEffect, useMemo } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { PageHeader } from '@/components/shell/page-header';
import { AnalyzedReview, ProjectSettings } from '@/lib/types';
import { Card, Badge } from '@/components/ui/primitives';
import {
  Cpu
} from 'lucide-react';
import { useOnReviewsChanged } from '@/components/shell/refresh-status';
import { VersionRatingChart } from '@/components/version-rating-chart';
import { formatFeatureSet } from '@/lib/utils';
import { isKnownVersion, urgencyLabel } from '@/lib/review-labels';
import { t } from '@/lib/i18n';

export default function ProjectDevWorkspacePage() {
  const params = useParams();
  const projectId = params.id as string;

  const [project, setProject] = useState<ProjectSettings | null>(null);
  const [reviews, setReviews] = useState<AnalyzedReview[]>([]);
  const [loading, setLoading] = useState(true);
  const selectedIssueType: string = 'ALL';
  const selectedUrgency: number | 'ALL' = 'ALL';

  const load = useCallback(() => {
    fetch(`/api/projects/${projectId}/reviews`)
      .then(res => res.json())
      .then(data => {
        setProject(data.project || null);
        setReviews(data.reviews || []);
        setLoading(false);
      })
      .catch(err => {
        console.error('Fetch dev reviews error:', err);
        setLoading(false);
      });
  }, [projectId]);
  useEffect(load, [load]);
  useOnReviewsChanged(load);

  const techReviews = useMemo(() => {
    return reviews.filter(r => {
      const isTech = r.primary_category === 'BUG_CRASH' ||
                     r.primary_category === 'PERFORMANCE' ||
                     r.primary_category === 'PAYMENT_SUBSCRIPTION' ||
                     r.dev_insight?.issue_type !== 'None';

      if (!isTech) return false;
      if (selectedIssueType !== 'ALL' && r.dev_insight?.issue_type !== selectedIssueType) return false;
      if (selectedUrgency !== 'ALL' && r.urgency_score < selectedUrgency) return false;
      return true;
    });
  }, [reviews, selectedIssueType, selectedUrgency]);

  const versionComparison: import('@/components/version-rating-chart').VersionMetric[] = useMemo(() => {
    const map: Record<string, {
      total: number;
      bugs: number;
      crashes: number;
      ratings: number[];
      iosRatings: number[];
      androidRatings: number[];
      ratingsDistribution: { 1: number; 2: number; 3: number; 4: number; 5: number };
    }> = {};

    reviews.forEach(r => {
      const v = r.app_version || 'unknown';
      if (!map[v]) {
        map[v] = {
          total: 0,
          bugs: 0,
          crashes: 0,
          ratings: [],
          iosRatings: [],
          androidRatings: [],
          ratingsDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
        };
      }
      map[v].total++;
      map[v].ratings.push(r.rating);
      if (r.platform === 'iOS') map[v].iosRatings.push(r.rating);
      if (r.platform === 'Android') map[v].androidRatings.push(r.rating);

      const ratingKey = r.rating as 1 | 2 | 3 | 4 | 5;
      if (map[v].ratingsDistribution[ratingKey] !== undefined) {
        map[v].ratingsDistribution[ratingKey]++;
      }

      if (r.primary_category === 'BUG_CRASH') {
        map[v].bugs++;
        if (r.dev_insight?.issue_type === 'Crash' || r.urgency_score === 5) {
          map[v].crashes++;
        }
      }
    });

    return Object.entries(map).map(([v, val]) => {
      const sum = val.ratings.reduce((acc, curr) => acc + curr, 0);
      const avgRating = val.ratings.length > 0 ? Number((sum / val.ratings.length).toFixed(1)) : 0;

      const iosSum = val.iosRatings.reduce((acc, curr) => acc + curr, 0);
      const iosAvg = val.iosRatings.length > 0 ? Number((iosSum / val.iosRatings.length).toFixed(1)) : 0;

      const androidSum = val.androidRatings.reduce((acc, curr) => acc + curr, 0);
      const androidAvg = val.androidRatings.length > 0 ? Number((androidSum / val.androidRatings.length).toFixed(1)) : 0;

      return {
        version: v,
        total: val.total,
        avgRating,
        iosAvg,
        androidAvg,
        bugs: val.bugs,
        crashes: val.crashes,
        ratingsDistribution: val.ratingsDistribution
      };
    }).sort((a, b) => {
      // Newest version first; reviews without a version go last.
      if (!isKnownVersion(a.version)) return 1;
      if (!isKnownVersion(b.version)) return -1;
      return b.version.localeCompare(a.version, undefined, { numeric: true });
    });
  }, [reviews]);

  const componentMatrix = useMemo(() => {
    const compMap: Record<string, { count: number; maxUrgency: number; sampleHint: string }> = {};
    reviews.forEach(r => {
      const rawComp = r.dev_insight?.suspected_component;
      const feature = formatFeatureSet(rawComp);
      if (!feature || feature === formatFeatureSet() && !r.dev_insight?.reproduction_hint) return;
      if (!compMap[feature]) {
        compMap[feature] = { count: 0, maxUrgency: 1, sampleHint: r.dev_insight?.reproduction_hint || t('Kullanıcı geri bildirimi') };
      }
      compMap[feature].count++;
      if (r.urgency_score > compMap[feature].maxUrgency) {
        compMap[feature].maxUrgency = r.urgency_score;
        if (r.dev_insight?.reproduction_hint) {
          compMap[feature].sampleHint = r.dev_insight.reproduction_hint;
        }
      }
    });

    return Object.entries(compMap).sort((a, b) => b[1].count - a[1].count);
  }, [reviews]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-xs uppercase tracking-widest text-slate-400 font-mono">{t('Yükleniyor...')}</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title={t('Sürümler')}
        description={t('Her sürümün puanı, hata ve çökme sayısı, en çok sorun çıkaran modüller.')}
      />

      {/* Version Rating Trend Chart */}
      <VersionRatingChart data={versionComparison} />

      {/* Suspected Components Heatmap */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-rose-400" />
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">
            {t('Sorunların modüllere dağılımı')}
          </h2>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {componentMatrix.map(([comp, info]) => (
            <Card key={comp} className="p-5 border-slate-800 bg-slate-900/60 hover:border-slate-700">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-sm text-slate-100">{comp}</h3>
                  <div className="text-xs text-slate-400 mt-1">{t('{0} yorumda geçiyor', info.count)}</div>
                </div>
                <Badge variant={info.maxUrgency >= 4 ? 'destructive' : 'warning'}>
                  {t('En yüksek aciliyet:')} {urgencyLabel(info.maxUrgency)}
                </Badge>
              </div>
              <p className="text-xs text-slate-300 mt-3.5 bg-slate-950/80 p-3 rounded-xl border border-slate-800/80 leading-relaxed">
                <strong className="text-slate-400">{t('Nasıl tetikleniyor:')}</strong> {info.sampleHint}
              </p>
            </Card>
          ))}
        </div>
      </div>

      {/* Individual bug reports live in the inbox: link there instead of repeating the cards. */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-100">{t('Hata ve çökme bildiren yorumlar')}</h2>
          <p className="text-sm text-slate-400 mt-0.5">
            {t('{0} yorum teknik bir sorun bildiriyor. Tek tek incelemek ve cevaplamak için Yorumlar sayfasını kullanın.', techReviews.length)}
          </p>
        </div>
        <Link
          href={`/projects/${projectId}?view=bugs`}
          className="shrink-0 inline-flex items-center gap-2 h-9 px-3 rounded-lg text-sm font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700"
        >
          {t('Yorumlarda aç →')}
        </Link>
      </div>
    </div>
  );
}
