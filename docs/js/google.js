// Google Health in the browser: the Fitbit band's sleep, weight and steps, straight from Google to this phone.
// The sign-in returns a one-hour read-only token in the address; it is kept for this visit only.
import {S,save,iso} from './store.js';
import {nights} from './health.js';
const API='https://health.googleapis.com/v4/users/me/dataTypes/',SC='https://www.googleapis.com/auth/googlehealth.';
export const here=()=>location.origin+location.pathname.replace(/index\.html$/,'');
export const validId=s=>/^[\w-]+\.apps\.googleusercontent\.com$/.test(s);
let tok=null;
try{const t=JSON.parse(sessionStorage.getItem('gh'));if(t?.exp>Date.now())tok=t}catch{}
export function signIn(){
  const st=crypto.randomUUID();localStorage.setItem('ghs',st);
  location.assign('https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({client_id:S.gid,redirect_uri:here(),response_type:'token',state:st,include_granted_scopes:'false',
    scope:['sleep','health_metrics_and_measurements','activity_and_fitness'].map(x=>SC+x+'.readonly').join(' ')}));
}
// call once at start: true if this load is the way back from a sign-in, false if it was refused, null otherwise
export function returned(){
  const h=new URLSearchParams(location.hash.slice(1));if(!h.has('state'))return null;
  history.replaceState(null,'',location.pathname);
  const ok=h.get('state')===localStorage.getItem('ghs');localStorage.removeItem('ghs');
  if(!ok||!h.get('access_token'))return false;
  tok={t:h.get('access_token'),exp:Date.now()+(+h.get('expires_in')||3600)*1000-60000};
  try{sessionStorage.setItem('gh',JSON.stringify(tok))}catch{}
  return true;
}
export const ready=()=>!!tok&&tok.exp>Date.now();
async function call(path,body){
  const r=await fetch(API+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+tok.t,...(body&&{'Content-Type':'application/json'})},body:body&&JSON.stringify(body)});
  if(r.status===401){tok=null;sessionStorage.removeItem('gh')}
  if(!r.ok)throw Error('google '+r.status);return r.json();
}
async function pages(type,filter){
  let out=[],page='';
  for(let i=0;i<12;i++){const j=await call(`${type}/dataPoints:reconcile?`+new URLSearchParams({filter,...(type==='weight'&&{pageSize:1000}),...(page&&{pageToken:page})}));
    out=out.concat(j.dataPoints||[]);page=j.nextPageToken;if(!page)break}
  return out;
}
const STAGE={LIGHT:'light',DEEP:'deep',REM:'rem',ASLEEP:'asleep',RESTLESS:'asleep',AWAKE:'awake'};
export const toSamples=pts=>pts.filter(p=>p.sleep?.interval).map(({sleep:s})=>({startDate:s.interval.startTime,endDate:s.interval.endTime,sleepState:'asleep',
  stages:(s.stages||[]).map(x=>({startDate:x.startTime,endDate:x.endTime,stage:STAGE[x.type]}))}));
export async function pull(days=30){
  const from=new Date();from.setDate(from.getDate()-days);const d=x=>({date:{year:x.getFullYear(),month:x.getMonth()+1,day:x.getDate()}}),tom=new Date();tom.setDate(tom.getDate()+1);
  const got={sleep:0,weight:0,steps:0},bad=[];
  const each=async(n,f)=>{try{await f()}catch(e){console.error(e);bad.push(n)}};
  await Promise.all([
    each('sleep',async()=>{const n=nights(toSamples(await pages('sleep',`sleep.interval.civil_end_time >= "${iso(from)}"`)));Object.assign(S.sleep,n);got.sleep=Object.keys(n).length}),
    each('weight',async()=>{for(const p of await pages('weight',`weight.sample_time.civil_time >= "${iso(from)}"`)){const w=p.weight;if(!w?.weightGrams)continue;S.weight[iso(new Date(w.sampleTime.physicalTime))]=Math.round(w.weightGrams/100)/10;got.weight++}}),
    each('steps',async()=>{const a=new Date();a.setDate(a.getDate()-Math.min(days,88));const j=await call('steps/dataPoints:dailyRollUp',{range:{start:d(a),end:d(tom)},windowSizeDays:1});
      for(const p of j.rollupDataPoints||[]){const c=p.civilStartTime?.date,n=+p.steps?.countSum;if(c&&n){S.steps[`${c.year}-${String(c.month).padStart(2,'0')}-${String(c.day).padStart(2,'0')}`]=n;got.steps++}}})]);
  if(bad.length===3)throw Error('google');
  S.pulled=Date.now();save();return{...got,bad};
}
