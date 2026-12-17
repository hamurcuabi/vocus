<div align="center">

<img src="src/app/icon.svg" width="112" alt="" />

# VoCus

**Know what your users say. Test ideas before you build.**

VoCus collects your App Store and Google Play reviews, finds what users want,<br/>and lets you try an idea on virtual customers. Open source, on your own computer.

[![CI](https://github.com/hamurcuabi/vocus/actions/workflows/ci.yml/badge.svg)](https://github.com/hamurcuabi/vocus/actions/workflows/ci.yml)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-059669)](LICENSE)
[![Contributions welcome](https://img.shields.io/badge/contributions-welcome-059669)](CONTRIBUTING.md)

[Documentation](https://hamurcuabi.github.io/vocus/) · [Download](https://github.com/hamurcuabi/vocus/releases/latest) · [How it is built](https://hamurcuabi.github.io/vocus/technical/architecture) · [Türkçe](README.tr.md)

</div>

![Virtual customers reacting to an idea in Customer Lab](site/public/images/customer-lab.png)

## Try it in a minute

```bash
npx vocus-app
```

Needs [Node.js](https://nodejs.org) 20.9 or newer. VoCus opens in your browser. Choose **Try it with a demo app first** to look around with made-up reviews. No account and no key are needed for that.

Prefer an app? Download VoCus for **Mac, Windows or Linux** from the [latest release](https://github.com/hamurcuabi/vocus/releases/latest). All versions have the same screens. They are not signed yet, so [your computer asks you to confirm](https://hamurcuabi.github.io/vocus/guide/getting-started#as-a-desktop-app) the first time.

## What you can do

- **Read every review in one place.** Each one gets a category, an urgency and a short summary. New reviews arrive on their own.
- **Answer in your own voice.** Drafts follow the style of your past replies. You paste them into the store.
- **See the big picture.** An overview, a monthly report as a PDF, problems by topic, and how each release was received.
- **Ask virtual customers.** In **Customer Lab**, 15 fictional characters react to your idea, and you can chat with each of them.
- **Find ideas in similar apps.** **Feature Lab** lists features worth considering, each with the review or store page line it comes from.
- **Get told about urgent reviews** in Slack, Discord or Microsoft Teams.

| | |
| --- | --- |
| ![Reviews](site/public/images/reviews.png) | ![Overview](site/public/images/overview.png) |
| ![Insights](site/public/images/insights.png) | ![A character's profile](site/public/images/character.png) |

## Use the AI you want

Google Gemini, OpenAI, Anthropic Claude, a local model with Ollama, or any service that supports the OpenAI format. Connect one in **General settings**. See [what has been tested](https://hamurcuabi.github.io/vocus/guide/connect-ai#what-has-been-tested).

## Good to know

- **Your data stays with you.** Reviews, keys and reports are files on your computer. Review texts go to the AI you connect, and nowhere else unless you set up notifications.
- **It is for one person on one computer.** There are no user accounts. Do not put it on a public server.
- **Reviews are read from public store pages** through unofficial libraries. This may be against the stores' terms. Checking that your use is allowed is up to you.
- **Virtual customers are AI guesses**, not research with real users.

VoCus is not affiliated with Apple or Google.

## Development

```bash
git clone https://github.com/hamurcuabi/vocus.git
cd vocus
npm install
npm run dev
```

Built with Next.js, React, TypeScript, Tailwind CSS and Electron. [Architecture](https://hamurcuabi.github.io/vocus/technical/architecture) is the best place to start.

## Contributing

Bug reports, ideas and code are welcome, and so are better topic lists and characters for apps outside finance. Read [CONTRIBUTING.md](CONTRIBUTING.md) to get started, and ask questions in [Discussions](https://github.com/hamurcuabi/vocus/discussions).

## License

[AGPL-3.0](LICENSE). You can use, change and share VoCus. If you offer a changed version to others, including as an online service, you must share its source code under the same license.
