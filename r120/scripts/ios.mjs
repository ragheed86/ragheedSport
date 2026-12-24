// Fills the Xcode project with a fresh build of the screens: npm run ios. Then open ios/R120.xcodeproj; Xcode needs nothing else installed.
import { execSync } from 'node:child_process';
import { cpSync, existsSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
const app = 'ios/R120/public', pkg = 'ios/Packages/Capacitor', from = 'node_modules/@capacitor/ios';
if (!process.argv.includes('--no-build')) execSync('npx next build', { stdio: 'inherit', env: { ...process.env, BASE_PATH: '', NEXT_PUBLIC_NATIVE: '1' } });
rmSync(app, { recursive: true, force: true }); cpSync('out', app, { recursive: true });
for (const f of ['sw.js', 'manifest.webmanifest', '.nojekyll']) rmSync(join(app, f), { force: true });
if (!existsSync(join(app, 'index.html'))) throw Error('no build');
rmSync(pkg, { recursive: true, force: true }); for (const f of ['Package.swift', 'Sources', 'LICENSE']) cpSync(join(from, f), join(pkg, f), { recursive: true });
const size = (d) => readdirSync(d).reduce((n, f) => { const s = statSync(join(d, f)); return n + (s.isDirectory() ? size(join(d, f)) : s.size); }, 0);
console.log(`ios/R120.xcodeproj is ready: screens ${(size(app) / 1e6).toFixed(1)} MB`);
