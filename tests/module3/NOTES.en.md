# Module 3. Extending Playwright with fixtures

🇷🇺 Russian version: [NOTES.md](NOTES.md)

> **Key idea:** a fixture is a "waiter". The test names what it needs (`async ({ stockPage })`), and the fixture prepares it before the test and cleans up after. Setup and teardown move out of the tests into one place.

## Lectures

| Lecture                            | Takeaway                                                                     | In the code                                            |
| ---------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------ |
| Creating your first custom fixture | `test.extend` + `use()`                                                      | `src/fixtures/base2.ts` → `stockPage`, `analyticsPage` |
| Overriding existing fixtures       | A fixture with a built-in name (`page`) receives the original and extends it | `base.ts` → `page: async ({ page }, use)`              |
| Console monitoring                 | Catch page JS errors                                                         | `page.on('pageerror', ...)`                            |
| HTTP monitoring                    | Catch responses with status ≥ 400                                            | `page.on('response', ...)` + `expect.soft`             |
| Configuring fixtures               | Turn behavior on/off from the config                                         | `failOnJSError: [true, { option: true }]`              |
| Creating own strict test function  | A separate `strictTest` with monitoring; plain `test` without it             | `base2.ts` → `strictTest`                              |
| More on fixtures                   | Overview: scope, auto, box                                                   | —                                                      |

## The skeleton to know by heart

```ts
import { test as base, expect } from '@playwright/test';

type MyFixtures = { stockPage: StockTradingPage };

export const test = base.extend<MyFixtures>({
    stockPage: async ({ page }, use) => {
        // 1. order (dependency)
        const stockPage = new StockTradingPage(page); // 2. cook
        await use(stockPage); // 3. serve: the test runs HERE
        // 4. clean up: code after use = teardown
    },
});
export { expect };
```

**Mnemonic: "Order → cook → serve → clean up".**

| Detail                                 | Why                                                                                              |
| -------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `test as base`                         | Our version takes the name `test`, so the original is renamed to avoid a name clash              |
| `<MyFixtures>`                         | The type powers autocomplete and checks `({ stockPage })` in tests                               |
| `await use(x)`                         | The function "pauses" for the duration of the test. Without `await` or `use`, the test won't run |
| Tests import `test` from **your** file | Otherwise the fixtures don't exist                                                               |

## How fixtures behave

- **Lazy.** Only what the test names in its parameters is created. `({ analyticsPage })` → `stockPage` is not created.
- **Fresh for each test** (default scope is `test`).
- **Nested like Russian dolls.** `stockPage` depends on `page`, so the order is:

  ```
  page: before → stockPage: before → TEST → stockPage: after → page: after
  ```

  Teardown runs in reverse, like closing brackets `( [ test ] )`.

## Overriding `page` + monitoring

```ts
page: async ({ page, failOnJSError }, use) => {
    const errors: Error[] = [];
    page.on('pageerror', (e) => errors.push(e));            // before the test: subscribe

    page.on('response', (r) =>
        expect.soft(r.status(), `${r.status()} ${r.url()}`).toBeLessThan(400));

    await use(page);                                         // the test

    if (failOnJSError) expect(errors).toHaveLength(0);       // after the test: verdict
},
```

| Event                                  | What it catches                                                  |
| -------------------------------------- | ---------------------------------------------------------------- |
| `pageerror`                            | Uncaught JS exceptions on the page (`throw new Error(...)`)      |
| `console` (+ `msg.type() === 'error'`) | `console.error(...)` calls. A different event, don't mix them up |
| `response`                             | Every HTTP response: handy for catching 404/500                  |

`expect.soft` doesn't stop the test; it collects all failures and fails at the end. That's right for monitoring: you see every problem at once.

> The demo app has errors planted on purpose: `non-existing.js` (404) and `throw new Error('something happened')`. Tests with monitoring **should** fail on them; that is the demonstration.

## Options from the config

```ts
// fixture file
type ConfigOptions = { failOnJSError: boolean };
failOnJSError: [true, { option: true }],   // [default value, settings]

// playwright.config.ts
export default defineConfig<ConfigOptions>({
    projects: [{ name: 'chromium', use: { failOnJSError: true } }],
});
```

Without `option: true`, the config fails with `Fixture "failOnJSError" cannot be overridden in the configuration "use" section`. We hit this error.

## Strict test: two "flavors" of test

```ts
export const test = base.extend<PageFixtures>({ ... });  // regular
export const strictTest = test.extend({ page: ... });    // + monitoring
```
You choose which tests need strictness: `test(...)` for functional checks, `strictTest(...)` where page "cleanliness" matters.

## More on fixtures (briefly)

| Setting               | Meaning                                                                      |
| --------------------- | ---------------------------------------------------------------------------- |
| `{ scope: 'worker' }` | One instance per worker instead of per test (expensive resources: login, DB) |
| `{ auto: true }`      | The fixture runs for every test, even if not named                           |
| `box: true` / `title` | How the fixture appears in the report (hide steps / give a name)             |

## Interview answers

**Q: What is a fixture in Playwright?**
A fixture is a reusable piece of setup and teardown that a test requests by name in its parameters, like `page` or my own `stockPage`. Playwright creates only the fixtures a test asks for, gives each test a fresh instance by default, and runs the cleanup after the test, even if it fails.

**Q: How is a fixture different from `beforeEach`/`afterEach`?**
Hooks run for every test in a file, whether the test needs them or not, and pass data through shared variables. Fixtures are on demand, typed, composable (one fixture can depend on another), and reusable across files. Setup and teardown also sit together in one function around `use()`.

**Q: How would you catch JavaScript errors or failed requests during UI tests?**
I override the `page` fixture: subscribe to `pageerror` and `response` before `use(page)`, collect errors, and assert after the test. I use `expect.soft` for HTTP statuses so I see all failures at once, and I make it configurable with an option fixture, so some tests can switch it off.

**Q: What does `scope: 'worker'` mean?**
The fixture is created once per worker process and shared by all tests in that worker. It is useful for expensive setup like authentication or a database connection; test-scoped fixtures are recreated for every test.

## Self-check

1. Where in a fixture does the test run?
2. What gets logged for a test `({ analyticsPage })` if `page` and `stockPage` both have before/after `console.log`?
3. How is `pageerror` different from `console`?
4. Why `{ option: true }`?

<details><summary>Answers</summary>

1. Inside `await use(...)`.
2. Only `page: before` / `page: after`: `analyticsPage` also depends on `page`, and `stockPage` was not requested, so it isn't created.
3. `pageerror` is an uncaught exception; `console` is any console output, including `console.error`.
4. So the value can be set in the `use` section of the config or a project.
</details>
