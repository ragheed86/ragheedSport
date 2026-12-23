// Draws the app icon with the same type as the app: node scripts/icons.mjs
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
const font = readFileSync('node_modules/@fontsource/saira-extra-condensed/files/saira-extra-condensed-latin-700-normal.woff2').toString('base64');
const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined }), p = await b.newPage();
for (const n of [180, 192, 512]) {
  await p.setViewportSize({ width: n, height: n });
  await p.setContent(`<style>@font-face{font-family:S;src:url(data:font/woff2;base64,${font})}*{margin:0}body{width:${n}px;height:${n}px;background:#111211;overflow:hidden;font:700 ${n * 0.72}px/1 S;color:#f4f1e8;display:grid;place-items:center;letter-spacing:-.02em}i{position:absolute;inset:auto 0 0;height:14%;background:#ff572d}span{transform:translateY(-8%)}</style><span>120</span><i></i>`);
  await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: `public/icon-${n}.png` });
}
await b.close();
