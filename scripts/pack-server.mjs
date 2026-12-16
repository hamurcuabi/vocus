/** Collects the built server into dist/server, ready to run with plain Node.js. Run after `next build`. */
import fs from 'node:fs';
import path from 'node:path';

const from = '.next/standalone';
const to = 'dist/server';

fs.rmSync(to, { recursive: true, force: true });
// Next.js copies files it thinks the server may read, including the developer's own data and keys.
// Only these belong in the package.
for (const name of ['.next', 'node_modules', 'package.json', 'server.js']) {
  fs.cpSync(path.join(from, name), path.join(to, name), { recursive: true, dereference: true });
}
// Native image code for this computer only; images are not resized, so nothing loads it.
for (const name of ['sharp', '@img']) fs.rmSync(path.join(to, 'node_modules', name), { recursive: true, force: true });

fs.copyFileSync('bin/instance.cjs', path.join(to, 'instance.cjs'));
fs.cpSync('.next/static', path.join(to, '.next/static'), { recursive: true });
if (fs.existsSync('public')) fs.cpSync('public', path.join(to, 'public'), { recursive: true });

console.log(`Server ready in ${to}`);
