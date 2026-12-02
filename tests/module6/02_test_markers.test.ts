import { test } from '@fixtures/base2.js';
import { expect } from '@playwright/test';

/**
 * Beyond the course: test markers (skip, fixme, fail, slow, tags, annotations)
 *
 * Every non-running or non-passing test must say WHY. Pick the right marker:
 *
 *   test.skip(cond, reason)  not applicable here (wrong browser, environment, feature flag)
 *   test.fixme(...)          we know it's broken or unfinished; don't even run it
 *   test.fail(...)           known bug: run it and EXPECT failure; alerts you when the bug is fixed
 *   test.slow()              legitimately long test: triples the timeout
 *   { tag: '@quarantine' }   flaky test, excluded with: npm run test:no-quarantine
 *   { annotation: {...} }    link to a ticket; shown in the HTML report
 */

test.describe('Selling stocks', () => {
    test.beforeEach(async ({ stockPage }) => {
        await stockPage.goto();
        await stockPage.selectTicker('MSFT');
    });

    test('Selling more shares than owned is rejected', async ({ stockPage }) => {
        const price = await stockPage.getCurrentPrice();

        await stockPage.createOrder({ price: String(price), quantity: '1', side: 'Sell' });

        await expect(stockPage.actionError()).toHaveText('Not enough stock in portfolio.');
    });

    // REAL BUG in app/app.js placeOrder(): on a sell, totalValue is reduced by the SELL value,
    // and avgPrice is not recalculated. After buying 2 @ P and selling 1 @ 1.05·P,
    // the row shows Avg Price = P but Total Value = 0.95·P (should be 1 × P).
    // test.fail: the test runs and is expected to fail. Once the bug is fixed,
    // Playwright reports "Expected to fail, but passed", a reminder to remove the marker.
    test.fail(
        'A partial sell keeps Total Value equal to Quantity × Avg Price',
        {
            tag: '@known-bug',
            annotation: {
                type: 'issue',
                description: 'app.js placeOrder(): sell reduces totalValue by sell value, not by cost basis',
            },
        },
        async ({ stockPage }) => {
            const price = await stockPage.getCurrentPrice();
            await stockPage.createOrder({ price: String(price), quantity: '2', side: 'Buy' });

            await stockPage.selectTicker('MSFT');
            const sellPrice = Math.round(price * 1.05); // within the allowed ±10% range
            await stockPage.createOrder({ price: String(sellPrice), quantity: '1', side: 'Sell' });

            const row = stockPage.portfolioRows().filter({ hasText: 'MSFT' });
            const cells = row.getByRole('cell');
            await expect(cells.nth(1)).toHaveText('1');

            const avgPrice = Number((await cells.nth(2).innerText()).replace('$', ''));
            await expect(cells.nth(3)).toHaveText(`$${(1 * avgPrice).toFixed(2)}`);
        },
    );

    // The feature doesn't exist yet: fixme keeps the scenario visible in the report without running it.
    test.fixme('An order history entry is shown after each trade', async () => {
        // TODO: implement when the app gets an order history panel
    });

    test('Conditional skip: runs only in Chromium', async ({ browserName, stockPage }) => {
        test.skip(browserName !== 'chromium', 'Demo: the condition is evaluated at runtime');

        await expect(stockPage.currentPrice()).toBeVisible();
    });
});
