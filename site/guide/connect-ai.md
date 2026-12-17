# Connect an AI

Fetching, searching and filtering reviews work without an AI. Analysis, reply drafts, Customer Lab and Feature Lab need one.

Open **General settings** (the gear at the top right), choose a provider and enter your key. VoCus checks the key before saving it.

| Provider | What you need | Good to know |
| --- | --- | --- |
| Google Gemini | API key | A free key is enough to start. VoCus picks a fast model. |
| OpenAI | API key | A ChatGPT subscription does not include API use. |
| Anthropic Claude | API key | A Claude subscription does not include API use. |
| Ollama | The [Ollama](https://ollama.com) program and a model | Runs on your computer. Reviews do not leave it. |
| Other service | An address, usually with a key | Anything that supports the OpenAI format: OpenRouter, Groq, LM Studio, vLLM and others. |

For every provider except Gemini you also choose a model from the list it offers.

## What has been tested

Gemini and the OpenAI format are tested with real requests. The OpenAI, Claude and Ollama connections use that same format, but they have not been tried with real accounts by the maintainers yet. If something does not work, please [open an issue](https://github.com/hamurcuabi/vocus/issues).

## Choosing a model

The prompts are long and ask for strict JSON. Small local models often get this wrong, and the result is an error or a weak analysis. Use the largest model your computer runs comfortably.

## What it costs

You pay the provider directly. As a rough guide, analyzing 25 short reviews used about 4,000 input and 8,400 output tokens in one measurement. Multiply that by your provider's current price.

## Without opening the settings

Set `GEMINI_API_KEY` in the environment, or in `.env.local` when you run from the source code. A connection made in the settings takes priority.
