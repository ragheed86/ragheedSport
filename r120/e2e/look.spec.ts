import { test } from '@playwright/test';
import { onboard, ROUTES, seed } from './fixture';
/* Pictures of every screen for comparing with the design: LOOK=folder LOOK_ROUTES=,workout/ LOOK_W=402 npx playwright test look */
test('look', async ({ browser }) => {
  test.skip(!process.env.LOOK); test.setTimeout(400_000); const w = Number(process.env.LOOK_W ?? 402), c = await browser.newContext({ viewport: { width: w, height: 874 }, deviceScaleFactor: Number(process.env.LOOK_X ?? 1), hasTouch: true, locale: 'ar', timezoneId: 'Asia/Riyadh' }), p = await c.newPage(); await onboard(p); await seed(p, { theme: process.env.LOOK_THEME ?? 'dark', lang: process.env.LOOK_LANG ?? 'ar', level: { kettlebell: 1, rope: 0, bar: 0 } }); 
  for (const r of process.env.LOOK_ROUTES?.split(',') ?? ROUTES) { await p.goto('./' + r); await p.locator('h1').first().waitFor({ state: 'attached' }); await p.waitForTimeout(700); const n = r.replace(/\W+/g, '-') || 'today'; await p.screenshot({ path: `${process.env.LOOK}/${n}.png` }); if (process.env.LOOK_FULL) await p.screenshot({ path: `${process.env.LOOK}/${n}-full.png`, fullPage: true }); }
});
