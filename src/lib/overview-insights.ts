import type { AnalyzedReview, Platform } from './types';
import { clusterReviews, neutralTopicName, type ReviewCluster } from './clustering';

/**
 * Plain-language findings for Genel Bakış, computed from the reviews on screen.
 * Every sentence here must be traceable to the data: no canned product examples.
 */

export interface RiskTopic {
  clusterId: string;
  topic: string;
  reviewCount: number;
  criticalCount: number;
  avgRating: number;
  /** Recommended action from the most urgent review in the topic. */
  action?: string;
  /** That review's own words. */
  quote?: string;
}

export interface OverviewInsights {
  total: number;
  positivePct: number;
  negativePct: number;
  /** Topics most often mentioned in positive reviews. */
  strengths: { topic: string; count: number }[];
  risks: RiskTopic[];
  requests: { text: string; count: number }[];
  platforms: Record<Platform, { count: number; topIssue?: RiskTopic }>;
}

const PRAISE_CLUSTER = 'positive_praise';
const GENERAL_CLUSTER = 'other_general';

function riskTopics(clusters: ReviewCluster[]): RiskTopic[] {
  return clusters
    .filter((c) => c.id !== PRAISE_CLUSTER)
    .map((c) => {
      const negatives = c.reviews.filter((r) => r.sentiment === 'NEGATIVE' || r.rating <= 2);
      const mostUrgent = [...negatives].sort((a, b) => (b.urgency_score || 0) - (a.urgency_score || 0))[0];
      return {
        clusterId: c.id,
        topic: c.topic,
        reviewCount: negatives.length,
        criticalCount: c.criticalCount,
        avgRating: c.avgRating,
        action: mostUrgent?.dev_insight?.recommended_action,
        quote: mostUrgent?.original_text,
      };
    })
    .filter((t) => t.reviewCount > 0)
    .sort((a, b) => b.criticalCount - a.criticalCount || b.reviewCount - a.reviewCount)
    // The catch-all bucket is not a topic anyone can act on; keep it only if nothing else exists.
    .sort((a, b) => Number(a.clusterId === GENERAL_CLUSTER) - Number(b.clusterId === GENERAL_CLUSTER));
}

/** Similar requests from different reviews are counted together by their first words. */
function groupRequests(reviews: AnalyzedReview[]) {
  const map = new Map<string, { text: string; count: number }>();
  reviews
    .filter((r) => r.primary_category === 'FEATURE_REQUEST' && r.pm_insight?.feature_opportunity)
    .forEach((r) => {
      const text = r.pm_insight.feature_opportunity!.trim();
      const key = text.toLocaleLowerCase('tr-TR').split(/\s+/).slice(0, 4).join(' ');
      const entry = map.get(key);
      if (entry) entry.count++;
      else map.set(key, { text, count: 1 });
    });
  return Array.from(map.values()).sort((a, b) => b.count - a.count);
}

export function computeOverviewInsights(reviews: AnalyzedReview[]): OverviewInsights {
  const analyzed = reviews.filter((r) => r.is_analyzed !== false);
  const total = analyzed.length;
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  const clusters = clusterReviews(analyzed);

  const positives = analyzed.filter((r) => r.sentiment === 'POSITIVE');
  const strengthClusters = clusterReviews(positives)
    .filter((c) => c.id !== GENERAL_CLUSTER)
    .map((c) => ({ topic: neutralTopicName(c), count: c.reviewCount }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);

  const risks = riskTopics(clusters);
  const platformInsight = (p: Platform) => {
    const list = analyzed.filter((r) => r.platform === p);
    return { count: list.length, topIssue: riskTopics(clusterReviews(list))[0] };
  };

  return {
    total,
    positivePct: pct(positives.length),
    negativePct: pct(analyzed.filter((r) => r.sentiment === 'NEGATIVE').length),
    strengths: strengthClusters,
    risks: risks.slice(0, 5),
    requests: groupRequests(analyzed).slice(0, 5),
    platforms: { iOS: platformInsight('iOS'), Android: platformInsight('Android') },
  };
}
