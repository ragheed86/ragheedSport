// Draws the app icon with the same type as the app: node scripts/icons.mjs
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
const font = readFileSync('src/fonts/r120-digits.woff2').toString('base64');
const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined }), p = await b.newPage();
for (const n of [180, 192, 512, 1024]) {
  await p.setViewportSize({ width: n, height: n });
  await p.setContent(`<style>@font-face{font-family:S;src:url(data:font/woff2;base64,${font})}*{margin:0}body{width:${n}px;height:${n}px;background:#101211;overflow:hidden;font:400 ${n * 0.42}px/1 S;color:#f5f2ea;display:flex;align-items:center;justify-content:center}span{transform:skewX(-10deg)}i{width:${n * 0.055}px;height:${n * 0.56}px;margin-left:${n * 0.05}px;background:#d9ff43;transform:skewX(-22deg)}</style><span>120</span><i></i>`);
  await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: n === 1024 ? 'ios/R120/Assets.xcassets/AppIcon.appiconset/icon-1024.png' : `public/icon-${n}.png` });
}
await b.close();
