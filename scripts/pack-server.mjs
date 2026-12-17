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

// Turbopack links some packages from .next/node_modules with an absolute path on this computer.
// Such a link points nowhere on a user's computer, and macOS will not sign an app that has one,
// so every link becomes a real copy of what it points to.
function replaceLinks(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) {
      const target = fs.realpathSync(file);
      fs.rmSync(file);
      fs.cpSync(target, file, { recursive: true, dereference: true });
      replaceLinks(fs.statSync(file).isDirectory() ? file : dir);
    } else if (entry.isDirectory()) {
      replaceLinks(file);
    }
  }
}
replaceLinks(to);

fs.copyFileSync('bin/instance.cjs', path.join(to, 'instance.cjs'));
fs.cpSync('.next/static', path.join(to, '.next/static'), { recursive: true });
if (fs.existsSync('public')) fs.cpSync('public', path.join(to, 'public'), { recursive: true });

const links = [];
const findLinks = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) links.push(path.join(dir, entry.name));
    else if (entry.isDirectory()) findLinks(path.join(dir, entry.name));
  }
};
findLinks(to);
if (links.length) throw new Error(`Links left in ${to}: ${links.join(', ')}`);

console.log(`Server ready in ${to}`);
