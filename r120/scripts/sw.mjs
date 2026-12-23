// After `next build`: writes out/sw.js, which keeps the whole app usable offline. The large camera model is cached the first time it is used.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
const root = 'out', files = [];
// Beside version 1 (in /v2) its offline copy is left alone; at its old address it is replaced.
const old = (process.env.BASE_PATH ?? '').endsWith('/v2') ? 'none' : 'habl';
const walk = (d) => { for (const n of readdirSync(d)) { const f = join(d, n); if (statSync(f).isDirectory()) walk(f); else files.push(relative(root, f).split('\\').join('/')); } };
walk(root);
const list = files.filter((f) => !/^(vendor\/|sw\.js$|\.nojekyll$)|\.map$/.test(f)).sort(), h = createHash('sha256');
for (const f of list) h.update(f).update(readFileSync(join(root, f)));
const v = h.digest('hex').slice(0, 12), urls = list.map((f) => (f === 'index.html' ? './' : f.endsWith('/index.html') ? f.slice(0, -10) : f));
writeFileSync(join(root, 'sw.js'), `const V='r120-${v}',M='r120-model-1',U=${JSON.stringify(urls)};
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(V);for(let i=0;i<U.length;i+=12)await Promise.all(U.slice(i,i+12).map(async u=>{const r=await fetch(u,{cache:'reload'});if(!r.ok)throw Error(u);await c.put(u,r)}));
// Version 1 used this same address; take over from it at once. Between R120 versions, wait until the app is closed.
if((await caches.keys()).some(k=>k.startsWith('${old}')))await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('${old}')||(k.startsWith('r120-')&&k!==V&&k!==M))await caches.delete(k);await clients.claim()})()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(registration.scope))return;
const model=u.pathname.includes('/vendor/');e.respondWith((async()=>{const c=await caches.open(model?M:V),k=u.origin+u.pathname,hit=await c.match(k);if(hit)return hit;
try{const r=await fetch(e.request);if(model&&r.status===200)await c.put(k,r.clone());return r}catch(x){if(e.request.mode==='navigate'){const h=await c.match(k.endsWith('/')?k:k+'/')||await c.match('./');if(h)return h}throw x}})())});
`);
console.log(`sw.js ${v}: ${list.length} files, ${(list.reduce((n, f) => n + statSync(join(root, f)).size, 0) / 1e6).toFixed(1)} MB offline`);
