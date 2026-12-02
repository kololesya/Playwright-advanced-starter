import { defineConfig, devices } from '@playwright/test';
import type {ConfigOptions} from "./tests/module2/pages/fixtures/base.js";
import '@dotenvx/dotenvx/config';

export default defineConfig <ConfigOptions>({
  
  testDir: './tests',
  reporter: 'html',
  fullyParallel: true,
  workers: process.env.CI ? 1 : '50%',
    
  use: {
    baseURL: process.env.BASE_URL,
    actionTimeout: 5000
    ,
    headless: false,
    launchOptions: { slowMo: 1000 },
  },

  webServer: {
    command: 'npm run start',
    url: 'http://localhost:3000/',
    reuseExistingServer: !process.env.CI,
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'],
      failOnJSError: true,
      },
    }
  ],
});
