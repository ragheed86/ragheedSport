import type { NextConfig } from 'next';
// Static export: the whole app runs in the browser, so any static host works. BASE_PATH is the sub-folder on GitHub Pages.
const base = process.env.BASE_PATH ?? '';
export default { output: 'export', basePath: base, trailingSlash: true, images: { unoptimized: true }, env: { NEXT_PUBLIC_BASE: base } } as NextConfig;
