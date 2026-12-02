# Module 6. Better tests and test project

🇷🇺 Russian version: [NOTES.md](NOTES.md)

> **Key idea:** small tips that pay off immediately. The author splits them into 3 groups: **file level** (titles, `describe`), **project level** (folder structure, tags) and **test management** (what to automate at the UI level at all).

## Lectures

| Lecture              | Takeaway                                                    | In the project                        |
| -------------------- | ----------------------------------------------------------- | ------------------------------------- |
| File-level tips      | A test title template + tests inside `test.describe`        | `01_file_level.test.ts`               |
| Project-level tips   | Folder structure + tags, annotations, npm scripts           | `src/`, `package.json`, `@smoke` tags |
| Test management tips | Test pyramid, don't overdo E2E, don't mandate 100% coverage | — (not about code)                    |

## 1. File-level tips

### Test titles

With 5–10 tests, titles don't matter. With 200 tests, when one fails two months later, the title is the first thing you read to understand what it checks. AI agents that "auto-heal" tests read titles too. Without a shared template, every contributor uses their own style.

**Bad:** "Buy one stock", "Buy two stocks", "Sell one stock". The action is clear; the expected outcome isn't.

**The author's template** (he stresses it's a suggestion, not a rule): **"most important action or aspect, expected outcome"**.

| Title                                                          | What it makes clear                             |
| -------------------------------------------------------------- | ----------------------------------------------- |
| Buy one stock, cash and portfolio updated                      | Action + outcome                                |
| Buy many stocks, cash and portfolio updated                    | Can be parameterized: 2, 3, 10                  |
| Sell all stocks, portfolio empty                               | The outcome differs from selling one            |
| Sell stock not owned, rejected, cash and portfolio unchanged   | Negative case + what must NOT change            |
| Buy stock when offline, rejected, cash and portfolio unchanged | "Offline" is what matters; the quantity doesn't |

Check the template: titles should be easy to tell apart **as a group**, not only one by one. The exact error message is visible in the test body; it doesn't go into the title.

In the project: `Buy 2 stocks, cash and portfolio updated`, `Buy more than cash allows, rejected, cash and portfolio unchanged`.

### Tests inside `test.describe`

You can write tests at the top level of a file, but the author recommends `test.describe` for 2 reasons:

1. The group title adds shared context for every test inside, for humans and AI alike.
2. The IDE shows a double green arrow: you can run the whole group at once.

## 2. Project-level tips

### Tip 1: organize your code

There's no single correct structure. The author's starting point:

```
root: .gitignore, package.json, playwright.config.ts, tsconfig.json, linter config (ESLint, Biome)
├─ tests/ (or specs/)
├─ pages/           page objects; a subfolder for sections (header, footer)
├─ fixtures/        especially if pages are injected as fixtures, as in the course
├─ types/           domain objects: order, cart, patient record…
├─ test-data/       data factories (random or deterministic), ready-made objects, JSON/CSV
└─ utils/ (helpers) rounding, formatting, files, dates, auth helpers, constants
```

Some people put all of this inside `tests/`. It's a matter of taste, as long as it's consistent.

**Inside `tests/`**, group by **business domain or user flow**, not by technical criteria. For the demo app the author suggests `trading/` (buying and selling) and `analytics/`. A real app would add reporting, settings, deposits and withdrawals, login, search. This maps to how business stakeholders think.

| Author                               | This project                                                                         |
| ------------------------------------ | ------------------------------------------------------------------------------------ |
| `pages/`                             | `src/pages/`                                                                         |
| `fixtures/`                          | `src/fixtures/`                                                                      |
| `types/`                             | `src/models/`                                                                        |
| `utils/`                             | `src/helpers/`                                                                       |
| `test-data/`                         | not needed yet                                                                       |
| `tests/trading/`, `tests/analytics/` | `tests/module1…6/`: a learning repo mirrors the course. In a work project: by domain |

### Tip 2: tags for everything else

No folder structure fits every need: you'll want smoke, regression, mobile, "strict" tests with monitoring (module 3), API tests. With domain folders they're scattered. **Folders by domain, everything else by tags.**

