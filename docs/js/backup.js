// One file with all numbers and photos: "HABL1", length of the JSON part, the JSON, then the photos one after the other.
import {S,save,load,keys,get,put} from './store.js';
const day=/^\d{4}-\d\d-\d\d$/,num=v=>Number.isFinite(+v)?+v:0;
const nums=(o,k=day)=>Object.fromEntries(Object.entries(o||{}).filter(([a,b])=>k.test(a)&&Number.isFinite(+b)).map(([a,b])=>[a,+b]));
// a file can come from anywhere, so only known fields of the right type are taken
export function clean(o){
  const r={};if(!day.test(o?.start))throw Error('backup');
  r.start=o.start;for(const k of['w0','goal','protein','pull'])r[k]=num(o[k]);
  for(const k of['weight','waist','eaten','steps'])r[k]=nums(o[k]);
  r.best=nums(o.best,/^[kpr][1-6]$/);r.sleep={};r.days={};
  for(const[k,v]of Object.entries(o.sleep||{}))if(day.test(k)&&v)r.sleep[k]={from:num(v.from),to:num(v.to),min:num(v.min),wakes:num(v.wakes),awake:num(v.awake),src:v.src==='hand'?'hand':'health',gaps:(Array.isArray(v.gaps)?v.gaps:[]).map(g=>[num(g?.[0]),num(g?.[1])])};
  for(const[k,v]of Object.entries(o.days||{}))if(/^\d{1,3}$/.test(k)&&v)r.days[k]={fin:!!v.fin,sets:nums(v.sets,/^[a-z-]+$/)};
  if(/^\d\d:\d\d$/.test(o.remind))r.remind=o.remind;r.mute=!!o.mute;
  if(/^[\w-]+\.apps\.googleusercontent\.com$/.test(o.gid))r.gid=o.gid;
  return r;
}
export async function pack(){
  const files=[],parts=[];for(const k of await keys('photo')){const b=await get('photo',k);files.push({k,size:b.size});parts.push(b)}
  const head=new TextEncoder().encode(JSON.stringify({state:S,files})),len=new DataView(new ArrayBuffer(4));len.setUint32(0,head.length);
  return new Blob(['HABL1',len.buffer,head,...parts],{type:'application/octet-stream'});
}
export async function unpack(file){
  if(await file.slice(0,5).text()!=='HABL1')throw Error('backup');
  const n=new DataView(await file.slice(5,9).arrayBuffer()).getUint32(0),j=JSON.parse(await file.slice(9,9+n).text()),st=clean(j.state);
  let at=9+n,c=0;const list=[];
  for(const f of j.files||[]){const size=num(f.size);if(size<1||at+size>file.size)throw Error('backup');if(/^\d{4}-\d\d-\d\d:(face|body)$/.test(f.k))list.push([f.k,at,size]);at+=size}
  for(const[k,a,s]of list){await put('photo',k,new Blob([await file.slice(a,a+s).arrayBuffer()],{type:'image/jpeg'}));c++}
  Object.assign(S,st);save();return c;
}
