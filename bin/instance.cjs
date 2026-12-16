/**
 * One server per data folder. The first VoCus that opens (npx or the desktop app) runs the server and
 * notes its address in server.json; the next one connects to it. Two servers writing the same files
 * would lose changes and pay for the AI twice. pack-server.mjs copies this file next to the server.
 */
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const BOOT_TIMEOUT_MS = 30_000;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const defaultDataDir = () => process.env.VOCUS_DATA_DIR || path.join(os.homedir(), '.vocus');
const lockPath = (dataDir) => path.join(dataDir, 'server.json');

function readLock(dataDir) {
  try {
    return JSON.parse(fs.readFileSync(lockPath(dataDir), 'utf-8'));
  } catch {
    return null;
  }
}

function processExists(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === 'EPERM';
  }
}

/** True when the server with this id answers at this address. */
async function isAlive({ url, id }) {
  try {
    const res = await fetch(`${url}/api/app/health`, { signal: AbortSignal.timeout(3_000) });
    return res.ok && (await res.json()).id === id;
  } catch {
    return false;
  }
}

/** The running server of this folder, waiting for one that is still starting. `stale` is a lock nobody answers for. */
async function findRunning(dataDir) {
  const deadline = Date.now() + BOOT_TIMEOUT_MS;
  for (let lock = readLock(dataDir); lock; lock = readLock(dataDir)) {
    if (await isAlive(lock)) return { running: lock };
    if (!processExists(lock.pid) || Date.now() > deadline) return { stale: lock };
    await wait(250);
  }
  return {};
}

/**
 * Claims the folder. Returns `{ running }` when another VoCus has it, otherwise `{ env, release }`:
 * start the server with `env`, and call `release` when it ends.
 */
async function claim(dataDir, port) {
  fs.mkdirSync(dataDir, { recursive: true });
  const lock = { id: crypto.randomUUID(), pid: process.pid, url: `http://127.0.0.1:${port}` };
  for (;;) {
    const { running, stale } = await findRunning(dataDir);
    if (running) return { running };
    // Left by a VoCus that ended without cleaning up. Compared again, as another one may have just taken over.
    if (readLock(dataDir)?.id === stale?.id) fs.rmSync(lockPath(dataDir), { force: true });
    try {
      fs.writeFileSync(lockPath(dataDir), JSON.stringify(lock), { flag: 'wx', mode: 0o600 });
      break;
    } catch (err) {
      if (err.code !== 'EEXIST') throw err; // someone else was faster: look again
      await wait(100);
    }
  }
  return {
    lock,
    env: { NODE_ENV: 'production', PORT: String(port), HOSTNAME: '127.0.0.1', VOCUS_DATA_DIR: dataDir, VOCUS_INSTANCE: lock.id },
    release: () => {
      if (readLock(dataDir)?.id === lock.id) fs.rmSync(lockPath(dataDir), { force: true });
    },
  };
}

async function waitUntilAlive(lock) {
  const deadline = Date.now() + BOOT_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (await isAlive(lock)) return true;
    await wait(200);
  }
  return false;
}

module.exports = { claim, defaultDataDir, isAlive, waitUntilAlive };
