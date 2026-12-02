# Module 2. Implementing the POM pattern

🇷🇺 Russian version: [NOTES.md](NOTES.md)

> **Key idea:** the test says **WHAT** we check ("buy MSFT"); the Page Object knows **HOW** to do it (which locators, which clicks in which order). When the markup changes, you fix one place instead of 30 tests.

## Lectures

| Lecture                                 | Takeaway                                                                                                     |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| POM: One pattern, many variations       | POM is not one template but a ladder of levels. The higher the level, the fewer details in the test          |
| Using AI to write scripts without POM   | Without context, AI generates raw scripts: locators get copied into every test                               |
| **Level 1: Encapsulating the locators** | Locators move into the page class                                                                            |
| **Level 2: Encapsulating the actions**  | Sequences of actions become methods                                                                          |
| **Level 3: Encapsulating assertions**   | Assertions also become page methods, but carefully (see below)                                               |
| Using AI with POM                       | Give AI your Page Objects as context, and generated tests reuse the methods instead of creating new locators |
| Breaking up page classes                | Shared parts (navigation) move into components                                                               |
| Creating custom types                   | Test data gets a type (`Order`)                                                                              |
| Creating a page factory                 | One object creates all pages at once                                                                         |

## POM levels in your code

Before (`module1/sample.test.ts`): everything is in the test.

```ts
await page.getByTestId('stock-list').getByRole('listitem').filter({ hasText: 'MSFT' }).click();
```

**Level 1, locators** (`src/pages/StockTradingPage.ts`): the test still clicks, but doesn't know the selectors.

```ts
tickerItem(ticker: string): Locator {
    return this.page.getByTestId('stock-list').getByRole('listitem').filter({ hasText: ticker });
}
// test:
await stockTradingPage.tickerItem('MSFT').click();
```

**Level 2, actions**: the test reads like a scenario.

```ts
async selectTicker(ticker: string) { await this.tickerItem(ticker).click(); }
async createOrder(order: Order) { /* fill price, fill qty, Buy/Sell */ }
// test:
await stockTradingPage.selectTicker('MSFT');
await stockTradingPage.createOrder({ price: '100', quantity: '1', side: 'Buy' });
```

**Level 3, assertions**: a method like `expectInsufficientCash()`. Downside: the check is hidden, and you can no longer see from the test what it verifies. Common compromise: keep assertions in tests; move only repeated composite checks into the PO.

> **Why are locators methods, not fields?** `tickerItem('MSFT')` takes a parameter. Also, a Locator is lazy: it finds the element at action time, so a method caches nothing and is always up to date.

## Components: breaking up pages

`NavigationSection.ts`: the navigation exists on both pages, so it is a separate class that a page _contains_:

```ts
export class StockTradingPage {
    readonly navigation: NavigationSection;
    constructor(page: Page) {
        this.navigation = new NavigationSection(page);
    }
}
// test:
await stockTradingPage.navigation.clickAnalyticsLink();
```
This is **composition** ("the page has a menu"), not inheritance.

## Custom types

`src/models/Order.ts`:

```ts
export interface Order {
    price: string;
    quantity: string;
    side: 'Buy' | 'Sell'; // union type: a typo like 'buy' won't compile
}
```
Instead of `createOrder(price, qty, side, ...)` with many parameters, you pass one object: readable and easy to extend.

## Page Factory

`src/pages/PageFactory.ts`:

```ts
export class PageFactory {
    readonly stockTradingPage: StockTradingPage;
    readonly analyticsPage: AnalyticsPage;
    constructor(page: Page) {
        /* new ... for each page */
    }
}
// test:
const { stockTradingPage, analyticsPage } = new PageFactory(page);
```
Downside: you still write `new PageFactory(page)` in every test. Module 3 (fixtures) removes that line too.

## Pitfalls

- `getCashBalance()` returns a number, a snapshot at call time. `expect(await po.getCashBalance()).toBe(x)` does not retry. If the value changes asynchronously, prefer `await expect(po.cashBalance()).toHaveText(...)` (module 4).
- `getCurrentPrice()` throws a clear error if the price is empty. Validation inside the PO saves time when analyzing failures.

## Interview answers

**Q: What is the Page Object Model and why use it?**
POM separates _what_ a test checks from _how_ it interacts with the page. Each page or component gets a class that holds its locators and actions. Tests become readable, and when the UI changes I update one class instead of every test.

**Q: Should assertions live in page objects?**
Mostly no. I keep assertions in the test so it is clear what it verifies. I put only reusable composite checks into the page object, for example "the order was rejected", if many tests need exactly that.

**Q: How do you handle elements that appear on several pages, like a header?**
I extract them into a component class, for example `NavigationSection`, and each page that has it holds an instance. That's composition, so there's no duplication and no deep inheritance chain.

**Q: Why return a `Locator` from a method instead of storing the element?**
Locators are lazy: they resolve the element at the moment of the action, and they support parameters, like a ticker name. So they never go stale.

## Self-check

1. Why is Level 2 better than Level 1? What changes in the test?
2. Why is `NavigationSection` a separate class rather than methods in every page?
3. Which problem does PageFactory not solve?

<details><summary>Answers</summary>

1. The test describes intent (`selectTicker`, `createOrder`), not clicks. The order of actions lives in one place.
2. Navigation is shared between pages; without a component, its locators would be duplicated in every class.
3. Object creation still happens inside each test. Fixtures move it into the infrastructure.
</details>
