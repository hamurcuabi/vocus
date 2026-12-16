export type Platform = 'iOS' | 'Android';

export type PrimaryCategory =
  | 'BUG_CRASH'
  | 'FEATURE_REQUEST'
  | 'UX_UI_ISSUE'
  | 'PERFORMANCE'
  | 'PAYMENT_SUBSCRIPTION'
  | 'PRAISE'
  | 'SPAM_IRRELEVANT';

export type Sentiment = 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE';

export type UrgencyScore = 1 | 2 | 3 | 4 | 5;

export type ReviewStatus = 'OPEN' | 'REVIEWED' | 'SOLVED' | 'IGNORED';

export type AIProvider = 'gemini' | 'openai' | 'claude' | 'groq' | 'deepseek' | 'ollama' | 'rule_based';

export interface WebhookConfig {
  enabled: boolean;
  url: string; // Slack or Discord incoming webhook url
  channelName?: string;
  notifyOnCriticalOnly: boolean; // Only urgency 5 (or 4+)
  minUrgency: number; // e.g. 4 or 5
}

export type IngestionSource = 'scraper' | 'official_api' | 'hybrid';

export interface AppStoreConnectConfig {
  enabled: boolean;
  issuerId?: string; // App Store Connect Issuer ID (UUID)
  keyId?: string;    // Key ID (e.g. 2X9R4HXF34)
  privateKey?: string; // Base64 or raw PEM .p8 private key
}

export interface GooglePlayApiConfig {
  enabled: boolean;
  serviceAccountJson?: string; // JSON content of Google Cloud Service Account
}

export interface OfficialStoreApiConfig {
  source: IngestionSource;
  appStoreConnect?: AppStoreConnectConfig;
  googlePlay?: GooglePlayApiConfig;
}

export interface IngestionSchedule {
  frequency: 'manual' | 'every_5m' | 'every_15m' | 'every_30m' | 'hourly' | 'daily';
  defaultDateRangeDays: number; // e.g. last 7 days, last 30 days
  defaultFetchCount: number;
  autoPollerEnabled?: boolean;
  lastPolledAt?: string;
  lastDetectedNewCount?: number;
  sourceMode?: IngestionSource; // 'scraper' | 'official_api' | 'hybrid'
}

export interface ReviewFeedbackLog {
  id: string;
  projectId: string;
  review_id: string;
  feedback_type: 'REPLY_EDITED_BY_HUMAN' | 'REPLY_APPROVED' | 'CATEGORY_CORRECTION' | 'URGENCY_CORRECTION' | 'DEV_COMPONENT_CORRECTION';
  original_value: any;
  corrected_value: any;
  user_review_text?: string;
  user_rating?: number;
  created_at: string;
}

export interface ProjectSettings {
  id: string;
  name: string;
  description: string;
  icon?: string;
  iosAppId: string;
  androidPackageName: string;
  country: string;
  language: string;
  aiProvider: AIProvider;
  aiApiKey?: string;
  aiModel?: string; // e.g. "gemini-1.5-flash", "gpt-4o-mini"
  webhook?: WebhookConfig;
  ingestion: IngestionSchedule;
  storeApis?: OfficialStoreApiConfig; // Official Store APIs (App Store Connect & Google Play)
  createdAt: string;
  updatedAt: string;
}


export interface RawReview {
  review_id: string;
  platform: Platform;
  app_name: string;
  app_id: string;
  user_name: string;
  rating: number;
  date: string;
  title?: string;
  text: string;
  app_version?: string;
  reply_text?: string;
  reply_date?: string;
}

export interface PMInsight {
  key_takeaway: string;
  feature_opportunity: string | null;
}

export interface DevInsight {
  issue_type: 'Crash' | 'Functional Bug' | 'Visual Bug' | 'Performance' | 'None';
  suspected_component: string;
  reproduction_hint: string;
  recommended_action: string;
}

export interface ReviewEditHistory {
  previous_text: string;
  previous_rating: number;
  edited_at: string;
  rating_delta?: number; // e.g. +3 stars or -2 stars
}

export interface AnalyzedReview {
  review_id: string;
  projectId?: string;
  platform: Platform;
  app_version: string;
  rating: number;
  primary_category: PrimaryCategory;
  secondary_tags: string[];
  sentiment: Sentiment;
  urgency_score: UrgencyScore;
  summary: string;
  pm_insight: PMInsight;
  dev_insight: DevInsight;
  // Raw references
  user_name?: string;
  original_text?: string;
  date?: string;
  // Store Developer Reply Info
  reply_text?: string;
  reply_date?: string;
  // Workflow Management
  status?: ReviewStatus;
  // Review Modification Telemetry (Edit tracking)
  is_edited?: boolean;
  edit_history?: ReviewEditHistory[];
  // AI Analysis Lifecycle & Origin
  is_analyzed?: boolean;
  analysis_status?: 'ANALYZED' | 'PENDING' | 'ANALYZING' | 'UNCHANGED_CACHED';
  engine_type?: 'GEMINI_DEEP' | 'HEURISTIC';
}

export interface PipelineStats {
  total: number;
  ios_count: number;
  android_count: number;
  category_breakdown: Record<PrimaryCategory, number>;
  urgency_breakdown: Record<number, number>;
  sentiment_breakdown: Record<Sentiment, number>;
  status_breakdown: Record<ReviewStatus, number>;
  avg_rating: number;
}
