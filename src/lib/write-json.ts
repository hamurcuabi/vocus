import fs from 'fs';
import path from 'path';

/** Writes next to the file and then swaps it in, so a crash or a reader never sees half a file. */
export function writeJson(file: string, value: unknown, mode?: number) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(value, null, 2), { encoding: 'utf-8', mode });
  fs.renameSync(temp, file);
}
