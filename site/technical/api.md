# HTTP API

The screens use these routes. They are **not a stable public API** and can change in any version, but they help when you want to understand or script something.

Answers are JSON. Most have `success`, and `error` with a readable message when something goes wrong. If a password is set, requests need the session cookie.

## Installation

| Route | Methods | Purpose |
| --- | --- | --- |
| `/api/app/settings` | `GET` `PUT` | Language, password, AI connection status |
| `/api/app/ai` | `POST` | Check and connect an AI |
| `/api/app/login` | `POST` `DELETE` | Sign in, sign out |
| `/api/app/health` | `GET` | Says which server this is, needs no password |
| `/api/app/demo` | `POST` | Add the demo app |
| `/api/store-search` | `GET` | Find an app in the stores |
| `/api/projects` | `GET` `POST` | List and add apps |

## One app

All of these start with `/api/projects/<id>`.

| Route | Methods | Purpose |
| --- | --- | --- |
| *(none)* | `DELETE` | Remove the app and its data |
| `/settings` | `GET` `PUT` | Settings of the app |
| `/store-listing` | `GET` | Store page: rating, screenshots, description |
| `/refresh` | `GET` `POST` | Fetch and analyze in the background, and see how far it is |
| `/fetch` | `POST` | Fetch once and wait, used to test a store connection |
| `/reviews` | `GET` `PATCH` `DELETE` | List, correct and clear reviews |
| `/reply` | `POST` | Draft or save a reply |
| `/brand-voice` | `GET` | What was learned from your replies |
| `/feedback` | `GET` `POST` | Corrections the AI learns from |
| `/monthly-reports` | `GET` `POST` | Read a report, or write it again with AI |
| `/pm-deep-dive` | `GET` `POST` | Saved expert opinions, ask for a new one |
| `/personas` | `GET` `POST` | Characters |
| `/personas/<id>/chat` | `POST` | Talk to a character |
| `/simulator/interpret` | `POST` | Turn a rough idea into a proposal |
| `/simulator` | `POST` | Run a simulation |
| `/lab-history` | `GET` `DELETE` | Past simulations and chats |
| `/competitors/suggestions` | `GET` | Similar apps |
| `/competitors` | `GET` `POST` | Feature Lab results, run a comparison |
| `/competitors/decisions` | `POST` `PATCH` `DELETE` | Saved ideas, notes and “We have it” |
| `/webhook/test` | `POST` | Send a test notification |

## Example

```bash
curl -X POST http://localhost:4820/api/app/demo
curl http://localhost:4820/api/projects/demo/reviews
```
