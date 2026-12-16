# Security

VoCus is made for one person on one computer. These are the protections, and their limits.

| Risk | What VoCus does |
| --- | --- |
| Someone else on the network | The server listens only on `127.0.0.1` |
| Another website in your browser | `src/proxy.ts` refuses changes that come from a different site |
| Someone using your computer | An optional password. It is stored as a salted scrypt hash, sessions are signed, and five wrong attempts lock the login for a minute. |
| Keys shown on screen | The server sends only the last characters |
| A key sent to the wrong place | A saved key is not reused when the service address changes |
| The desktop window opening other sites | It shows only VoCus. Other links open in your browser. |

## What it does not protect against

- **Programs running as you.** The data folder and the AI key are not encrypted.
- **The public internet.** There are no user accounts, and one person's data is not separated from another's. Do not put VoCus on a public server, even with the password.

## Reporting a problem

Please do not open a public issue. [SECURITY.md](https://github.com/OWNER/vocus/blob/main/SECURITY.md) explains how to report it privately.
