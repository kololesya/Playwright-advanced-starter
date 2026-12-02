import { test } from '@fixtures/base2.js';
import { expect } from '@playwright/test';

/**
 * Lecture: File-level tips
 *
 * 1. Group related tests with test.describe: the report and `--grep` work on the group.
 * 2. Tag tests ({ tag: '@smoke' }) to run subsets: npm run test:smoke.
 * 3. Shared setup goes to beforeEach, not copy-pasted into every test.
 * 4. One behavior per test, named as "<action> <expected result>".
 * 5. test.step groups actions in the report: you see WHAT failed, not just a line number.
 */

test.describe('Buying stocks', { tag: '@trading' }, () => {
    test.beforeEach(async ({ stockPage }) => {
        await stockPage.goto();
        await stockPage.selectTicker('MSFT');
    });

    test('A successful buy reduces cash and adds a portfolio row', { tag: '@smoke' }, async ({ stockPage }) => {
        // test.step can return a value, so data flows between steps
        const price = await test.step('Read the market price', async () => {
            return stockPage.getCurrentPrice();
        });

        await test.step('Buy 2 shares at the market price', async () => {
            await stockPage.createOrder({ price: String(price), quantity: '2', side: 'Buy' });
        });

        await test.step('Cash and portfolio are updated', async () => {
            await expect(stockPage.cashBalance()).toHaveText((10_000 - price * 2).toFixed(2));
            await expect(stockPage.portfolioRows()).toHaveCount(1);
        });
    });

    test('A buy exceeding the cash balance is rejected', async ({ stockPage }) => {
        const price = await stockPage.getCurrentPrice();
        const tooMany = Math.floor(10_000 / price) + 1;

        await stockPage.createOrder({ price: String(price), quantity: String(tooMany), side: 'Buy' });

        await expect(stockPage.actionError()).toHaveText('Insufficient cash');
        await expect(stockPage.portfolioRows()).toHaveCount(0);
    });
});
