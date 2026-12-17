# Desktop app and npx

Both run the same packed server, so a feature added once appears everywhere.

```mermaid
flowchart LR
  build[next build] --> pack[scripts/pack-server.mjs] --> server[dist/server]
  server --> npx[npm package<br/>bin/vocus.mjs]
  server --> desktop[Electron app<br/>desktop/main.cjs]
  desktop --> files[dmg, exe, AppImage]
```

## The packed server

Next.js writes a self-contained server to `.next/standalone`. The pack script copies **only a fixed list** of files from it to `dist/server`. This matters: Next.js also copies files it thinks the server may read, and that includes the developer's own `data` folder with its keys.

## npx

`bin/vocus.mjs` finds a free port, starts the server in the same process and opens the browser. The package brings its own modules, so nothing else is installed.

## One server per data folder

The browser version and the desktop app use the same folder, and two servers writing the same files would lose changes. So the first VoCus that opens runs the server and notes its address in `server.json`. The next one finds it, checks that it answers at `/api/app/health`, and connects. If the first one is closed, an open desktop window starts the server itself and goes on. The code is in `bin/instance.cjs`.

## Desktop

`desktop/main.cjs` starts the server as a child process and opens one window. It prefers the same port every time, because the theme is remembered by address.

```bash
npm --prefix desktop install
npm run desktop:build
```

The files appear in `dist/desktop`. Each system builds its own best; on Apple silicon, the Windows installer needs Rosetta.

## The same on every system

`npm run test:smoke` starts the packed server and opens every screen. GitHub runs it on Linux and Windows for every change. macOS runners are often queued for long, so macOS runs before each release, or when you start the CI workflow by hand with "Also on macOS" ticked.

## Releasing

1. Change the version in `package.json` and `desktop/package.json`, and describe it in `CHANGELOG.md`.
2. Push a tag such as `v0.2.0`.
3. GitHub builds all installers and prepares a **draft** release. Its notes start with `.github/release-notes.md`, which tells people which file to download. Check it, then publish it.
4. Run `npm publish` from the same commit to update the `npx` command. npm only accepts it from an account with two-factor authentication on.
