import fs from 'fs';
import path from 'path';
import { DATA_DIR, PROJECTS_DIR } from './data-dir';
import { ProjectSettings, AnalyzedReview } from './types';
import { t } from './i18n';

const PROJECTS_FILE = path.join(DATA_DIR, 'projects.json');

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(PROJECTS_DIR)) fs.mkdirSync(PROJECTS_DIR, { recursive: true });
}

export function getProjects(): ProjectSettings[] {
  ensureDirs();
  if (!fs.existsSync(PROJECTS_FILE)) return [];
  // A broken file must not look like "no apps yet": the next save would overwrite it.
  return JSON.parse(fs.readFileSync(PROJECTS_FILE, 'utf-8'));
}

export function saveProjects(projects: ProjectSettings[]): void {
  ensureDirs();
  fs.writeFileSync(PROJECTS_FILE, JSON.stringify(projects, null, 2), 'utf-8');
}

export function getProjectById(id: string): ProjectSettings | undefined {
  const projects = getProjects();
  return projects.find(p => p.id === id);
}

export function updateProject(id: string, updates: Partial<ProjectSettings>): ProjectSettings {
  const projects = getProjects();
  const idx = projects.findIndex(p => p.id === id);
  if (idx === -1) {
    throw new Error(t('Uygulama bulunamadı.'));
  }
  const updated: ProjectSettings = {
    ...projects[idx],
    ...updates,
    updatedAt: new Date().toISOString()
  };
  projects[idx] = updated;
  saveProjects(projects);
  return updated;
}

export function createProject(settings: Omit<ProjectSettings, 'createdAt' | 'updatedAt'>): ProjectSettings {
  const projects = getProjects();
  const newProject: ProjectSettings = {
    ...settings,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  projects.push(newProject);
  saveProjects(projects);
  return newProject;
}

// One file per kind, named <project id>_<kind>.json. Listed here because ids can share a beginning.
const PROJECT_FILES = [
  'reviews',
  'feedback_logs',
  'monthly_reports',
  'customer_personas',
  'lab_history',
  'store_listing',
  'brand_voice',
  'competitors',
  'deep_dives',
];

export function deleteProject(id: string): void {
  saveProjects(getProjects().filter((p) => p.id !== id));
  for (const kind of PROJECT_FILES) fs.rmSync(path.join(PROJECTS_DIR, `${id}_${kind}.json`), { force: true });
}

// Project specific reviews storage
export function getProjectReviewsPath(projectId: string): string {
  ensureDirs();
  return path.join(PROJECTS_DIR, `${projectId}_reviews.json`);
}

export function readProjectReviews(projectId: string): AnalyzedReview[] {
  ensureDirs();
  const projectFile = getProjectReviewsPath(projectId);
  if (fs.existsSync(projectFile)) {
    try {
      return JSON.parse(fs.readFileSync(projectFile, 'utf-8'));
    } catch {
      return [];
    }
  }
  return [];
}

export function saveProjectReviews(projectId: string, reviews: AnalyzedReview[]): void {
  ensureDirs();
  const projectFile = getProjectReviewsPath(projectId);
  fs.writeFileSync(projectFile, JSON.stringify(reviews, null, 2), 'utf-8');
}

/**
 * Stores only return a recent slice of reviews, so a fetch must never replace what we
 * already have: reviews missing from this fetch are kept untouched. Newest first.
 */
export function keepReviewHistory(fetched: AnalyzedReview[], existing: AnalyzedReview[]): AnalyzedReview[] {
  const fetchedIds = new Set(fetched.map((r) => r.review_id));
  const time = (r: AnalyzedReview) => Date.parse(r.date ?? '') || 0;
  return [...fetched, ...existing.filter((r) => !fetchedIds.has(r.review_id))].sort((a, b) => time(b) - time(a));
}

// Learning & Feedback Telemetry Storage
export function getProjectFeedbackPath(projectId: string): string {
  ensureDirs();
  return path.join(PROJECTS_DIR, `${projectId}_feedback_logs.json`);
}

export function readProjectFeedbackLogs(projectId: string): import('./types').ReviewFeedbackLog[] {
  ensureDirs();
  const filePath = getProjectFeedbackPath(projectId);
  if (fs.existsSync(filePath)) {
    try {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    } catch {
      return [];
    }
  }
  return [];
}

export function recordProjectFeedback(log: Omit<import('./types').ReviewFeedbackLog, 'id' | 'created_at'>): import('./types').ReviewFeedbackLog {
  ensureDirs();
  const logs = readProjectFeedbackLogs(log.projectId);
  const newLog: import('./types').ReviewFeedbackLog = {
    ...log,
    id: `fb_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    created_at: new Date().toISOString()
  };
  // Prepend newest feedback first, keeping last 200 items
  logs.unshift(newLog);
  if (logs.length > 200) logs.length = 200;
  
  const filePath = getProjectFeedbackPath(log.projectId);
  fs.writeFileSync(filePath, JSON.stringify(logs, null, 2), 'utf-8');
  return newLog;
}
