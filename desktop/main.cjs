/** VoCus as a desktop app: runs the same server as `npx vocus-app` and shows it in its own window. */
const { app, BrowserWindow, dialog, shell, utilityProcess } = require('electron');
const net = require('node:net');
const path = require('node:path');

const serverDir = app.isPackaged ? path.join(process.resourcesPath, 'server') : path.join(__dirname, '..', 'dist', 'server');
const { claim, defaultDataDir, isAlive, waitUntilAlive } = require(path.join(serverDir, 'instance.cjs'));
// The same address every time, so the browser side (theme, language) remembers its settings.
const PREFERRED_PORT = 48210;

let server;
let url;
let window;
let quitting = false;

const listen = (port) =>
  new Promise((resolve, reject) => {
    const probe = net.createServer().once('error', reject);
    probe.listen(port, '127.0.0.1', () => {
      const found = probe.address().port;
      probe.close(() => resolve(found));
    });
  });

/** Connects to the VoCus that already runs on this data folder, or starts the server here. */
async function connect() {
  const port = await listen(PREFERRED_PORT).catch(() => listen(0));
  const claimed = await claim(defaultDataDir(), port);
  if (claimed.running) {
    url = claimed.running.url;
    followOther(claimed.running);
    return;
  }

  const child = utilityProcess.fork(path.join(serverDir, 'server.js'), [], { cwd: serverDir, env: { ...process.env, ...claimed.env } });
  server = child;
  app.once('quit', claimed.release);
  child.once('exit', () => {
    claimed.release();
    if (window && !quitting) {
      dialog.showErrorBox('VoCus', 'VoCus stopped unexpectedly. Please open it again.');
      app.quit();
    }
  });
  if (!(await waitUntilAlive(claimed.lock))) throw new Error('The VoCus server did not start.');
  url = claimed.lock.url;
}

/** When the other VoCus is closed, this one takes over and the window goes on. */
function followOther(running) {
  const timer = setInterval(async () => {
    if (quitting || (await isAlive(running)) || (await isAlive(running))) return;
    clearInterval(timer);
    const place = window ? new URL(window.webContents.getURL()) : null;
    try {
      await connect();
      if (window) window.loadURL(url + (place ? place.pathname + place.search : ''));
    } catch (err) {
      dialog.showErrorBox('VoCus', String(err?.message ?? err));
      app.quit();
    }
  }, 2_000);
}

function openWindow() {
  window = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 900,
    minHeight: 600,
    title: 'VoCus',
    autoHideMenuBar: true, // Windows and Linux: the menu and its shortcuts are there, shown with Alt
    backgroundColor: '#020617',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  // Only VoCus itself opens here; store pages and other links go to the normal browser.
  const isOwn = (target) => URL.canParse(target) && new URL(target).origin === url;
  const openOutside = (target) => {
    if (URL.canParse(target) && new URL(target).protocol === 'https:') shell.openExternal(target);
  };
  window.webContents.setWindowOpenHandler(({ url: target }) => {
    if (isOwn(target)) window.loadURL(target);
    else openOutside(target);
    return { action: 'deny' };
  });
  window.webContents.on('will-navigate', (event, target) => {
    if (isOwn(target)) return;
    event.preventDefault();
    openOutside(target);
  });
  window.on('closed', () => {
    window = null;
  });
  window.loadURL(url);
}

const focus = () => {
  if (!url) return;
  if (!window) return openWindow();
  if (window.isMinimized()) window.restore();
  window.focus();
};

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', focus);
  app.on('activate', focus);
  // The same on every system: closing the window ends VoCus.
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', () => {
    quitting = true;
    server?.kill();
  });
  app.whenReady().then(async () => {
    // The installed app takes its icon from the bundle; started with `npm run desktop` the Dock would show Electron's.
    if (process.platform === 'darwin' && !app.isPackaged) app.dock?.setIcon(path.join(__dirname, 'build', 'icon.png'));
    try {
      await connect();
      openWindow();
    } catch (err) {
      dialog.showErrorBox('VoCus', String(err?.message ?? err));
      app.quit();
    }
  });
}
