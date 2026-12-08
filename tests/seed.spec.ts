import { test } from '@playwright/test';
import { PageFactory } from '@pages/PageFactory.js';

test.describe('Application seed', () => {
  test('seed', async ({ page }) => {
    const { stockTradingPage } = new PageFactory(page);
    await stockTradingPage.goto();
  });
});