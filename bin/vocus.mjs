#!/usr/bin/env node
/** Starts VoCus on this computer and opens it in the browser. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const HELP = `VoCus - App Store and Google Play reviews, turned into product decisions

Usage: vocus-app [options]

  --port <number>   Port to use (default: 4820, or the next free one)
  --data <folder>   Where reviews and settings are kept (default: ~/.vocus)
  --no-open         Do not open the browser
  --help            Show this text`;

const { values } = parseArgs({
  options: { port: { type: 'string' }, data: { type: 'string' }, open: { type: 'boolean', default: true }, help: { type: 'boolean' } },
  allowNegative: true,
});
if (values.help) {
  console.log(HELP);
  process.exit(0);
}

const server = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'server', 'server.js');
if (!fs.existsSync(server)) {
  console.error('VoCus is not built yet. Run: npm run build');
  process.exit(1);
}

const isFree = (port) =>
  new Promise((resolve) => {
    const probe = net.createServer().once('error', () => resolve(false)).once('listening', () => probe.close(() => resolve(true)));
    probe.listen(port, '127.0.0.1');
  });

let port = Number(values.port ?? 4820);
if (values.port) {
  if (!Number.isInteger(port) || port < 1 || port > 65535 || !(await isFree(port))) {
    console.error(`Port ${values.port} cannot be used.`);
    process.exit(1);
  }
} else {
  while (!(await isFree(port))) port++;
}

const dataDir = path.resolve(values.data ?? path.join(os.homedir(), '.vocus'));
const url = `http://localhost:${port}`;
Object.assign(process.env, { NODE_ENV: 'production', PORT: String(port), HOSTNAME: '127.0.0.1', VOCUS_DATA_DIR: dataDir });

// The server runs in this process, so closing the terminal or pressing Ctrl+C always ends it.
const print = console.log;
console.log = console.info = () => {}; // progress notes of the server; warnings and errors still show
createRequire(import.meta.url)(server);

const deadline = Date.now() + 30_000;
while (!(await fetch(url).then(() => true, () => false))) {
  if (Date.now() > deadline) {
    console.error('VoCus did not start.');
    process.exit(1);
  }
  await new Promise((resolve) => setTimeout(resolve, 200));
}
print(`VoCus is running at ${url}\nYour data is in ${dataDir}\nPress Ctrl+C to stop.`);

if (values.open) {
  const [command, args] =
    process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', url]] : ['xdg-open', [url]];
  spawn(command, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}
