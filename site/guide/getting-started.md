# Getting started

There are three ways to run VoCus. They are the same program, so choose the one you find easiest.

## With one line

You need [Node.js](https://nodejs.org) 20.9 or newer.

```bash
npx vocus-app
```

VoCus starts and opens in your browser. Press `Ctrl+C` to stop it. Your data stays in the `.vocus` folder in your home directory.

| Option | What it does |
| --- | --- |
| `--port 5000` | Uses this port instead of 4820 |
| `--data ./my-data` | Keeps the data in another folder |
| `--no-open` | Does not open the browser |

## As a desktop app

Download the file for your computer from the latest release on GitHub.

- **Mac:** open the `.dmg` and drag VoCus to Applications. Choose `arm64` for Apple silicon and `x64` for Intel.
- **Windows:** run the `.exe` installer, or unpack the `.zip` and open `VoCus.exe`. Most computers need `x64`.
- **Linux:** make the `.AppImage` file executable and open it.

Every version has the same screens and features.

::: warning The apps are not signed yet
Signing needs paid developer accounts, so your computer warns you the first time.

- **Mac:** try to open VoCus once, then go to System Settings › Privacy & Security and choose **Open Anyway**.
- **Windows:** choose **More info**, then **Run anyway**.

If you prefer not to, use the `npx` command above.
:::

## From the source code

```bash
git clone https://github.com/hamurcuabi/vocus.git
cd vocus
npm install
npm run dev
```

Open <http://localhost:3000>. In this mode the data is in the `data` folder of the project.

## First steps

1. **Look around.** Choose **Try it with a demo app first**. It adds a made-up app with 20 made-up reviews and needs no key.
2. **Connect an AI.** See [Connect an AI](./connect-ai).
3. **Add your app.** Type its name or paste its store link. Choose the country too, because the App Store shows different reviews in each one.

The app is added at once. Its reviews arrive and are analyzed in the background. After that it looks for new ones once a day while it is open. You can change this in the app's settings.
