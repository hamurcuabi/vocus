# Data files

Everything is JSON in one folder. `src/lib/data-dir.ts` finds it: `VOCUS_DATA_DIR` if it is set, otherwise `data` in the working folder.

```text
server.json                       address of the running server, removed when it ends
app.json                          language, AI connection, password hash
projects.json                     the apps and their settings
projects/<app>_reviews.json       reviews with analysis and status
projects/<app>_feedback_logs.json corrections and approved replies
projects/<app>_monthly_reports.json
projects/<app>_customer_personas.json
projects/<app>_lab_history.json   simulations and chats
projects/<app>_competitors.json   Feature Lab results, ideas and notes
projects/<app>_deep_dives.json    expert opinions
projects/<app>_brand_voice.json
projects/<app>_store_listing.json store page, kept for a day
```

## Rules

- **Write with `writeJson`.** It swaps the finished file in, so nothing ever reads half a file.
- **A new kind of file** must be added to `PROJECT_FILES` in `src/lib/storage.ts`. Otherwise it stays behind when an app is removed.
- **A broken `projects.json` or `app.json` is an error**, not an empty list. Treating it as empty would overwrite it on the next save.
- **Secrets never reach the browser.** Responses go through `redactProject` in `src/lib/secrets.ts`, which masks keys and webhook addresses.

## Limits

Files are read and written whole. This is fine for thousands of reviews and one person. Several people or much more data would need a real database, and `storage.ts` is the place to put it.
