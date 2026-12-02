import '@dotenvx/dotenvx/config';
import { defineConfig, devices } from '@playwright/test';
import type { ConfigOptions } from './src/fixtures/base.js';

const isCI = !!process.env.CI;

export default defineConfig<ConfigOptions>({
    testDir: './tests',
    fullyParallel: true,
    workers: isCI ? 1 : '50%',

    // CI safety nets
    forbidOnly: isCI, // a forgotten test.only fails the CI run instead of silently skipping everything else
    retries: isCI ? 2 : 0, // retry on CI only: locally you want to see failures immediately

    reporter: isCI ? [['list'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'on-failure' }]],

    use: {
        baseURL: process.env.BASE_URL,
        actionTimeout: 5000,

        // Debug artifacts: only when something goes wrong
        trace: 'on-first-retry', // full trace of the retried run (open with: npx playwright show-trace)
        screenshot: 'only-on-failure',
        video: 'retain-on-failure',

        // Headless by default. To watch the browser: npm run test:headed or npm run test:ui
        // Slow motion only on demand: SLOWMO=1000 npm run test:headed
        launchOptions: { slowMo: Number(process.env.SLOWMO ?? 0) },
    },

    webServer: {
        command: 'npm run start',
        url: 'http://localhost:3000/',
        reuseExistingServer: !isCI,
    },

    projects: [
        {
            name: 'chromium',
            use: {
                ...devices['Desktop Chrome'],
                failOnJSError: true,
            },
        },
    ],
});
