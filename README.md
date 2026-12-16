# VoCus

VoCus collects your app's App Store and Google Play reviews, works out what users are asking for, and lets you try an idea on virtual customers before you build it.

It runs on your own computer with your own Gemini key. The interface is in Turkish for now.

![Virtual customers in Müşteri Lab](docs/karakterler.png)

## What it does

- **Yorumlar (Reviews):** every review in one list, with category, urgency, a short summary and a reply draft in your brand's voice.
- **Genel Bakış (Overview):** a summary of the period, and a monthly report you can save as a PDF.
- **İçgörüler and Sürümler (Insights and Releases):** recurring problems and requests, and how each version was received.
- **Özellik Lab (Feature Lab):** compares your app with similar ones and lists features you could add.
- **Müşteri Lab (Customer Lab):** describe an idea and 15 fictional customers react to it. You can then chat with each of them.

| Reviews | Overview |
| --- | --- |
| ![Reviews](docs/yorumlar.png) | ![Overview](docs/genel-bakis.png) |

Every character has a profile you can open:

![Character profile](docs/profil.png)

## Try it

You need Node.js 20.9 or newer.

```bash
npm install
npm run demo
npm run dev
```

Open <http://localhost:3000>. `npm run demo` adds a made-up app with 20 made-up reviews, so you can look around without a key.

## Turn on the AI features

Reply drafts, Özellik Lab and Müşteri Lab need a [Gemini API key](https://aistudio.google.com/apikey).

```bash
cp .env.example .env.local
```

Put the key in `.env.local` and restart. Review text is sent to Google when these features run. Free keys have low limits, so a large import may need a few tries.

## Good to know

- **There is no login.** VoCus only listens on your own computer. Do not put it on a public server as it is.
- **Your data stays in `data/`** as plain files, and git ignores that folder. Reviews contain user names, so treat it as personal data.
- **Store reviews are read from public store pages** through unofficial libraries. This may be against the stores' terms, and it can stop working at any time. Checking that your use is allowed is up to you.
- **Replies are not sent to the stores.** VoCus writes the draft and you paste it.
- **Virtual customers are fictional.** Their answers are AI guesses, not research with real users.
- The built-in characters and topics lean towards finance apps. You can add your own characters.

VoCus is not affiliated with Apple or Google.

## Built with

Next.js, React, TypeScript, Tailwind CSS and Gemini.

## License

[AGPL-3.0](LICENSE). You can use, change and share VoCus. If you offer a changed version to others, including as an online service, you must share its source code under the same license.
