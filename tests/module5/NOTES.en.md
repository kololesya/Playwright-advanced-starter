# Module 5. Understanding authentication and secrets management

🇷🇺 Russian version: [NOTES.md](NOTES.md)

> ⚠️ **Draft written before watching.** Based on the lecture titles and common Playwright practice; I didn't see the videos. Verify details against the course, especially the dotenvx commands.

> **Key idea:** test usernames and passwords are secrets. They must not live in code, in git, or in plain text on a disk that an AI assistant reads.

## Lectures

| Lecture                      | Takeaway                                      |
| ---------------------------- | --------------------------------------------- |
| Authentication complexities  | Why login in tests is a problem of its own    |
| Managing secrets with dotenv | Secrets go in `.env`, not in code             |
| Better secrets with dotenvx  | `.env` is encrypted, so it can be committed   |
| AI knows your secrets        | AI tools read project files, including `.env` |

## 1. Authentication complexities

Problems with logging in through the UI in every test:

- **slow:** +2–5 s per test, tens of minutes across 500 tests;
- **flaky:** the login form becomes an extra point of failure for every test;
- **MFA, CAPTCHA, SSO:** you can't (and shouldn't) automate them in every test.

Common solutions (the course may cover only some):

| Approach       | Idea                                                                            |
| -------------- | ------------------------------------------------------------------------------- |
| `storageState` | Log in **once**, save cookies/localStorage to a file, reuse it in all tests     |
| Setup project  | A separate config "project" logs in; the others depend on it via `dependencies` |
| API login      | Send `request.post('/login')` instead of using the UI: faster and more stable   |
| Test accounts  | A dedicated user per environment or worker, without MFA                         |

```ts
// playwright.config.ts (outline)
projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    { name: 'chromium', use: { storageState: 'playwright/.auth/user.json' }, dependencies: ['setup'] },
],
```

> A saved session is a secret too. Your `.gitignore` already has `/playwright/.auth/`, so the path above matches it.

## 2. Managing secrets with dotenv

```env
# .env with plain text: NOT committed
APP_USERNAME=test.user
APP_PASSWORD=s3cret
```

```ts
// playwright.config.ts
import 'dotenv/config'; // loads .env into process.env

// in a test
await page.getByLabel('Username').fill(process.env.APP_USERNAME!);
```

| File                | In git?              | Purpose                                                          |
| ------------------- | -------------------- | ---------------------------------------------------------------- |
| `.env` (plain text) | ❌ (in `.gitignore`) | Real values on your machine                                      |
| `.env.example`      | ✅                   | Template with empty values: what needs to be filled in           |
| CI                  | —                    | Values come from pipeline secrets (GitHub Actions secrets, etc.) |

**Downsides of dotenv:** `.env` sits on disk in plain text, and sharing it with teammates is manual (sending it in a chat = a leak).

## 3. Better secrets with dotenvx

Idea: the values in `.env` are **encrypted**, so the file can be committed. Only someone with the private key can decrypt it.

What we did in this project:

```bash
npm i -D @dotenvx/dotenvx
npx dotenvx encrypt                          # encrypts the values in .env (choose "Local" key custody)
```

```ts
// playwright.config.ts, first lines
import '@dotenvx/dotenvx/config';            // reads .env, decrypts it with .env.keys
// ...
baseURL: process.env.BASE_URL,
```

Log line on every run: `⟐ injected env (4) from .env (03B BF3) via .env.keys`. Here 4 = `DOTENV_PUBLIC_KEY` + 3 variables. Workers print `(0)`: they inherit the variables from the main process.

| File           | In git?      | Contents                                                   |
| -------------- | ------------ | ---------------------------------------------------------- |
| `.env`         | ✅           | `DOTENV_PUBLIC_KEY=...` + encrypted values `encrypted:...` |
| `.env.example` | ✅           | Keys without values                                        |
| `.env.keys`    | ❌ **never** | `DOTENV_PRIVATE_KEY=...`, the key for decryption           |
| CI             | —            | Only one secret: `DOTENV_PRIVATE_KEY`                      |

**Two keys:** anyone can _encrypt_ with the public key, but only the private key can _decrypt_. That's why the encrypted `.env` is safe to commit, and the only secret left is `.env.keys`.

**Pitfall we hit:** `npx dotenvx` run outside the project folder tries to download a package called `dotenvx` from npm (404). `npx` downloads and runs unknown packages: a typosquatting risk. Run it from the project root, or use `npx --no-install dotenvx ...`.

Multiple environments: `.env.staging` + the key `DOTENV_PRIVATE_KEY_STAGING`.

## 4. AI knows your secrets

AI assistants (Claude Code, Copilot, Cursor) read project files to understand context. A plain-text `.env` can end up in a request to the AI provider.

Protection:

- **dotenvx:** only ciphertext on disk, nothing to read;
- **deny read access for the agent:** in Claude Code, a `permissions.deny` rule with `Read(./.env*)` in `.claude/settings.json`;
- **never paste secrets into a chat** or ask AI to "fill in the password";
- if a secret leaks, **rotate** it (change it), don't just delete the file.

## Interview answers

**Q: How do you handle authentication in UI tests?**
I avoid logging in through the UI in every test because it's slow and adds a failure point. I log in once in a setup project, save the session with `storageState`, and reuse it in the other tests. Where possible, the setup logs in through the API. The login form itself gets its own dedicated tests.

**Q: How do you manage credentials and other secrets in a test project?**
Never in code. Values come from environment variables. Locally I use dotenvx: the `.env` file is encrypted and committed, while the private key stays in `.env.keys`, which is git-ignored. On CI, the only secret is the private key, stored in the pipeline's secret storage. A `.env.example` file documents which variables are needed.

**Q: What's the difference between dotenv and dotenvx?**
dotenv loads a plain-text `.env` into `process.env`, so the file must never be committed and has to be shared manually. dotenvx adds public-key encryption: values are encrypted, the file can live in git, and only the holder of the private key can decrypt it.

**Q: A password was committed to git. What do you do?**
Rotate the password first, because it's in the git history even after the file is deleted. Then remove it from the code, move it to an environment variable or encrypted `.env`, and, if needed, clean the history.

**Q: Are there security risks with AI coding assistants?**
Yes: they read workspace files, so plain-text secrets can be sent to the provider. I keep secrets encrypted on disk, deny the agent read access to env files, and never paste credentials into prompts.

## Self-check (after watching)

1. Why is logging in through the UI in every test a bad idea? Give 2 reasons.
2. Which of these are committed: `.env` (dotenv), `.env.example`, `.env` (dotenvx), `.env.keys`?
3. Which single secret does CI need with dotenvx?
4. A secret was committed to git. Is deleting the file in a new commit enough?

<details><summary>Answers</summary>

1. Slow (seconds × hundreds of tests) and flaky (an extra point of failure). Plus MFA/CAPTCHA.
2. `.env.example` and the dotenvx `.env` (encrypted). A plain-text `.env` and `.env.keys`, never.
3. `DOTENV_PRIVATE_KEY`.
4. No: it stays in the git history. The secret must be rotated.
</details>
