# Module 6. Better tests and test project

🇷🇺 Russian version: [NOTES.md](NOTES.md)

> Notes are based on the lecture titles and common practice: I didn't see the videos. The code and project changes are real and verified by test runs.

> **Key idea:** order at 3 levels. **File:** a test reads like a scenario. **Project:** anyone can clone the repo and run `npm test`. **Suite:** every non-green test has a reason, and everyone can see it.

## Lectures

| Lecture              | Level      | What was done in the project                                                                    |
| -------------------- | ---------- | ----------------------------------------------------------------------------------------------- |
| File-level tips      | one file   | `module6/01_file_level.test.ts`: `describe`, tags, `beforeEach`, `test.step`                    |
| Project-level tips   | repository | `src/`, import aliases, config (retries, trace, `forbidOnly`), npm scripts, Biome               |
| Test management tips | test suite | `module6/02_test_management.test.ts`: `skip` / `fixme` / `fail` with reasons, tags, annotations |

## 1. File-level tips

```ts
test.describe('Buying stocks', { tag: '@trading' }, () => {   // group + tag for the whole group
    test.beforeEach(async ({ stockPage }) => {                 // shared setup in one place
        await stockPage.goto();
        await stockPage.selectTicker('MSFT');
    });

    test('A successful buy reduces cash and adds a portfolio row', { tag: '@smoke' }, async ({ stockPage }) => {
        const price = await test.step('Read the market price', async () => {
            return stockPage.getCurrentPrice();                // a step can return a value
        });
        await test.step('Buy 2 shares at the market price', async () => { ... });
        await test.step('Cash and portfolio are updated', async () => { ... });
    });
});
```

| Tip                      | Why                                                                   |
| ------------------------ | --------------------------------------------------------------------- |
| `test.describe`          | Grouping in the report; `--grep` and tags apply to the whole group    |
| Tags `{ tag: '@smoke' }` | Run a subset: `npm run test:smoke` (4 of 37 tests)                    |
| `beforeEach`             | Don't copy setup into every test                                      |
| `test.step`              | The report shows **which step** failed, not just a line number        |
| One test = one behavior  | Name it `<action> <expected result>`: a red test tells you what broke |

## 2. Project-level tips

### Structure

```
Playwright-advanced-starter/
├─ app/                  demo application
├─ src/                  test infrastructure (used to live in tests/module2/pages/)
│  ├─ pages/             AnalyticsPage, NavigationSection, StockTradingPage, PageFactory
│  ├─ fixtures/          base.ts, base2.ts
│  ├─ models/            Order.ts
│  └─ helpers/           slowHydration.ts
├─ tests/                tests and notes only
├─ playwright.config.ts
└─ tsconfig.json         aliases @pages, @fixtures, @models, @helpers
```

Rule: **only tests go in `tests/`.** Page objects and fixtures are shared by all modules, so they don't belong inside `tests/module2`.

### Import aliases

```jsonc
// tsconfig.json
"paths": {
  "@pages/*":    ["./src/pages/*"],
  "@fixtures/*": ["./src/fixtures/*"],
  "@models/*":   ["./src/models/*"],
  "@helpers/*":  ["./src/helpers/*"]
}
```
```ts
import { test } from '../module2/pages/fixtures/base2.js'; // before: depends on where the test lives
import { test } from '@fixtures/base2.js'; // after: the same from any file
```
Playwright understands `paths` from `tsconfig.json` without extra packages (verified: it finds all tests).

### Config

| Setting                | Value                      | Why                                                                                    |
| ---------------------- | -------------------------- | -------------------------------------------------------------------------------------- |
| `forbidOnly`           | `true` on CI               | A forgotten `test.only` fails CI instead of silently skipping every other test         |
| `retries`              | `2` on CI, `0` locally     | Locally you see failures immediately; on CI one-off glitches are filtered              |
| `trace`                | `'on-first-retry'`         | Full recording of the retried run: DOM, network, console (`npx playwright show-trace`) |
| `screenshot` / `video` | on failure only            | Artifacts for debugging without wasting space                                          |
| `headless`             | default (`true`)           | Watch the browser on demand: `npm run test:headed` / `test:ui`                         |
| `slowMo`               | from `SLOWMO`, default `0` | `SLOWMO=1000 npm run test:headed` when you need to look closely                        |
| `reporter`             | `list` + `html`            | Progress in the terminal, HTML for analysis                                            |

> The removed `slowMo: 1000` and `headless: false` were behind the module 4 finding: a slow click from `forEach` "landed" in a neighboring test.

> **Retries don't fix flakiness.** A test that passes on the second attempt is marked **flaky** in the report. That's a signal to fix it, not a reason to raise `retries`.

### npm scripts

| Command                      | What it does                                   |
| ---------------------------- | ---------------------------------------------- |
| `npm test`                   | all tests                                      |
| `npm run test:headed`        | with a visible browser                         |
| `npm run test:ui`            | UI mode: pick tests, time-travel through steps |
| `npm run test:smoke`         | only `@smoke`                                  |
| `npm run test:no-quarantine` | everything except `@quarantine`                |
| `npm run test:last-failed`   | only the tests that failed last time           |
| `npm run report`             | open the HTML report                           |
| `npm run typecheck`          | `tsc --noEmit`                                 |
| `npm run lint` / `format`    | Biome: check / auto-fix                        |