```ts
test('title', { tag: '@smoke' }, async ({ page }) => { ... });                // test has an overload with a details object
test('title', { tag: ['@smoke', '@regression'] }, async ({ page }) => { ... }); // several tags
test.describe('Buying stocks', { tag: '@trading' }, () => { ... });            // tag the whole group (most common)
```

```bash
npx playwright test --grep "@smoke"    # tag in quotes; several are possible
```

A tag must start with `@`.

**Annotations** are the second field of the details object: `{ annotation: { type, description } }`, for example a related bug or a note that a test is slow and needs investigation. The author advises using them **judiciously**.

**Life hack: npm scripts** for frequent commands. The author suggests `test`, `smoke`, `codegen`, `uimode` (UI mode is still extremely useful for debugging).

| Script in the project                                                                                    | Command                                    |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `npm test`                                                                                               | all tests                                  |
| `npm run test:smoke`                                                                                     | `--grep @smoke` (4 tests)                  |
| `npm run test:ui`                                                                                        | UI mode                                    |
| `npm run codegen`                                                                                        | `playwright codegen http://localhost:3000` |
| `npm run test:headed`, `test:last-failed`, `test:no-quarantine`, `report`, `typecheck`, `lint`, `format` | beyond the course                          |

## 3. Test management tips

These tips aren't about code or Playwright; they apply to any tool.

### Don't write too many E2E tests

**The test pyramid:** lots of fast, stable unit tests, many API tests, relatively few E2E tests.

A common setup: developers write unit and maybe API tests, automation engineers write UI tests, manual testers write scenarios that get automated later. Nobody looks at the coverage of other levels; everyone tests in parallel. The result is one of 2 anti-patterns:

| Anti-pattern               | What it looks like                                                                                                            |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| **Inverted pyramid**       | Developers skip unit tests, and the gap is filled with slow, expensive higher-level tests                                     |
| **Hourglass (sand timer)** | Unit coverage is strong, but automation engineers still write many UI tests that duplicate lower-level checks. Time is wasted |

### Don't mandate 100% coverage

The author's example: a complex formula, data from one source, 30 tests are enough.

- The developer writes 30 unit tests.
- The exploratory tester writes 30 scenarios.
- Someone mandates 100% coverage not at the unit level, and the automation engineer spends a week moving the same 30 checks to the UI.

The report says the feature is "100% covered by UI tests", but the work almost entirely duplicates the lower level. At the UI level it's enough to check that a result is displayed at all. **The wrong things get automated at the wrong level.**

**E2E tests are for core flows:** registration, authentication, core business actions, maybe error recovery paths. The details are tested at lower levels.

> **Applied to this project:** the test `A partial sell keeps Total Value equal to Quantity × Avg Price` checks a formula through the UI. Following the author's advice, this arithmetic belongs in unit tests of `placeOrder()`, with one UI check that "the position is updated after a sell". Here the UI test is justified only because the demo app has no unit tests and the bug needed to be shown.

The author recommends his course **Quality Engineering Foundations** (Pluralsight, 55 min) to go deeper into the principles.

## Beyond the course: what else was done in the project

This isn't in the lectures, but it's standard practice and comes up in interviews.

### CI config

| Setting                | Value                   | Why                                                                       |
| ---------------------- | ----------------------- | ------------------------------------------------------------------------- |
| `forbidOnly`           | `true` on CI            | A forgotten `test.only` fails CI instead of silently skipping the rest    |
| `retries`              | `2` on CI, `0` locally  | Locally you see failures immediately; on CI one-off glitches are filtered |
| `trace`                | `'on-first-retry'`      | Full recording of the retried run: DOM, network, console                  |
| `screenshot` / `video` | on failure only         | Artifacts for debugging                                                   |
| `headless` / `slowMo`  | default / from `SLOWMO` | Browser and slow motion only on demand                                    |

> **Retries don't fix flakiness.** A test that passes on the second attempt is marked **flaky** in the report. That's a signal to fix it.

Workflow `.github/workflows/playwright.yml`: `npm ci` → typecheck → lint → tests → HTML report artifact. Secret: `DOTENV_PRIVATE_KEY` (module 5).

### `src/` and import aliases

```ts
import { test } from '../module2/pages/fixtures/base2.js'; // before
import { test } from '@fixtures/base2.js'; // after (paths in tsconfig.json)
```

### Biome

