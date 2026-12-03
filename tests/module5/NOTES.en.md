# Module 5. Understanding authentication and secrets management

🇷🇺 Russian version: [NOTES.md](NOTES.md)

> **Key idea:** this module is not about _how_ to log in, but about _where_ tokens, passwords and keys live. The security ladder: hardcoded in code → `.env` (dotenv) → encrypted `.env` (dotenvx) + private key **outside the repo** → care with AI agents.

## Lectures

| Lecture                      | Takeaway                                                                                                          |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Authentication complexities  | There are many auth mechanisms and no universal demo → read playwright.dev/docs/auth. The module is about secrets |
| Managing secrets with dotenv | A hardcoded token stays in git history forever. dotenv moves it to `.env`, but in plain text                      |
| Better secrets with dotenvx  | `.env` is encrypted and committed. The private key leaves the repo entirely                                       |
| AI knows your secrets        | An agent can print a secret with `console.log` and read it from the terminal                                      |

## 1. Authentication complexities

There are many auth mechanisms: username/password, OAuth and social login (Google, GitHub), MFA, API and bearer tokens, SSO. Any demo covers only some of them, so the author points to the docs:

| Page                       | What's there                                                                                                                             |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `playwright.dev/docs/auth` | Log in through the UI → save the state to JSON → reuse it in all tests; log in via API to speed things up; when to choose which approach |
| HTTP authentication page   | HTTP-level credentials, passed as headers                                                                                                |

The key warning from the docs: **don't commit sensitive data, including saved browser state.** That is where the module's topic starts.

