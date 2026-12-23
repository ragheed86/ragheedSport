// Everything stays on the phone: numbers in localStorage, photos and videos in IndexedDB.
// In the iPhone app a copy also goes to the app's folder in Files, and is read back if the web storage is ever cleared.
export const native=()=>window.Native||null;
const KEY='habl120';
const blank=()=>({v:1,start:'',w0:0,goal:0,protein:0,bell:0,pull:0,days:{},weight:{},waist:{},eaten:{},sleep:{},steps:{},best:{},remind:'08:00',mute:false,linked:false,gid:'',pulled:0,backed:0,easyOff:''});
export let S=blank();
export const iso=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export const parse=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d,12)};
export const addDays=(s,n)=>{const d=parse(s);d.setDate(d.getDate()+n);return iso(d)};
export const dayOf=s=>Math.round((parse(s)-parse(S.start))/864e5)+1;
export const today=()=>Math.max(1,Math.min(120,S.start?dayOf(iso()):1));
let tm;
export function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}
  const N=native();if(N){clearTimeout(tm);tm=setTimeout(()=>N.Filesystem.writeFile({path:'backup.json',data:JSON.stringify(S),directory:'DOCUMENTS',encoding:'utf8'}).catch(()=>{}),800)}}
export async function load(){
  let raw=null;try{raw=localStorage.getItem(KEY)}catch{}
  const N=native();
  if(!raw&&N)try{raw=(await N.Filesystem.readFile({path:'backup.json',directory:'DOCUMENTS',encoding:'utf8'})).data}catch{}
  if(raw)try{S=Object.assign(blank(),JSON.parse(raw))}catch{}
  if(N)restorePhotos(N).catch(()=>{});
}
let dbp;const mem={photo:new Map(),video:new Map()};
const db=()=>dbp??=new Promise(r=>{try{const q=indexedDB.open(KEY,1);q.onupgradeneeded=()=>{q.result.createObjectStore('photo');q.result.createObjectStore('video')};q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)}catch{r(null)}});
async function tx(st,mode,f){const d=await db();if(!d)return null;return new Promise((r,j)=>{const t=d.transaction(st,mode),q=f(t.objectStore(st));t.oncomplete=()=>r(q.result);t.onerror=t.onabort=()=>j(t.error)})}
const b64=b=>new Promise(r=>{const f=new FileReader;f.onload=()=>r(f.result.split(',')[1]);f.readAsDataURL(b)});
const file=k=>'photos/'+k.replace(':','_')+'.jpg';
// stored as bytes: older iPhones lose blobs kept in IndexedDB
export async function put(st,k,blob){
  const v={type:blob.type,buf:await blob.arrayBuffer()};
  if(await db())await tx(st,'readwrite',o=>o.put(v,k));else mem[st].set(k,v);
  const N=native();if(N&&st==='photo')await N.Filesystem.writeFile({path:file(k),data:await b64(blob),directory:'DOCUMENTS',recursive:true}).catch(()=>{})}
export async function get(st,k){const v=await db()?await tx(st,'readonly',o=>o.get(k)):mem[st].get(k);return v?new Blob([v.buf],{type:v.type}):null}
export async function del(st,k){if(await db())await tx(st,'readwrite',o=>o.delete(k));else mem[st].delete(k);
  const N=native();if(N&&st==='photo')await N.Filesystem.deleteFile({path:file(k),directory:'DOCUMENTS'}).catch(()=>{})}
export async function keys(st){return((await db()?await tx(st,'readonly',o=>o.getAllKeys()):[...mem[st].keys()])||[]).sort()}
async function restorePhotos(N){
  const have=new Set(await keys('photo')),{files}=await N.Filesystem.readdir({path:'photos',directory:'DOCUMENTS'});
  for(const f of files){const k=f.name.replace('_',':').replace('.jpg','');if(have.has(k)||!/^\d{4}-\d\d-\d\d:(face|body)$/.test(k))continue;
    const{data}=await N.Filesystem.readFile({path:'photos/'+f.name,directory:'DOCUMENTS'});
    const buf=Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer;await tx('photo','readwrite',o=>o.put({type:'image/jpeg',buf},k))}}
