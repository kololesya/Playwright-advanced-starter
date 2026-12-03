import { test } from '@fixtures/base2.js';
import { expect } from '@playwright/test';

/**
 * Lecture: File-level tips
 *   1. Title template agreed by the team: "<most important action or aspect>, <expected outcome>".
 *      Titles should be distinguishable as a GROUP; AI agents read them too.
 *   2. Put tests inside test.describe: the group title adds context for humans and AI,
 *      and the IDE can run the whole group (double green arrow).
 *
 * Lecture: Project-level tips
 *   3. Tags for groupings that don't follow the folder structure: npm run test:smoke.
 *
 * Beyond the course
 *   4. Shared setup goes to beforeEach, not copy-pasted into every test.
 *   5. test.step groups actions in the report: you see WHICH step failed, not just a line number.
 */

test.describe('Buying stocks', { tag: '@trading' }, () => {
    test.beforeEach(async ({ stockPage }) => {
        await stockPage.goto();
        await stockPage.selectTicker('MSFT');
    });

    test('Buy 2 stocks, cash and portfolio updated', { tag: '@smoke' }, async ({ stockPage }) => {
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

    test('Buy more than cash allows, rejected, cash and portfolio unchanged', async ({ stockPage }) => {
        const price = await stockPage.getCurrentPrice();
        const tooMany = Math.floor(10_000 / price) + 1;

        await stockPage.createOrder({ price: String(price), quantity: String(tooMany), side: 'Buy' });

        await expect(stockPage.actionError()).toHaveText('Insufficient cash');
        await expect(stockPage.cashBalance()).toHaveText('10000.00');
        await expect(stockPage.portfolioRows()).toHaveCount(0);
    });
});
