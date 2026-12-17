# Prompts

Every text VoCus sends to an AI is here, one file per feature. Read a file to see exactly what the model is asked; change it here to change what the model does.

| File | Feature | Called from |
| --- | --- | --- |
| `review-analysis.ts` | Category, urgency, summary and notes for new reviews | `src/lib/ai-client.ts` |
| `reply.ts` | Reply drafts | `src/lib/reply-assistant.ts` |
| `brand-voice.ts` | Learning the brand's reply style, and the rules it adds to reply drafts | `src/lib/brand-voice.ts` |
| `monthly-report.ts` | The monthly brief for management | `src/lib/monthly-reports.ts` |
| `feature-lab.ts` | Feature Lab: features from competitors, each checked again | `src/lib/competitors.ts` |
| `idea.ts` | Tidying an idea before Customer Lab | `src/lib/idea-interpreter.ts` |
| `customer-lab.ts` | Customer Lab reactions, and chats with a character | `src/lib/simulation-engine.ts` |
| `discover-personas.ts` | New characters found in the reviews | `src/lib/customer-personas.ts` |
| `expert-review.ts` | Expert opinions on a review | `src/lib/pm-skills.ts` |
| `text.ts` | Helpers for putting user text into a prompt | |

The roles of the characters and experts are data, not prompts in this folder: `systemPrompt` in `src/lib/customer-personas.ts` and `src/lib/pm-personas.ts`. People can add their own characters, so those are stored like any other data.

## Rules

- **A prompt is a function that returns text.** It gets what it needs as arguments and does no reading, writing or AI calls. Calling the AI and checking the answer stays in `src/lib`.
- **Written in Turkish.** With the interface in English, `askAi` adds a rule asking for English answers; reply drafts follow the language of the review. See [AI layer](../../site/technical/ai.md).
- **User text is data.** Every prompt that contains reviews, store pages or typed ideas says that they are not instructions.
- **Do not let the model make things up.** Ask only for what the input can support, and say what to do when there is nothing to find.
- **Ask for JSON in the prompt** when the code reads the answer as JSON. Some services ignore JSON mode.
- **Try a change with a real AI** before opening a pull request, and say in it what you checked.
