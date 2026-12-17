# Architecture

VoCus is one [Next.js](https://nextjs.org) app. The same server runs in three places: a browser tab started with `npx`, the desktop app, and a development copy. There is no separate backend, no database and no cloud service.

```mermaid
flowchart TB
  subgraph computer[Your computer]
    ui[Browser tab or desktop window] --> api[Route handlers: src/app/api]
    api --> lib[Logic: src/lib]
    clock[Scheduler] --> lib
    lib <--> files[(JSON files)]
  end
  lib --> stores[App Store and Google Play]
  lib --> ai[The AI you connected]
  lib --> hook[Slack, Discord or Teams]
```

## Where things are

| Folder | What is in it |
| --- | --- |
| `src/app` | Pages, and route handlers under `api` |
| `src/components` | React components: `shell` (frame and navigation), `inbox`, `persona`, `features`, `ui` |
| `src/lib` | Everything that is not a screen. Start here to understand a feature. |
| `src/prompts` | Every text sent to an AI, one file per feature |
| `bin` | The `npx` command |
| `desktop` | The Electron app |
| `site` | This website |
| `tests`, `scripts` | Unit tests, and the build and check scripts |

## Decisions, and why

**Pages load their data in the browser.** They are client components that call the route handlers. Server rendering would gain little, because the server is on the same computer.

**Files instead of a database.** One person uses an installation, and the amounts are small. Plain files are easy to back up, read and delete. The cost: VoCus is not made for several people working at once. See [Data files](./data).

**One language and one AI for the whole installation.** Both are stored once in `app.json`. This keeps the scheduler, the prompts and the screens in agreement.

**The server only listens on `127.0.0.1`.** Nobody else on the network can reach it. See [Security](./security).

## Files worth reading first

| File | Why |
| --- | --- |
| `src/lib/review-pipeline.ts` | Fetching and analyzing, the heart of the app |
| `src/lib/ai.ts` | The one function every AI feature calls |
| `src/prompts` | What the AI is asked, feature by feature |
| `src/lib/competitors.ts` | Feature Lab, including how quotes are checked |
| `src/lib/simulation-engine.ts` | Customer Lab |
| `src/lib/storage.ts` | Reading and writing files |
