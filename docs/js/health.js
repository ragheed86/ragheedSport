// Apple Health. The Google Health app writes the Fitbit band's sleep, steps and weight there, so one source covers both.
import {S,save,iso,native} from './store.js';
const MIN=6e4,ASLEEP=['asleep','rem','deep','light'];
// Joins overlapping segments from all sources into nights: time asleep, and each break of 5 minutes or more.
export function nights(samples){
  let seg=[];
  for(const s of samples){
    const parts=s.stages?.length?s.stages.map(x=>[x.startDate,x.endDate,x.stage]):[[s.startDate,s.endDate,s.sleepState]];
    for(const[a,b,st]of parts)if(ASLEEP.includes(st)&&new Date(b)>new Date(a))seg.push([+new Date(a),+new Date(b)]);
  }
  seg.sort((a,b)=>a[0]-b[0]);
  const u=[];for(const s of seg){const l=u.at(-1);if(l&&s[0]<=l[1])l[1]=Math.max(l[1],s[1]);else u.push([...s])}
  const groups=[];for(const s of u){const g=groups.at(-1);if(g&&s[0]-g.at(-1)[1]<150*MIN)g.push(s);else groups.push([s])}
  const out={};
  for(const g of groups){
    const from=g[0][0],to=g.at(-1)[1],min=Math.round(g.reduce((n,s)=>n+s[1]-s[0],0)/MIN);
    if(min<60)continue;
    const gaps=[];for(let i=1;i<g.length;i++){const a=g[i-1][1],b=g[i][0];if(b-a>=5*MIN)gaps.push([a,b])}
    const key=iso(new Date(to));
    if(out[key]&&out[key].min>=min)continue; // keep the main sleep, not the nap
    out[key]={from,to,min,gaps,wakes:gaps.length,awake:Math.round(gaps.reduce((n,x)=>n+x[1]-x[0],0)/MIN),src:'health'};
  }
  return out;
}
export const available=async()=>{const N=native();if(!N)return false;try{return(await N.Health.isAvailable()).available}catch{return false}};
export async function sync(ask){
  const N=native();if(!N)throw Error('native');
  const read=['sleep','weight','steps'];
  if(ask)await N.Health.requestAuthorization({read,write:[]});
  const back=new Date();back.setDate(back.getDate()-(ask?130:14));back.setHours(12,0,0,0);
  const q={startDate:back.toISOString(),endDate:new Date().toISOString(),limit:20000,ascending:true};
  const grab=t=>N.Health.readSamples({dataType:t,...q}).then(r=>r.samples).catch(()=>[]);
  const[sl,we]=await Promise.all([grab('sleep'),grab('weight')]);
  const n=nights(sl);Object.assign(S.sleep,n);
  for(const w of we)S.weight[iso(new Date(w.startDate))]=Math.round(w.value*10)/10;
  let steps=0;try{const r=await N.Health.queryAggregated({dataType:'steps',startDate:q.startDate,endDate:q.endDate,bucket:'day',aggregation:'sum'});for(const x of r.samples){S.steps[iso(new Date(x.startDate))]=Math.round(x.value);steps++}}catch{}
  const got={sleep:Object.keys(n).length,weight:we.length,steps};
  if(got.sleep||got.weight||got.steps)S.linked=true;
  save();return got;
}
// one reminder a day for the next 30 days; today's is dropped once both photos exist
export async function remind(ask,doneToday){
  const N=native();if(!N)return false;const L=N.LocalNotifications;
  const p=ask?await L.requestPermissions():await L.checkPermissions();if(p.display!=='granted')return false;
  const old=await L.getPending();if(old.notifications.length)await L.cancel({notifications:old.notifications.map(x=>({id:x.id}))});
  const[h,m]=S.remind.split(':').map(Number),list=[];
  for(let i=0;i<30;i++){const d=new Date();d.setDate(d.getDate()+i);d.setHours(h,m,0,0);if(d<=new Date()||(i===0&&doneToday))continue;
    list.push({id:100+i,title:'صورة اليوم',body:'سلفي وصورة جسم، دقيقة وحدة وبتكمل حبة جديدة بالحبل.',schedule:{at:d,allowWhileIdle:true}})}
  if(list.length)await L.schedule({notifications:list});return true;
}
