# Module 4. Avoiding common anti-patterns

🇷🇺 Russian version: [NOTES.md](NOTES.md)

> **Key idea:** Playwright retries **only inside its own calls**. Pull a value out (`await locator.textContent()`) and timing is your problem. Keep it inside (`await expect(locator)...`) and Playwright handles it.

## Three kinds of breakage

| Breakage       | What it looks like                    | Cause                                                                  | Lecture                                  |
| -------------- | ------------------------------------- | ---------------------------------------------------------------------- | ---------------------------------------- |
| **False pass** | A green test that checked nothing     | Missing `await`, `forEach(async)`                                      | Remember awaits                          |
| **Flaky**      | Red, then green, with no code changes | Reading a value too early, `waitForTimeout`, clicking before hydration | Avoid bad waiting, Waiting for hydration |
| **Brittle**    | Fails after a harmless markup change  | `.btn-success`, `nth-child`, XPath by nesting                          | Use better locators                      |

Each file in this folder has `BAD:` / `GOOD:` pairs. `test.fail(...)` means "expected to fail": it demonstrates the anti-pattern while keeping the run green.

## 1. Remember awaits — `01_awaits.test.ts`

```ts
expect(locator).toHaveText('x'); // BAD: no await → "Test ended." (red, but confusing)
await expect(locator).toHaveText('x'); // GOOD

['MSFT', 'AAPL'].forEach(async (t) => {
    // BAD: FALSE GREEN
    await po.selectTicker(t);
    await expect(po.currentPrice()).toHaveText('0'); // obviously wrong, yet the test is green
});

for (const t of ['MSFT', 'AAPL']) {
    // GOOD
    await po.selectTicker(t);
    await expect(po.currentPrice()).toHaveText(/^\d+$/);
}
```

**Why `forEach` gives a green test:** `forEach` doesn't wait for the Promise returned by the callback. The loop finishes in ~0 ms, the test function returns, and Playwright marks it PASSED. The clicks are cut off when the page closes, and the `expect` never even starts. Analogy: a teacher hands out exam papers, leaves, and writes "everyone passed".

**Experiment:** add `waitForTimeout(5000)` after the `forEach` and the test turns **red** (`Expected "0"`, `Received "359"`). The pause gives the abandoned callbacks time to run. Lesson: this bug "fixes" and "breaks" itself because of unrelated changes, so it looks like magic or flakiness.

**Real-run finding: it breaks its neighbors.** In the HTML report, a _different_ test failed, `03_waiting › BAD: hardcoded waitForTimeout`, with someone else's stack trace:

```
Error: locator.click: Test ended.
    at forEach (.../module4/01_awaits.test.ts:35:29)   ← stack from another file
```

```
Worker #6:
  1. 01_awaits › forEach        → ✓ PASSED, but the abandoned click keeps running
  2. 03_waiting › waitForTimeout → the click fails now, and this test gets the error → ✗
```

It happened because the config has `slowMo: 1000` and `headless: false`: the click takes longer, and its error "lands" in the next test. It doesn't always reproduce; it depends on how workers distribute the tests.

**Summary: `forEach(async)` has three faces:**

| #   | Effect           | What it looks like                                                                                  |
| --- | ---------------- | --------------------------------------------------------------------------------------------------- |
| 1   | False pass       | The test itself is green and checked nothing                                                        |
| 2   | Magic            | A pause after it makes the test red                                                                 |
| 3   | Breaks neighbors | An innocent test in another file fails with a foreign stack trace, indistinguishable from flakiness |

> If a test fails and the stack trace points to another file, look for a missing `await` or `forEach(async)` in the test that ran **before** it in the same worker (the report shows "Executed in Worker #N").

That's why the demo test is now `test.skip`. To see the false green, remove `.skip` and run the file alone: `npx playwright test tests/module4/01_awaits.test.ts -g forEach`.

**Tooling** (the Biome column is verified in this project; typescript-eslint is not installed here):

| What is missing                      | Biome `noPlaywrightMissingAwait` (`npm run lint`) | `@typescript-eslint/no-floating-promises` |
| ------------------------------------ | ------------------------------------------------- | ----------------------------------------- |
| `await` before `expect(...).toX()`   | ✅ catches                                        | ✅ catches                                |
| `await` before `page.goto` / `click` | ❌                                                | ✅ catches                                |
| `forEach(async ...)`                 | ❌                                                | ✅ catches (with `no-misused-promises`)   |

In `01_awaits.test.ts` the intentional bug is marked `// biome-ignore ... : intentional anti-pattern` so the linter doesn't fail on the demo.

## 2. Use better locators — `02_locators.test.ts`

| BAD (tied to markup)                                                  | GOOD (what the user sees)                                                     |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `#stock-list li:nth-child(1)`: breaks if the order changes            | `getByTestId('stock-list').getByRole('listitem').filter({ hasText: 'MSFT' })` |
| `.btn-success`: breaks if the color changes                           | `getByRole('button', { name: 'Buy', exact: true })`                           |
| `//div[@id="trade-panel"]/div[1]/input`: breaks with an extra wrapper | `getByLabel('Limit Price')`                                                   |

