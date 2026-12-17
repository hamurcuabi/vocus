# From store to screen

Fetching and analyzing are separate steps, so reviews show up at once and the analysis fills in afterwards. Both live in `src/lib/review-pipeline.ts`, and `src/lib/refresh-job.ts` runs them in the background on the server. You can move between screens meanwhile.

```mermaid
sequenceDiagram
  participant U as Screen or scheduler
  participant P as refresh-job
  participant S as Stores
  participant A as AI
  participant F as Files
  U->>P: refreshApp
  P->>S: recent reviews
  P->>F: merge, new ones are PENDING
  loop until nothing waits
    P->>A: up to 25 reviews
    P->>F: read again, add the analysis
  end
  U->>P: asks every 1.5 s how far it is
```

## Merging

The stores return only recent reviews, so a fetch must never replace what is stored:

- **Unchanged and analyzed:** the analysis is kept.
- **New or edited:** stored as `PENDING`. The earlier text and rating of an edited review go to its history.
- **Not returned this time:** kept as it is.

## One job at a time

Jobs for the same app run one after another through a small queue in memory. After the AI answers, the file is read again before it is written, so a status you changed in the meantime is not lost.

## When the AI cannot help

- **Busy or failing:** the error appears in the sidebar and the reviews stay `PENDING`.
- **A review left out of the answer:** it stays `PENDING` for the next batch. If a whole batch comes back without any review, refreshing stops and says so, instead of asking again and again.
- **No AI connected:** keyword rules choose a category and an urgency. They never write a takeaway or a suggestion, because they cannot know one. These reviews are marked `HEURISTIC` and analyzed again as soon as an AI is connected.

## Automatic fetching

`src/instrumentation.ts` starts the scheduler with the server. Once a minute it looks for apps that are due: every 6 hours, every day, or never. After a failure it waits an hour before trying that app again.

## Topics

Insights groups reviews with keyword lists in Turkish and English (`src/lib/clustering.ts`). No AI is involved, so it is fast and free, but it cannot find a topic nobody listed. The lists lean towards finance apps. Improving them is a good first contribution.
