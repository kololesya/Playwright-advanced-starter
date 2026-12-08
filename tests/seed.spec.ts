import { PageFactory } from '@pages/PageFactory.js';
import { test } from '@playwright/test';

test.describe('Application seed', () => {
    test('seed', async ({ page }) => {
        const { stockTradingPage } = new PageFactory(page);
        await stockTradingPage.goto();
    });
});