Why the module is about secrets, not login mechanics (the author's 3 reasons):

1. The Playwright docs have no dedicated page on secrets management.
2. Login mechanics differ per app; secrets management principles are universal.
3. Getting secrets wrong is costly.

> Your `.gitignore` already has `/playwright/.auth/`: that's the folder for saved state from the docs.

## 2. Managing secrets with dotenv

**The most common mistake:** a token is hardcoded in the code → committed → it's **in git history forever**, even if you delete it later. There are tools that scan repository histories, so sooner or later it gets found.

> **If that happens, rotate the key immediately:** invalidate the old one where it was issued and generate a new one. Just deleting it from the code isn't enough.

Steps from the lecture:

```bash
npm install dotenv
```

```env
# .env at the project root (the location matters; it's the convention)
API_TOKEN=...
```

```gitignore
.env
```

```ts
// playwright.config.ts, at the top: runs once when the config loads
import dotenv from 'dotenv';
dotenv.config(); // every KEY=value pair from .env goes into process.env

// in a test
process.env.API_TOKEN;
```

**The author's verdict: not good enough.** You're one mistake away from a leak: someone removes the `.gitignore` entry or commits `.env` by accident. The secret sits in plain text on disk, inside the project.

## 3. Better secrets with dotenvx

dotenvx was created by the author of dotenv when he decided dotenv wasn't secure enough (the course author recommends its ~14-page whitepaper).

**Idea:** the secret **is committed**, but encrypted. The same `.env` contains the public key. Without the private key, the pair is useless.

```bash
npm install @dotenvx/dotenvx
npx dotenvx encrypt
```

After `encrypt`:

| File        | Contents                                                      | What to do                           |
| ----------- | ------------------------------------------------------------- | ------------------------------------ |
| `.env`      | Overwritten: `DOTENV_PUBLIC_KEY` + `encrypted:…` values       | ✅ commit                            |
| `.env.keys` | `DOTENV_PRIVATE_KEY=…`. **The variable name must not change** | ❌ **remove from the repo entirely** |

### The lecture's main point: where the private key goes

Keeping `.env.keys` in the project and adding it to `.gitignore` is **no safer** than dotenv. Before, the plain-text secret was at risk; now the master key is at exactly the same risk. The whole point is to move the key **outside the repository**.

| Where                                     | When                                                           |
| ----------------------------------------- | -------------------------------------------------------------- |
| A secrets vault with restricted access    | In companies: solutions from Microsoft and specialized vendors |
| Environment variable `DOTENV_PRIVATE_KEY` | As in the author's demo (Windows: `setx DOTENV_PRIVATE_KEY …`) |
| CI secret                                 | `secrets.DOTENV_PRIVATE_KEY` in GitHub Actions                 |

After that, `.env.keys` is **deleted** from the project.

> On Windows, after `setx` you need to **restart** VS Code, not just reload the window, or the variable won't be picked up. On macOS, the same applies to IDEA after editing `~/.zshrc`.

Loading it:

```ts
import '@dotenvx/dotenvx/config'; // the /config suffix: no need to call config()
```

In the demo the author imports it in a test file, but recommends the global `playwright.config.ts`, as in your project. Check: if the key isn't found, `process.env` holds `encrypted:…`; if it is, the decrypted value.

**Protects against:** repo leaks and accidental commits. Whoever clones the repo gets an encrypted blob.
**Doesn't protect against:** malware on the machine or physical access to an unlocked computer (the key is read from the environment). Full-disk encryption (BitLocker, FileVault) adds a layer, but that's a conversation for your security team.

### In this project now

|                             | Author                                    | You                                                   |
| --------------------------- | ----------------------------------------- | ----------------------------------------------------- |
| `.env` encrypted and in git | ✅                                        | ✅                                                    |
| Import in the config        | ✅ recommended                            | ✅ `import '@dotenvx/dotenvx/config'`                 |
| CI                          | —                                         | ✅ `secrets.DOTENV_PRIVATE_KEY` in the workflow       |
| Private key                 | environment variable, `.env.keys` deleted | ⚠️ `.env.keys` is in the project folder (git-ignored) |

To match the author's setup on macOS:

1. Save the key value in a password manager: without it, `.env` can never be decrypted.
2. Add `export DOTENV_PRIVATE_KEY="…"` to `~/.zshrc`.
3. Delete `.env.keys` from the project and restart IDEA and the terminal.
4. Check: `npm test` is green and the log says `injected env (…) from .env`.

The log line `⟐ injected env (4) from .env (03B BF3) via .env.keys`: 4 = `DOTENV_PUBLIC_KEY` + 3 variables; `via .env.keys` shows where the key came from. Workers print `(0)` because they inherit the variables from the main process.

**Pitfall we hit:** `npx dotenvx` run outside the project folder tries to download a package called `dotenvx` from npm (404). `npx` downloads and runs unknown packages: a typosquatting risk. Run it from the project root or with `--no-install`.

## 4. AI knows your secrets

AI tools (Copilot, Claude Code and others), especially **autonomous agents**, can read a secret even if you did everything else right.

The scenario from the lecture:

```
An agent fixes a failing test
  → wants to inspect a variable
  → adds console.log(process.env.API_TOKEN)
  → runs the test and reads the terminal output (it's part of the model's context)
  → the secret goes to the model provider's servers
```

The author shows this with Copilot: he asks it to print the token and tell him the value in chat, and it does. There's no malicious intent, but an agent could do the same on its own during a long task while you're away.

Protection is layered:

| Level        | Measure                                                                                                                          |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| Tool         | Restrict which files the model can read (IDE or AI tool settings). In Claude Code: `permissions.deny` in `.claude/settings.json` |
| Network      | Some companies filter outbound traffic and strip strings that look like secrets                                                  |
| Organization | Talk to your security team                                                                                                       |

> An encrypted `.env` does **not** protect against this scenario: the agent sees the already decrypted value in `process.env`.

## Interview answers

**Q: How do you handle authentication in UI tests?**
It depends on the app's mechanism, so I follow the patterns from the Playwright auth docs. Usually I log in once, save the browser state to a JSON file and reuse it across tests, or authenticate via API when the UI login is slow. The saved state contains session tokens, so it's git-ignored like any other secret. The login form itself gets its own dedicated tests.

**Q: How do you manage credentials and other secrets in a test project?**
Never in code, because anything committed stays in git history. I use dotenvx: the `.env` file is encrypted and committed, and the private key lives outside the repository, as an environment variable locally and as a secret in CI. A `.env.example` documents which variables are needed.

**Q: What's the difference between dotenv and dotenvx?**
dotenv loads a plain-text `.env` into `process.env`; the file must be git-ignored, and you're one mistake away from a leak. dotenvx encrypts the values with a public key, so the file can live in git, and only the holder of the private key can decrypt it. The private key must not be kept in the repo, not even git-ignored, or it's just as exposed as the plain secret was.

**Q: A token was committed to git. What do you do?**
Rotate it immediately: invalidate it where it was issued and generate a new one. It stays in the git history even after the file is deleted, and there are tools that scan repositories for exactly that. Then move it to an environment variable or encrypted `.env`.

**Q: What are the security risks of AI coding assistants?**
An agent can expose a decrypted secret while debugging, for example by adding a `console.log` and reading the terminal output, which becomes part of the model's context. Encryption at rest doesn't help there. Mitigations are layered: restrict which files the tool can read, filter outbound traffic at the network level, and agree on rules with the security team.

## Self-check

1. A token was committed and then removed in the next commit. Is that enough?
2. Why does the author consider dotenv not good enough?
3. After `npx dotenvx encrypt`, which of these is committed: `.env`, `.env.keys`?
4. Why shouldn't `.env.keys` stay in the project, even if git-ignored?
5. What doesn't dotenvx protect against?
6. How can an AI agent leak a secret when the `.env` files are encrypted?

<details><summary>Answers</summary>

1. No: the token stays in git history. It must be rotated.
2. The secret sits in plain text on disk inside the project; one mistake (`.gitignore`, an accidental commit) and it leaks.
3. Only `.env` (encrypted, with the public key). `.env.keys`, never.
4. Then the master key is at the same risk the plain-text secret used to be. The key must live outside the repo: a vault, an environment variable, a CI secret.
5. Malware and physical access to an unlocked machine: the key is read from the environment.
6. It adds a `console.log` of the decrypted value, reads the terminal output, and the secret ends up in the model's context.
</details>