**Priority:** `getByRole` > `getByLabel` / `getByText` > `getByTestId` > CSS / XPath.

Both tests are green today: brittleness only shows when things change.

## 3. Avoid bad waiting — `03_waiting.test.ts`

The app renders the balance 1.5 s after the page loads.

```ts
expect(await cash.textContent()).toBe('10000.00'); // BAD: snapshot right now → ''
expect(await page.getByText('10000.00').isVisible()).toBe(true); // BAD: isVisible doesn't wait
await page.waitForTimeout(2000); // BAD: always 2 s, may be too short on CI

await expect(cash).toHaveText('10000.00'); // GOOD: retries for up to 5 s
await expect.poll(() => page.evaluate(() => sessionStorage.getItem('cash'))).toBe('10000.00'); // GOOD: retry for NON-locators
```

| Doesn't wait (snapshot) | Waits (retry)                   |
| ----------------------- | ------------------------------- |
| `locator.isVisible()`   | `expect(locator).toBeVisible()` |
| `locator.textContent()` | `expect(locator).toHaveText()`  |
| `locator.count()`       | `expect(locator).toHaveCount()` |
| any `expect(value)`     | `expect.poll(() => value)`      |

## 4. Waiting for hydration — `04_hydration.test.ts`

**Hydration** is the moment JavaScript attaches event handlers to HTML that's already on the screen. Before that, a button is visible and clickable for Playwright, but the click is **lost**.

Auto-waiting doesn't help: it checks that the element is _visible, enabled and stable_, not that it _works_.

```ts
await po.goto();
await po.selectTicker('MSFT'); // BAD: click before hydration, the panel never opens

await expect(po.cashBalance()).not.toBeEmpty(); // GOOD #1: wait for an "app is ready" signal
await po.selectTicker('MSFT');

await expect(async () => {
    // GOOD #2: no signal → retry action + check together
    await po.selectTicker('MSFT');
    await expect(po.currentPrice()).toBeVisible({ timeout: 500 });
}).toPass({ timeout: 5000 });
```

**How it's simulated:** the app uses jQuery and initializes instantly. `src/helpers/slowHydration.ts` intercepts `app.js` with `page.route` and wraps it in `setTimeout(..., 1500)`.

## 5 rules

1. `await` before every Playwright call.
2. Assert on the locator, not on a value you've read.
3. No `waitForTimeout`.
4. Locators describe what the user sees, not how the DOM is built.
5. Visible ≠ ready (hydration).

## Interview answers

**Q: What causes flaky tests and how do you fix them?**
Most flakiness in UI tests comes from timing: reading a value before the app has rendered it, fixed sleeps, or interacting before the page is hydrated. I use web-first assertions like `toHaveText` that retry until the condition is met, never `waitForTimeout`, and for hydration I wait for an app-specific ready signal or retry the action with `toPass()`.

**Q: What is the difference between `isVisible()` and `toBeVisible()`?**
`isVisible()` returns the state at this exact moment and doesn't wait. `await expect(locator).toBeVisible()` is a web-first assertion: it retries until the element is visible or the timeout expires. In assertions I always use the second one.

**Q: Have you seen a test pass when it shouldn't?**
Yes: an `async` callback inside `forEach`. `forEach` doesn't wait for promises, so the test function finished before the assertions even started and was reported as passed. In a real run, the abandoned click then failed the next test in the same worker with a foreign stack trace. The fix is a `for...of` loop with `await`; a lint rule like `no-floating-promises` catches it early.

**Q: Why not just add `waitForTimeout`?**
It is always too long locally and sometimes too short on CI, so you get both slow and flaky tests. It also hides the real condition you're waiting for. A web-first assertion waits exactly as long as needed.

**Q: What is hydration and why is it a testing problem?**
In SPAs, the server sends HTML first and JavaScript attaches the event handlers later. In between, elements are visible and enabled, so Playwright's auto-waiting is satisfied, but a click does nothing. You need to wait for a signal that the app is interactive, or retry the action together with its check.

## Self-check

1. Why does `forEach(async …)` give a green test?
2. What changes if you add `waitForTimeout(5000)` after the `forEach`?
3. Difference between `isVisible()` and `toBeVisible()`?
4. Why doesn't auto-waiting save you from the hydration problem?
5. When do you need `expect.poll`?
6. A test failed, and the stack trace points to another file. Where do you look?

<details><summary>Answers</summary>

1. `forEach` doesn't wait for the callbacks: the test ends before the checks start.
2. The test turns red: the pause lets the callbacks run inside the test.
3. `isVisible()` is a snapshot "right now"; `toBeVisible()` retries until the timeout.
4. The element is already visible and enabled, but the handlers aren't attached yet. Playwright checks DOM state, not event handlers.
5. When you check something that isn't a locator: a value from `sessionStorage`, an API response, a calculation.
6. In the test that ran before it in the same worker: it has an abandoned Promise (missing `await`, `forEach(async)`).
</details>
