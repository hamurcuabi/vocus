/**
 * Starts the packed server the way a user does and opens every screen. CI runs this on Windows, macOS
 * and Linux, so all of them keep the same features. Run `npm run build` first.
 */
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 4899;
const base = `http://localhost:${PORT}`;
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'vocus-smoke-'));
const env = { ...process.env };
delete env.GEMINI_API_KEY;
const child = spawn(process.execPath, ['bin/vocus.mjs', '--no-open', '--port', String(PORT), '--data', data], { env, stdio: ['ignore', 'pipe', 'inherit'] });

const send = (url, method, body) => fetch(base + url, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
const json = async (url, method = 'GET', body) => {
  const res = await send(url, method, body);
  assert.ok(res.ok, `${method} ${url} answered ${res.status}`);
  return res.json();
};

try {
  await new Promise((resolve, reject) => {
    child.stdout.on('data', (text) => String(text).includes('running') && resolve());
    child.on('exit', (code) => reject(new Error(`VoCus stopped with code ${code}`)));
  });
  await json('/api/app/settings', 'PUT', { lang: 'en' });
  await json('/api/app/demo', 'POST');

  const screens = ['', '/summary', '/reports', '/pm', '/dev', '/features', '/simulator', '/settings'].map((s) => `/projects/demo${s}`);
  for (const page of ['/', '/app-settings', '/login', '/how-it-works', ...screens]) {
    assert.equal((await fetch(base + page)).status, 200, page);
  }
  assert.equal((await json('/api/projects/demo/reviews')).reviews.length, 20);
  assert.equal((await json('/api/projects/demo/personas')).personas.length, 15);
  assert.ok((await json('/api/projects/demo/monthly-reports?platform=auto')).report);
  assert.ok(fs.existsSync(path.join(data, 'projects', 'demo_reviews.json')), 'data is in the chosen folder');

  // A second VoCus on the same data connects to this one instead of starting another server.
  const second = await new Promise((resolve) => execFile(process.execPath, ['bin/vocus.mjs', '--no-open', '--data', data], { env }, (error, stdout) => resolve({ error, stdout })));
  assert.equal(second.error, null);
  assert.match(second.stdout, new RegExp(`already running at ${base}`));

  await json('/api/app/settings', 'PUT', { newPassword: 'smoke-test-password' });
  assert.equal((await fetch(`${base}/api/projects`)).status, 401, 'the password protects the data');
  console.log(`All screens work on ${process.platform}.`);
} finally {
  child.removeAllListeners('exit');
  const ended = new Promise((resolve) => child.on('exit', resolve));
  child.kill();
  await ended;
  fs.rmSync(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
}
process.exit();
