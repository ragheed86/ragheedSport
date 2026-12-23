// Builds for GitHub Pages and replaces ../docs with the result, or only ../docs/v2 with `npm run site -- v2`. This changes the live site once pushed to main: run it only after approval.
import { execSync } from 'node:child_process';
import { cpSync, rmSync } from 'node:fs';
const beside = process.argv[2] === 'v2', to = beside ? '../docs/v2' : '../docs';
execSync('npm run build', { stdio: 'inherit', env: { ...process.env, BASE_PATH: (process.env.BASE_PATH ?? '/ragheedSport') + (beside ? '/v2' : '') } });
rmSync(to, { recursive: true, force: true }); cpSync('out', to, { recursive: true });
