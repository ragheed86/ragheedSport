// Copies www/ to docs/ and writes the service worker that keeps the app working offline. Usage: node tools/build-web.mjs
import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';
fs.rmSync('docs',{recursive:true,force:true});fs.cpSync('www','docs',{recursive:true});fs.rmSync('docs/vendor/native.js',{force:true});
const files=fs.readdirSync('docs',{recursive:true}).filter(f=>fs.statSync(path.join('docs',f)).isFile()).sort(),h=createHash('sha256');
for(const f of files)h.update(f).update(fs.readFileSync(path.join('docs',f)));
const v='habl-'+h.digest('hex').slice(0,12);
fs.writeFileSync('docs/sw.js',`const V=${JSON.stringify(v)},FILES=${JSON.stringify(['./',...files])};
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('habl-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith(caches.open(V).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
`);
fs.writeFileSync('docs/.nojekyll','');console.log(v,files.length+' files');
