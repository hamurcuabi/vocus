import type { ProjectSettings } from './types';

/**
 * Project secrets (AI keys, store API keys, webhook URLs) never leave the server.
 * API responses carry a mask instead; when the settings page saves the mask back unchanged,
 * the stored value is kept.
 */

export const SECRET_MASK_PREFIX = '••••••';

function mask(value?: string) {
  if (!value) return '';
  return `${SECRET_MASK_PREFIX}${value.slice(-4)}`;
}

export function isMasked(value: unknown): boolean {
  return typeof value === 'string' && value.startsWith(SECRET_MASK_PREFIX);
}

/** Copy of the project safe to send to the browser. */
export function redactProject(project: ProjectSettings): ProjectSettings {
  const p: ProjectSettings = structuredClone(project);
  p.aiApiKey = mask(p.aiApiKey);
  if (p.webhook) p.webhook.url = mask(p.webhook.url);
  if (p.storeApis?.appStoreConnect) p.storeApis.appStoreConnect.privateKey = mask(p.storeApis.appStoreConnect.privateKey);
  if (p.storeApis?.googlePlay) p.storeApis.googlePlay.serviceAccountJson = mask(p.storeApis.googlePlay.serviceAccountJson);
  return p;
}

/** Applies a settings update, keeping stored secrets wherever the update sends back a mask. */
export function keepMaskedSecrets(current: ProjectSettings, updates: Partial<ProjectSettings>): Partial<ProjectSettings> {
  const u: Partial<ProjectSettings> = structuredClone(updates);
  if (isMasked(u.aiApiKey)) u.aiApiKey = current.aiApiKey;
  if (u.webhook && isMasked(u.webhook.url)) u.webhook.url = current.webhook?.url || '';
  const asc = u.storeApis?.appStoreConnect;
  if (asc && isMasked(asc.privateKey)) asc.privateKey = current.storeApis?.appStoreConnect?.privateKey;
  const gp = u.storeApis?.googlePlay;
  if (gp && isMasked(gp.serviceAccountJson)) gp.serviceAccountJson = current.storeApis?.googlePlay?.serviceAccountJson;
  return u;
}
