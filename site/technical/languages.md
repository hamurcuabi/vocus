# Languages

VoCus speaks Turkish and English. The texts in the code are Turkish, and English is looked up:

```tsx
<h1>{t('Yorumlar')}</h1>
<p>{t('{0} yorum', count)}</p>
```

The dictionary is `src/lib/i18n-en.ts`, with the Turkish text as the key. A missing translation shows the Turkish text.

## Changing a text

1. Change it in the code and in the dictionary.
2. Run `npm run check:i18n`. It lists missing and unused translations, and placeholders that do not match.

You do not need to know Turkish. Write your text in English in the dictionary and mark the Turkish part in your pull request; someone will check it.

## Good to know

- **Call `t` while something is drawn**, not at the top of a file. Files load before the language is known. For labels in a constant, use a getter: `get label() { return t('…'); }`.
- **Keep a sentence in one text**, with placeholders. Word order differs between languages.
- **Numbers and dates** use `locale()`, and percentages use `percent()`.
- **Singulars** are handled by `t` for common nouns: `1 reviews` becomes `1 review`.

## Adding a language

`Lang` in `src/lib/i18n.ts` has two values today, and `t` knows only one dictionary. A third language needs a dictionary per language, a choice in General settings and a rule in `answerLanguage` for the AI. Please open an issue first, so we can plan it together.
