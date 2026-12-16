import path from 'path';

/** Everything VoCus stores. The desktop app points this at the user's own app-data folder. */
export const DATA_DIR = process.env.VOCUS_DATA_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), 'data');
export const PROJECTS_DIR = path.join(DATA_DIR, 'projects');
