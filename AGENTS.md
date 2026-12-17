# VoCus: notes for AI assistants and new developers

Read this first. It says what the project is, where things are and which rules are easy to break. If `DEVIR-NOTLARI.md` exists in this folder, read it next: it holds the owner's private notes on status and remaining work (in Turkish, never committed).

## What it is

VoCus collects App Store and Google Play reviews, analyzes them with the AI the user connected, and helps them reply and decide what to build. It runs on the user's own computer: no account, no cloud service, no database. License: AGPL-3.0.

The same Next.js server runs in a browser tab (`bin/vocus.mjs`, published as `npx vocus-app`) and in the desktop app (`desktop/main.cjs`, Electron). Every screen and feature must be the same in both.

## Where to read more

| Subject | File |
| --- | --- |
| Structure and decisions | `site/technical/architecture.md` |
| Fetching and analyzing reviews | `site/technical/review-pipeline.md` |
| AI services | `site/technical/ai.md` |
| Data files | `site/technical/data.md` |
| Routes | `site/technical/api.md` |
| Languages | `site/technical/languages.md` |
| Desktop app, npx, releasing | `site/technical/packaging.md` |
| Security | `site/technical/security.md` |
| What each feature does | `site/guide/` |

## Commands

```bash
npm install
npm run dev              # development, http://localhost:3000, data in ./data
npm run build            # also packs dist/server, needed by the next two
npm start                # the packed version, data in ~/.vocus
npm run test:smoke       # opens every screen of the packed version
npm run typecheck && npm run lint && npm test && npm run check:i18n
npm --prefix desktop install && npm run desktop:build   # installers in dist/desktop
```

Run the checks before you call something finished. Lint has warnings about `any`, but no errors.

## Rules that are easy to break

- **Do not make things up.** When the AI fails, show an error. Never fill in invented text. Reviews the AI could not read stay `PENDING`.
- **Keys stay on the server.** They are in the data folder (`app.json`, `projects.json`). Never print, commit or send them to the browser; use `redactProject`.
- **Never commit `data/`, keys or real reviews.** Test with a scratch folder: `VOCUS_DATA_DIR=/some/empty/folder`.
- **Texts are Turkish in the code**, through `t('…')`, with English in `src/lib/i18n-en.ts`. Add both. Never call `t` at the top level of a module: the language is not known yet.
- **All AI calls go through `askAi`** in `src/lib/ai.ts`.
- **Prompts live in `src/prompts`**, one file per feature, as functions that only build text. Keep reading data, calling the AI and checking answers in `src/lib`. See `src/prompts/README.md`.
- **Write files with `writeJson`**, and add a new kind of file to `PROJECT_FILES` in `src/lib/storage.ts`.
- **Shared state goes on `globalThis`.** The scheduler and the route handlers are separate bundles, so a module variable exists twice.
- **One server per data folder.** `bin/instance.cjs` takes care of it. Do not start a second server on a folder in use.
- **`scripts/pack-server.mjs` copies a fixed list of files** on purpose. Next.js would also pack the developer's `data` folder.
- **An empty fetch is not an error.** The first fetch has no date limit, because small apps may have only old reviews.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
