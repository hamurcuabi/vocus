/** VoCus as a desktop app: runs the same server as `npx vocus-app` and shows it in its own window. */
const { app, BrowserWindow, dialog, Menu, shell, utilityProcess } = require('electron');
const net = require('node:net');
const path = require('node:path');

const serverDir = app.isPackaged ? path.join(process.resourcesPath, 'server') : path.join(__dirname, '..', 'dist', 'server');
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

async function startServer() {
  const port = await listen(PREFERRED_PORT).catch(() => listen(0));
  url = `http://127.0.0.1:${port}`;
  server = utilityProcess.fork(path.join(serverDir, 'server.js'), [], {
    cwd: serverDir,
    env: { ...process.env, NODE_ENV: 'production', PORT: String(port), HOSTNAME: '127.0.0.1', VOCUS_DATA_DIR: path.join(app.getPath('userData'), 'data') },
  });
  let exited = false;
  server.once('exit', () => {
    exited = true;
    if (window && !quitting) {
      dialog.showErrorBox('VoCus', 'VoCus stopped unexpectedly. Please open it again.');
      app.quit();
    }
  });
  for (let i = 0; i < 150 && !exited; i++) {
    if (await fetch(url).then(() => true, () => false)) return;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error('The VoCus server did not start.');
}

function openWindow() {
  window = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 900,
    minHeight: 600,
    title: 'VoCus',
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
  // On a Mac the app stays open without a window, so automatic fetching goes on.
  app.on('window-all-closed', () => process.platform !== 'darwin' && app.quit());
  app.on('before-quit', () => {
    quitting = true;
    server?.kill();
  });
  app.whenReady().then(async () => {
    if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
    try {
      await startServer();
      openWindow();
    } catch (err) {
      dialog.showErrorBox('VoCus', String(err?.message ?? err));
      app.quit();
    }
  });
}
