# Module 1. Why learn advanced Playwright?

🇷🇺 Russian version: [NOTES.md](NOTES.md)

> **Key idea:** basic Playwright teaches you to _write_ tests. Advanced Playwright teaches you to keep 500 tests _maintainable_: no duplication, no flakiness, no leaked secrets.

## Lectures

| Lecture                        | Takeaway                                                                                                                                                                |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Introduction                   | The course is not about new commands; it is about code organization and reliability                                                                                     |
| Project overview and setup     | Demo app (Express on `:3000`) + a config that starts it automatically                                                                                                   |
| Advanced features vs. patterns | **Features** are Playwright capabilities (fixtures, `page.route`, `storageState`). **Patterns** are how you organize your own code (POM, factory, types). You need both |
| Course overview                | Next: POM → fixtures → anti-patterns → secrets → project structure                                                                                                      |

## Project config, line by line

`playwright.config.ts`:

```ts
testDir: './tests',                        // where to look for *.test.ts / *.spec.ts
fullyParallel: true,                       // tests inside one file also run in parallel
workers: process.env.CI ? 1 : '50%',       // 1 worker on CI, half of the CPU cores locally
use: {
  baseURL: process.env.BASE_URL,           // page.goto('index.html') → <baseURL>/index.html
  actionTimeout: 5000,                     // how long click/fill may wait
  headless: false,                         // browser is visible (good for learning; true on CI)
  launchOptions: { slowMo: 1000 },         // 1 s pause between actions, for watching only
},
webServer: {
  command: 'npm run start',                // Playwright starts the app itself
  url: 'http://localhost:3000/',           // and waits until this URL responds
  reuseExistingServer: !process.env.CI,    // locally, reuse a server that is already running
},
```

> `slowMo: 1000` and `headless: false` are for learning. In a real project they are off; otherwise the run is several times slower.

## Prerequisites the course assumes

File: `prerequisites.test.ts`

| Topic                                | Example                                                                   |
| ------------------------------------ | ------------------------------------------------------------------------- |
| Browser context = isolated "profile" | `await browser.newContext({ locale: 'es-ES', javaScriptEnabled: false })` |
| Locators, by priority                | `getByRole` → `getByLabel` / `getByText` → `getByTestId` → CSS/XPath      |
| Actions                              | `fill`, `click`, file upload/download, dialogs                            |
| API without a browser                | `request` fixture: `await request.get(url)`                               |
| Web-first assertions                 | `await expect(locator).toBeVisible()`, `toBeInViewport()`                 |

## Link to module 4

`prerequisites.test.ts` has `const ctx = browser.newContext({...})` **without `await`**. `ctx` holds a Promise, not a context. TypeScript only complains that `ctx` is unused; it does not catch the missing `await`. That is exactly the "Remember awaits" anti-pattern.

`sample.test.ts`: `Number(await page.getByTestId('cash').textContent())` reads the value once (a snapshot). It works only because the app updates the balance synchronously. See module 4, "Avoid bad waiting".

## Interview answers

**Q: What is the difference between a browser and a browser context?**
A browser is one running browser process. A context is an isolated session inside it, like an incognito profile, with its own cookies, storage and settings. Playwright gives each test a fresh context, so tests don't share state and can run in parallel cheaply.

**Q: How do you choose a locator?**
I start with user-facing locators: `getByRole` with an accessible name, then `getByLabel` or `getByText`. If there is nothing stable for the user, I use a test id. CSS and XPath are the last resort, because they depend on the DOM structure and break when the markup changes.

**Q: What does `webServer` in the config do?**
It starts the application before the tests and waits until the URL responds. Locally it can reuse a server that is already running; on CI it always starts a fresh one.

## Self-check

1. What does `baseURL` give you, and what does `page.goto` look like then?
2. Why `reuseExistingServer: !process.env.CI`?
3. What is the difference between a feature and a pattern? Give one example of each.

<details><summary>Answers</summary>

1. A base address: you can write a relative path `page.goto('index.html')` and switch environments easily.
2. Locally, don't start a second server if one is already running (the port would be busy). On CI, always start a clean one.
3. A feature is a built-in tool capability (fixtures, `page.route`). A pattern is a way to organize your own code (POM, page factory).
</details>
