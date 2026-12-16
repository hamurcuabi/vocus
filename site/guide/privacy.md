# Your data and privacy

## Where it is

| How you run VoCus | Folder |
| --- | --- |
| `npx vocus-app` or the desktop app | `.vocus` in your home directory |
| From the source code | `data` in the project |

The browser and the desktop app share the same data. You can have both open: the second one connects to the first, so a change in one is in the other too.

It is a folder of plain JSON files. Copy it to make a backup. Delete it to start over.

Your AI key is in `app.json` in that folder, **not encrypted**. On Mac and Linux only your own user account can read the file.

## What leaves your computer

| Goes to | What | When |
| --- | --- | --- |
| Apple and Google stores | App names and ids | When you search for an app or fetch reviews |
| The AI you connected | Review texts, your store description, your ideas | When an AI feature runs. With Ollama it stays on your computer. |
| Your webhook | Urgent reviews | Only if you set one up |

VoCus has no server of its own, and collects no usage statistics.

## Personal data

Reviews contain user names and sometimes personal details. If your company has rules about personal data, they apply to this folder.

## Reading reviews from the stores

VoCus reads public store pages through unofficial libraries. This may be against the stores' terms, and it can stop working when a store changes its pages. Checking that your use is allowed is up to you.

You can instead connect App Store Connect and Google Play with your own account in the app's settings. This code has not been tested with a real account yet.
