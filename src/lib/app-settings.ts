import fs from 'fs';
import { writeJson } from './write-json';
import path from 'path';
import type { AiSettings } from './ai-providers';
import { DATA_DIR } from './data-dir';
import { setServerLang, type Lang } from './i18n';

/** Settings of this installation, as opposed to one app's settings. Server only. */
interface AppSettings {
  lang?: Lang;
  ai?: AiSettings;
}

const FILE = path.join(DATA_DIR, 'app.json');

let cache: { mtime: number; value: AppSettings } | null = null;

export function getAppSettings(): AppSettings {
  let mtime: number;
  try {
    mtime = fs.statSync(FILE).mtimeMs;
  } catch {
    return {};
  }
  if (cache?.mtime !== mtime) {
    // A broken file must fail loudly: treating it as empty would drop the AI connection.
    cache = { mtime, value: JSON.parse(fs.readFileSync(FILE, 'utf-8')) };
  }
  return cache.value;
}

export function updateAppSettings(updates: Partial<AppSettings>) {
  const value = { ...getAppSettings(), ...updates };
  writeJson(FILE, value, 0o600);
  cache = null;
}

setServerLang(() => getAppSettings().lang ?? 'tr');

/** The connected AI. GEMINI_API_KEY in the environment works without opening the settings. */
export function getAiSettings(): AiSettings | undefined {
  const key = process.env.GEMINI_API_KEY;
  return getAppSettings().ai ?? (key ? { provider: 'gemini', apiKey: key } : undefined);
}
