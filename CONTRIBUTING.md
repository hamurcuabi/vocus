# Contributing to VoCus

Thank you for helping. You do not need to be a developer: a clear bug report or a better sentence is a real contribution.

## Ask a question

Not sure how something works, or whether VoCus fits your case? Ask in [Discussions](https://github.com/hamurcuabi/vocus/discussions). Questions are welcome in English or Turkish.

## Report a bug or suggest an idea

[Open an issue](https://github.com/hamurcuabi/vocus/issues/new/choose) and follow the form. Please do not paste real user names, keys or private company data. For security problems, follow [SECURITY.md](SECURITY.md) instead.

## Change the code

```bash
git clone https://github.com/hamurcuabi/vocus.git
cd vocus
npm install
npm run dev
```

Open <http://localhost:3000> and add the demo app. Most screens work without an AI.

[Architecture](https://hamurcuabi.github.io/vocus/technical/architecture) explains where things are and why.

For anything larger than a small fix, please open an issue first. It saves you from writing something that does not fit.

## Before you open a pull request

```bash
npm run typecheck
npm run lint
npm test
npm run check:i18n
npm run build && npm run test:smoke
```

GitHub runs the same checks, and opens every screen on Linux and Windows. macOS is tested before each release.

- **One subject per pull request.** Say what changes for the user, and add a picture if a screen changes.
- **Add a test** when you fix a bug in `src/lib`.
- **Texts:** put them through `t()` and add the English version. You do not need to know Turkish. See [Languages](https://hamurcuabi.github.io/vocus/technical/languages).
- **Same on every system:** the browser, Mac, Windows and Linux versions share every screen and feature. Please keep it that way.
- **Never commit** the `data` folder, keys or real reviews.

## After you open a pull request

- GitHub runs the checks above. A pull request can only be merged when all of them pass, so look at the result first and fix what fails.
- A maintainer reads every pull request and answers. Small fixes are often merged as they are; for larger changes there may be questions.
- Pull requests are squashed into one commit, so you do not need to tidy your history.
- If you are not sure about something, open the pull request anyway and say so. A draft pull request is fine.

Looking for something to start with? See the issues labelled [good first issue](https://github.com/hamurcuabi/vocus/labels/good%20first%20issue) and [help wanted](https://github.com/hamurcuabi/vocus/labels/help%20wanted), or the list below.

## Principles

- **Do not make things up.** When the AI fails, show an error. Never show invented text as if it were a result.
- **Plain words.** Write texts that someone outside the tech world understands.
- **Automatic over forms.** If VoCus can find something out, do not ask for it.

## Good first contributions

- Topic lists for apps outside finance (`src/lib/clustering.ts`)
- Characters for other kinds of apps (`src/lib/customer-personas.ts`)
- Trying an AI provider and reporting how it went
- Replacing `any` with real types. `npm run lint` lists them.

## License of contributions

By contributing you agree that your work is released under the [AGPL-3.0](LICENSE), like the rest of VoCus.
