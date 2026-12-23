import { defineConfig } from '@playwright/test';
const base = '/ragheedSport';
export default defineConfig({
  testDir: 'e2e', timeout: 60_000, workers: 2, reporter: 'list',
  use: { baseURL: `http://127.0.0.1:3121${base}/`, viewport: { width: 390, height: 844 }, hasTouch: true, locale: 'ar', timezoneId: 'Asia/Riyadh', launchOptions: { ...(process.env.CHROMIUM && { executablePath: process.env.CHROMIUM }), args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] } },
  webServer: { command: `BASE_PATH=${base} node scripts/serve.mjs 3121`, url: `http://127.0.0.1:3121${base}/`, reuseExistingServer: true },
});
