import { expect, test } from '@fixtures/base.js';

// The demo app has planted problems: a 404 for non-existing.js and `throw new Error('something happened')`.
// The `page` fixture from base.ts monitors JS errors and HTTP statuses, so these tests MUST fail.
// test.fail() documents that: the run stays green, and if the monitoring ever stops catching
// the planted errors, Playwright reports "Expected to fail, but passed".
const plantedErrors = {
    type: 'expected failure',
    description: 'Monitoring must catch the planted 404 and JS error in the demo app',
};

test.fail(
    'Stock page fixture provides the StockTradingPage object',
    { annotation: plantedErrors },
    async ({ stockPage }) => {
        await stockPage.goto();
        await stockPage.selectTicker('MSFT');

        await expect(stockPage.currentPrice()).toBeVisible();
    },
);

test.fail(
    'Analytics page fixture provides the AnalyticsPage object',
    { annotation: plantedErrors },
    async ({ analyticsPage }) => {
        await analyticsPage.open();
    },
);
