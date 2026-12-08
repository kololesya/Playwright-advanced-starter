import { test } from '@fixtures/base2.js';
import { expect } from '@playwright/test';

//Prompt:
// Do not change or run anything. Review the existing Page Objects, fixtures, and one example test. Make a plan for a
// test that buys one share of MSFT, sells it, and opens the Analytics page. List the existing methods and page objects
// that could be used. Check what message the app actually displays when the portfolio is empty, and point out any
// contradiction between the message and the app’s state. Do not invent methods or expected text.
test.describe('Buy, sell and check analytics', { tag: '@trading' }, () => {
    test.beforeEach(async ({ stockPage }) => {
        await stockPage.goto();
        await stockPage.selectTicker('MSFT');
    });

    test('Buy and sell one MSFT, portfolio empty, Analytics reports empty portfolio', async ({
        stockPage,
        analyticsPage,
    }) => {
        // Market prices regenerate on every page load: buy and sell must happen in the same load
        const price = await test.step('Read the market price', async () => {
            return stockPage.getCurrentPrice();
        });

        await test.step('Buy 1 share at the market price', async () => {
            await stockPage.createOrder({ price: String(price), quantity: '1', side: 'Buy' });

            await expect(stockPage.cashBalance()).toHaveText((10_000 - price).toFixed(2));
            await expect(stockPage.portfolioRows()).toHaveCount(1);
        });

        // Same price as the buy: zero P&L, so cash returns to the starting balance
        await test.step('Sell 1 share at the same price', async () => {
            await stockPage.createOrder({ price: String(price), quantity: '1', side: 'Sell' });

            await expect(stockPage.actionError()).toBeEmpty();
            await expect(stockPage.cashBalance()).toHaveText('10000.00');
            await expect(stockPage.portfolioRows()).toHaveCount(0);
        });

        await test.step('Analytics reports an empty portfolio', async () => {
            await stockPage.navigation.clickAnalyticsLink();

            // The "Portfolio" heading exists on both pages, so it can't prove we left Trade
            await expect(analyticsPage.page).toHaveTitle('Analytics');
            await expect(analyticsPage.analyticsMessage()).toHaveText('Your portfolio is currently empty.');
        });
    });
});