Scripts are **documentation**: a newcomer opens `package.json` and sees how to work with the project.

### Linter and formatter (Biome)

- The config expected tabs and double quotes, while the code used 4 spaces and single quotes, so Biome was effectively unused. Now the settings match the code, the whole project is formatted in one style, and imports are sorted.
- Biome 2.6 found the intentional `expect` without `await` (`noPlaywrightMissingAwait`). In the demo it's marked `// biome-ignore … : intentional anti-pattern`.
- The `useDomNodeTextContent` rule is off: it targets DOM nodes, while Playwright's `innerText()` and `textContent()` mean different things.

## 3. Test management tips

| Marker                                           | When                                                      | Does the test run?                       |
| ------------------------------------------------ | --------------------------------------------------------- | ---------------------------------------- |
| `test.skip(condition, 'reason')`                 | Not applicable: wrong browser, environment, feature flag  | ❌                                       |
| `test.fixme(...)`                                | We know it's broken or unfinished                         | ❌                                       |
| `test.fail(...)`                                 | **Known bug**: the test is expected to fail               | ✅ (and tells you when the bug is fixed) |
| `test.slow()`                                    | A legitimately long test                                  | ✅ timeout × 3                           |
| `{ tag: '@quarantine' }`                         | Flaky and under investigation, excluded from the main run | optional                                 |
| `{ annotation: { type: 'issue', description } }` | Link to a ticket; shown in the HTML report                | —                                        |

### Live example: a real bug in the app

In `app/app.js` → `placeOrder()`, a sell reduces `totalValue` by the **sell value**, and `avgPrice` is not recalculated:

```
buy 2 × $277   →  Qty 2, Avg $277, Total $554
sell 1 × $291  →  Qty 1, Avg $277, Total $263   ← should be $277 (1 × Avg)
```

The test `A partial sell keeps Total Value equal to Quantity × Avg Price` is marked `test.fail` + tag `@known-bug` + an annotation describing the bug. It runs on every run. Once the bug is fixed, Playwright reports _"Expected to fail, but passed"_, and the marker can be removed. With `test.skip` it would sit there silently for years.

### Expected failures from module 3

The monitoring tests (`fixtures_demo`, `strictTest`) **must** fail: the app has a planted 404 and JS error. Before, they made the full run red, and real failures got lost among 3 "normal" ones. Now they are marked `test.fail` with an `expected failure` annotation, so a green run means "all good" again.

> **Rule:** a red run must mean "something broke". If it contains "normal" red tests, people stop looking at the results.

## Interview answers

**Q: How do you organize a Playwright project?**
Test infrastructure goes in `src/`: page objects, fixtures, data models and helpers. `tests/` holds only test files. I use TypeScript path aliases like `@pages` and `@fixtures`, so imports don't depend on folder depth. npm scripts document how to run things: all tests, smoke, headed, UI mode, the report, type checking and lint.

**Q: What do you configure differently on CI?**
`forbidOnly`, so a forgotten `test.only` fails the build. Retries (I use 2) to filter infrastructure glitches, with `trace: 'on-first-retry'`, so every retried failure comes with a full trace. Screenshots and videos only on failure. Headless, no slow motion, and a reporter that doesn't try to open a browser.

**Q: How do you deal with flaky tests?**
First, I don't hide them with retries: Playwright marks a test that passes on retry as flaky, and I treat that as a bug. I open the trace, which is usually enough to find a timing issue. If the fix takes time, I tag the test `@quarantine` and exclude it from the blocking run with `--grep-invert`, with a ticket linked in an annotation, so it doesn't block the team or get forgotten.

**Q: What's the difference between `test.skip`, `test.fixme` and `test.fail`?**
`skip` is for tests that don't apply in this context, like a browser-specific feature. `fixme` means the test is broken or unfinished and shouldn't run. `fail` is for a known product bug: the test runs and is expected to fail, and when the bug is fixed Playwright reports "expected to fail, but passed", so I know to remove the marker. In my practice project I found a real bug in the portfolio calculation and documented it exactly like that.

**Q: How do you make test reports useful?**
`test.step` groups actions into named steps, so a failure says which business step broke. Tags and `describe` blocks give structure. Annotations link to tickets. And I keep the run green when everything works, because a report that is always partly red gets ignored.

**Q: How do you run only part of the suite?**
With tags: `{ tag: '@smoke' }` on the test and `--grep @smoke` on the command line, wrapped in an npm script. Also `--last-failed` to rerun failures, and `--grep-invert` to exclude quarantined tests.

## Self-check

1. How is `test.fixme` different from `test.fail`? When do you choose which?
2. Why `forbidOnly: true` on CI?
3. A test passes on the second attempt. How does it look in the report, and what do you do?
4. Why did the page objects move from `tests/module2/pages` to `src/`?
5. What does `test.step` give you compared to a code comment?

<details><summary>Answers</summary>

1. `fixme` doesn't run at all. `fail` runs and expects a failure; when the bug is fixed, it tells you. Known bug → `fail`; broken or unfinished test → `fixme`.
2. Otherwise a forgotten `test.only` runs one test on CI instead of all of them, and the run is green.
3. As **flaky**. Fix the cause (usually timing, module 4) instead of raising `retries`.
4. They are shared by all modules; `tests/` should contain only tests. Aliases also make imports the same from any folder.
5. The step is visible in the report and the trace, so you see at which stage the test failed. A step can also return a value.
</details>
