import fs from 'fs';
import { writeJson } from './write-json';
import path from 'path';
import { PROJECTS_DIR } from './data-dir';
import type { DeepDive, DeepDives } from './pm-personas';

const filePath = (projectId: string) => path.join(PROJECTS_DIR, `${projectId}_deep_dives.json`);

/** Expert opinions, by review and then by expert. Asking the same expert again replaces the earlier one. */
export function readDeepDives(projectId: string): DeepDives {
  try {
    return JSON.parse(fs.readFileSync(filePath(projectId), 'utf-8'));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return {};
    throw err;
  }
}

export function saveDeepDive(projectId: string, reviewId: string, dive: DeepDive) {
  const all = readDeepDives(projectId);
  all[reviewId] = { ...all[reviewId], [dive.personaId]: dive };
  writeJson(filePath(projectId), all);
}