The config expected tabs and double quotes; the code used 4 spaces and single quotes. Now the style matches and the project is formatted. Biome 2.6 catches `expect` without `await` (`noPlaywrightMissingAwait`).

### `test.step`

Groups actions in the report and trace, and can return a value. Used in `01_file_level.test.ts`.

### Test markers — `02_test_markers.test.ts`

| Marker                           | When                                 | Runs?                                  |
| -------------------------------- | ------------------------------------ | -------------------------------------- |
| `test.skip(condition, 'reason')` | Not applicable: browser, environment | ❌                                     |
| `test.fixme(...)`                | Broken or unfinished                 | ❌                                     |
| `test.fail(...)`                 | **Known bug**: expected to fail      | ✅ and tells you when the bug is fixed |
| `test.slow()`                    | Legitimately long                    | ✅ timeout × 3                         |

**A real bug in the app:** on a partial sell, `app.js` subtracts the sell value from `totalValue` instead of the cost basis. Buy 2 × $277, sell 1 × $291 → `Total $263` instead of `$277`. The test is marked `test.fail` + `@known-bug`.

**Module 3's expected failures** (monitoring catches the planted 404 and JS error) are marked `test.fail`, so a green run means "all good" again.

## Interview answers

**Q: How do you name your tests?**
The team agrees on a template; I use "most important action, expected outcome", like "Sell stock not owned, rejected, cash and portfolio unchanged". When a test fails months later, the title tells you what it protects without reading the code, and the titles in a group are easy to tell apart. AI agents read titles too, so it helps there as well.

**Q: How do you organize a Playwright project?**
Page objects, fixtures, domain types, test data and helpers live in their own folders. Tests are grouped by business domain or user flow, like trading or analytics, because that matches how the product and stakeholders think. Anything that cuts across domains, like smoke, regression or strict monitoring tests, is a tag, run with `--grep`. Frequent commands are npm scripts.

**Q: What's the test pyramid, and what goes wrong in practice?**
Many fast unit tests, many API tests, few end-to-end tests. In practice teams test in silos, which leads either to an inverted pyramid, where missing unit tests are compensated with slow UI tests, or to an hourglass, where unit coverage is good but the UI layer duplicates it anyway. I look at what's already covered below before automating at the UI level.

**Q: Your manager asks for 100% UI test coverage. What do you say?**
I'd explain the cost: checks that are already covered by unit tests get duplicated at the slowest, most fragile level. A formula covered by 30 unit tests needs one UI check that the result is displayed, not 30 more UI tests. E2E tests should cover core flows: registration, authentication, key business actions and error recovery.

**Q: What do you configure differently on CI?** _(beyond the course)_
`forbidOnly`, so a forgotten `test.only` fails the build; 2 retries with `trace: 'on-first-retry'`, so every retried failure comes with a full trace; screenshots and videos only on failure; headless. And I treat a test that passes on retry as flaky, not as fine.

**Q: What's the difference between `test.skip`, `test.fixme` and `test.fail`?** _(beyond the course)_
`skip` is for tests that don't apply in this context; `fixme` is for broken or unfinished tests that shouldn't run; `fail` is for a known product bug: the test runs, is expected to fail, and Playwright reports when the bug is fixed. In my practice project I documented a real portfolio calculation bug that way.

## Self-check

1. What title template does the author suggest? Why is "Buy one stock" a bad title?
2. Why write tests inside `test.describe`? Give 2 reasons.
3. How does the author suggest grouping tests inside `tests/`? What if you need a smoke set from different folders?
4. What is the "hourglass" anti-pattern?
5. Why can mandating 100% coverage do harm?
6. Which scenarios are E2E tests for?

<details><summary>Answers</summary>

1. "Most important action or aspect, expected outcome". "Buy one stock" has no expected outcome.
2. Shared context of the group for humans and AI; running the whole group from the IDE.
3. By business domain or user flow (`trading/`, `analytics/`). Anything that doesn't match the folder structure (smoke, regression, strict) goes into tags and `--grep`.
4. Strong unit coverage, but many UI tests on top that duplicate the same checks.
5. Checks get moved to the expensive UI level even though they're covered below: a week of work for a number in a report.
6. Core flows: registration, authentication, core business actions, error recovery.
</details>
