import { defineConfig } from '@playwright/test';
// The iPhone build in a browser, with a stand-in for the phone: checks the screens that only exist in the app. Run `npm run ios` first.
export default defineConfig({
  testDir: 'e2e-native', timeout: 60_000, workers: 2, reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:3125/', viewport: { width: 390, height: 844 }, hasTouch: true, locale: 'ar', timezoneId: 'Asia/Riyadh', launchOptions: { ...(process.env.CHROMIUM && { executablePath: process.env.CHROMIUM }), args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } },
  webServer: { command: 'ROOT=ios/R120/public node scripts/serve.mjs 3125', url: 'http://127.0.0.1:3125/', reuseExistingServer: true },
});
