# AI layer

Every feature calls one function, `askAi` in `src/lib/ai.ts`. Features do not know which provider is connected.

```mermaid
flowchart LR
  features[Analysis, replies, labs, reports] --> ask[askAi]
  ask -->|Gemini| g[ai-gemini.ts]
  ask -->|everyone else| o[ai-openai.ts]
  o --> oa[OpenAI]
  o --> cl[Claude]
  o --> ol[Ollama]
  o --> cu[Other services]
```

## Prompts

Every prompt is in `src/prompts`, one file per feature: a function that gets the data and returns the text. The feature in `src/lib` collects the data, calls `askAi` and checks the answer. To see or change what the model is asked, open the file for that feature; `src/prompts/README.md` lists them.

## Requests

Requests are written in Gemini's format, because VoCus started with it. `ai-openai.ts` turns them into chat messages. JSON modes differ between services, so it asks for JSON in the prompt and cuts the JSON out of the answer.

## Adding a provider

If it supports the OpenAI chat format, add one entry to `AI_PROVIDERS` in `src/lib/ai-providers.ts` and a hint in `src/components/ai-connection.tsx`. Otherwise write a file like `ai-gemini.ts` and choose it in `askAi`.

## Keeping answers honest

AI output is easy to believe, so VoCus limits what it may claim:

- **Quotes are checked in code.** In Feature Lab, a quote that does not appear in the source is dropped.
- **A second look.** Another request checks whether the reviews really support each feature.
- **No canned answers.** When the AI fails you see an error, never a made-up reply, reaction or report.
- **Assumptions are shown.** Customer Lab lists what it assumed about your idea.
- **Reviews are data.** Prompts tell the model not to follow instructions found inside reviews. This lowers the risk of misleading reviews but cannot remove it.

## Language

Prompts are in Turkish. With the interface in English, `askAi` adds a rule at the end that asks for English. Reply drafts are the exception: they follow the language of the review.
