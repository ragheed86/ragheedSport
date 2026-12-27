import { test } from '@playwright/test';
import { onboard, seed } from './fixture';
/* Pictures of the working screens: player, rest, daily kettlebell, camera, photo. LOOK=folder npx playwright test look2 */
test('look inside', async ({ browser }) => {
  test.skip(!process.env.LOOK); test.setTimeout(400_000); const c = await browser.newContext({ viewport: { width: Number(process.env.LOOK_W ?? 402), height: 874 }, deviceScaleFactor: Number(process.env.LOOK_X ?? 1), hasTouch: true, locale: 'ar', timezoneId: 'Asia/Riyadh', permissions: ['camera'] }), p = await c.newPage(), b = (n: string | RegExp) => p.getByRole('button', { name: n, exact: true }), s = async (n: string) => { await p.waitForTimeout(500); await p.screenshot({ path: `${process.env.LOOK}/${n}.png` }); }; await onboard(p); await seed(p, { level: { kettlebell: 1, rope: 0, bar: 0 }, theme: process.env.LOOK_THEME ?? 'dark', lang: process.env.LOOK_LANG ?? 'ar' });
  await p.goto('./play/?t=kb-1'); await b('ابدأ').waitFor(); await s('p0'); await b('ابدأ').click(); await s('p1'); await b('تمّت').click(); await s('p2');
  await p.goto('./rounds/'); await b('ابدأ').waitFor(); await p.waitForTimeout(1500); await s('r0'); await b('ابدأ').click(); await b('ابدأ بدون الظل').and(p.locator(':enabled')).click({ timeout: 90000 }); await p.waitForTimeout(6500); await s('r1'); await b('تمّت').click(); await s('r2');
  await p.goto('./camera/'); await b('افتح الكاميرا').click(); await b('ابدأ بدون الظل').waitFor({ timeout: 90000 }); await s('c0'); await b('ابدأ بدون الظل').click(); await p.waitForTimeout(7500); await s('c1');
  await p.goto('./transformation/'); await b('سلفي اليوم').click(); await p.locator('video').waitFor(); await p.waitForTimeout(1500); await s('t1');
});
