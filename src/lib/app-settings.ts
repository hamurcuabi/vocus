import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { AiSettings } from './ai-providers';
import { DATA_DIR } from './data-dir';
import { setServerLang, type Lang } from './i18n';

/** Settings of this installation, as opposed to one app's settings. Server only. */
interface AppSettings {
  lang?: Lang;
  ai?: AiSettings;
  password?: { salt: string; hash: string };
  /** Signs the login cookie. Replaced when the password changes, which signs everyone out. */
  sessionSecret?: string;
}

const FILE = path.join(DATA_DIR, 'app.json');
export const SESSION_COOKIE = 'vocus-session';
const SESSION_DAYS = 30;

let cache: { mtime: number; value: AppSettings } | null = null;

export function getAppSettings(): AppSettings {
  let mtime: number;
  try {
    mtime = fs.statSync(FILE).mtimeMs;
  } catch {
    return {};
  }
  if (cache?.mtime !== mtime) {
    // A broken file must fail loudly: treating it as empty would drop the password.
    cache = { mtime, value: JSON.parse(fs.readFileSync(FILE, 'utf-8')) };
  }
  return cache.value;
}

export function updateAppSettings(updates: Partial<AppSettings>) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const value = { ...getAppSettings(), ...updates };
  const temp = `${FILE}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(value, null, 2), { encoding: 'utf-8', mode: 0o600 });
  fs.renameSync(temp, FILE);
  cache = null;
}

setServerLang(() => getAppSettings().lang ?? 'tr');

/** The connected AI. GEMINI_API_KEY in the environment works without opening the settings. */
export function getAiSettings(): AiSettings | undefined {
  const key = process.env.GEMINI_API_KEY;
  return getAppSettings().ai ?? (key ? { provider: 'gemini', apiKey: key } : undefined);
}

// --- Password ---------------------------------------------------------------

export const hasPassword = () => !!getAppSettings().password;

const hashPassword = (password: string, salt: string) => crypto.scryptSync(password, salt, 32).toString('hex');

export function setPassword(password: string | null) {
  const salt = crypto.randomBytes(16).toString('hex');
  updateAppSettings({
    password: password ? { salt, hash: hashPassword(password, salt) } : undefined,
    sessionSecret: crypto.randomBytes(32).toString('hex'),
  });
}

const sameHex = (a: string, b: string) => {
  const x = Buffer.from(a, 'hex');
  const y = Buffer.from(b, 'hex');
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
};

export function checkPassword(password: string) {
  const stored = getAppSettings().password;
  return !!stored && sameHex(hashPassword(password, stored.salt), stored.hash);
}

const sign = (expires: string) => crypto.createHmac('sha256', getAppSettings().sessionSecret || '').update(expires).digest('hex');

export function createSession() {
  const maxAge = SESSION_DAYS * 86_400;
  const expires = String(Date.now() + maxAge * 1000);
  return { value: `${expires}.${sign(expires)}`, maxAge };
}

export function isValidSession(cookie: string | undefined) {
  if (!cookie || !getAppSettings().sessionSecret) return false;
  const [expires, signature = ''] = cookie.split('.');
  return Number(expires) > Date.now() && sameHex(signature, sign(expires));
}
