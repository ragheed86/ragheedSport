import {LIB} from './library.js';
import {fig,mount} from './figure.js';
import {DRILLS,FAULTS} from './pose.js';
import {DAYS,TESTS,PHASES,SKILLS,EXTRA,COACHED,TREE,ex,kind,phase,workout,poorSleep,passed,open} from './plan.js';
import {S,save,load,iso,parse,addDays,dayOf,today,put,get,del,keys,native} from './store.js';
import * as google from './google.js';
import {pack,unpack} from './backup.js';
import * as health from './health.js';
import {coach,photo,montage,camError,beep} from './camera.js';

const $=(q,r=document)=>r.querySelector(q),view=$('#view'),nav=$('#nav'),sheet=$('#sheet'),timer=$('#timer');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const T=()=>iso(),hm=m=>`${Math.floor(m/60)}:${String(Math.round(m%60)).padStart(2,'0')}`;
const dm=s=>parse(s).toLocaleDateString('ar-u-nu-latn',{day:'numeric',month:'long'});
const web=()=>!native()&&!window.claude; // the installed web app, not the trial page
const installed=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
let tab='path',day=1,seg='work',libq='all',url=[],tt;
const src=b=>{const u=URL.createObjectURL(b);url.push(u);return u};
function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),4200)}
const I={ // stroke icons
 path:'<path d="M3 4h18M7 4v5a5 5 0 0 0 10 0M17 9v4a5 5 0 0 1-10 0v7"/>',day:'<path d="M8 10 9 5q3-2 6 0l1 5"/><circle cx="12" cy="15" r="6"/>',eye:'<path d="M2 12q10-12 20 0-10 12-20 0"/><circle cx="12" cy="12" r="3"/>',
 pics:'<rect x="3" y="6" width="18" height="14" rx="4"/><circle cx="12" cy="13" r="4"/><path d="m8 6 2-3h4l2 3"/>',body:'<path d="M3 17 8 9l4 5 4-9 5 7"/><path d="M3 21h18"/>',lock:'<rect x="5" y="11" width="14" height="9" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',ok:'<path d="m4 13 5 5L20 6"/>',go:'<path d="M20 12H4m7-7-7 7 7 7"/>'};
const ic=n=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;
const TABS={path:'الرحلة',day:'التمرين',eye:'المدرّب',pics:'الصور',body:'جسمي'};
const FIELD={bell:'--red',bar:'--blue',rope:'--yellow',rest:'--purple',test:'--pink'};
const FIG={bell:'swing',bar:'pullup',rope:'rope',rest:'hang',test:'squat'};
const opts=n=>({pull:S.pull,easy:n===today()&&S.easyOff!==T()&&poorSleep(S.sleep[T()])});
const plan=n=>workout(n,opts(n));
const isDone=n=>!!S.days[n]?.fin;
const latest=o=>{const k=Object.keys(o).sort().at(-1);return k?{d:k,v:o[k]}:null};
const avg=(o,to,n=7)=>{const v=[];for(let i=0;i<n;i++){const x=o[addDays(to,-i)];if(x)v.push(x)}return v.length?v.reduce((a,b)=>a+b)/v.length:0};

/* ---------- screens ---------- */
function rope(){
  const now=today(),W=360,rows=10,gap=62,y0=30,xl=52,xr=308,r=gap/2,per=xr-xl,arc=Math.PI*r,total=xr-20+(rows-1)*arc+rows*per-(xr-20)+30;
  const at=s=>{ // point and direction at length s along the hanging rope
    for(let i=0;i<rows;i++){const y=y0+i*gap,left=i%2===0;
      if(s<=per)return[left?xr-s:xl+s,y,left?180:0];s-=per;
      if(i===rows-1)return[left?xl:xr,y+s,90];
      if(s<=arc){const a=s/r;return left?[xl-Math.sin(a)*r,y+r-Math.cos(a)*r,180-a*180/Math.PI]:[xr+Math.sin(a)*r,y+r-Math.cos(a)*r,a*180/Math.PI]}s-=arc}};
  const len=rows*per+(rows-1)*arc,step=len/DAYS,pts=[];for(let n=1;n<=DAYS;n++)pts.push(at((n-.5)*step));
  let d=`M${xr} -40V${y0-10}Q${xr} ${y0} ${xr-10} ${y0}`;for(let i=0;i<rows;i++){const y=y0+i*gap,l=i%2===0;d+=` H${l?xl:xr}`;if(i<rows-1)d+=` a${r} ${r} 0 0 ${l?0:1} 0 ${gap}`}
  const ey=y0+(rows-1)*gap,ex0=xr;d+=` q-1 0 -1 14 v26`;
  const col={bell:'#e23b24',rope:'#fff',bar:'#2f63e8',rest:'#b99bff',test:'#ff8fb8'};
  const beads=pts.map(([x,y,a],i)=>{const n=i+1,k=kind(n),big=TESTS.includes(n),f=isDone(n),c=n===now;
    const w=c?25:big?22:17.5,h=c?25:big?21:13;
    return`<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(0)})"${c?' class="now"':''}><rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" rx="${c||big?9:5}" fill="${f?col[k]:c?'#fff':n<now?'#d99b00':'#ffd766'}" stroke="#1f1433" stroke-width="${c?4:f?2:1.4}"/></g>`}).join('');
  const tag=(n,t)=>{const[x,y]=pts[n-1];return`<text x="${x}" y="${y-17}" font-size="17" text-anchor="middle">${t}</text>`};
  const by=ey+40,done=isDone(120);
  return`<svg id="rope" viewBox="0 -24 ${W} ${ey+170}" role="img" aria-label="حبل من 120 حبة، أنت عند الحبة ${now}">
  <path d="${d}" fill="none" stroke="#1f1433" stroke-width="4"/>${beads}${[30,60,90].map(n=>tag(n,n)).join('')}
  <g transform="translate(${xr-34.600} ${by-4}) scale(.89)"><path d="M14 34 20 6Q38-6 56 6l6 28" fill="none" stroke="#1f1433" stroke-width="13" stroke-linejoin="round"/><path d="M38 24c32 0 46 20 46 40 0 14-8 24-16 30H8C0 88-8 78-8 64c0-20 14-40 46-40" fill="${done?'#e23b24':'#1f1433'}"/><path d="M4 58q4-16 18-21" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="4.500" stroke-linecap="round"/><text x="38" y="77" font-size="34" text-anchor="middle" style="fill:#fff">120</text></g></svg>`;
}
const wd={ // what each part of the day still needs
  async pics(){const k=await keys('photo');return['face','body'].filter(t=>k.includes(T()+':'+t)).length}};
async function path(){
  const n=today(),k=kind(n),p=await wd.pics(),w=S.weight[T()],s=S.sleep[T()],fin=Object.keys(S.days).filter(isDone).length;
  return`<section class="top"><div><h2>اليوم</h2><span class="num">${n}</span></div>${fig(FIG[k])}</section>
  <section style="padding-top:0">${nudge()}<button class="today" data-a="go" data-v="${n}"><b>${isDone(n)?'خلصت تمرين اليوم':k==='rest'?'اليوم راحة نشطة':k==='test'?'يوم الاختبار':SKILLS[k]}</b><span>${PHASES[phase(n)]}، ${fin} من 120 حبة مكتملة</span>${ic('go')}</button>
  <div class="trio"><button data-a="tab" data-v="pics"><b>${p} من 2</b><small>صور اليوم</small></button><button data-a="tab" data-v="body"><b>${w?w:'؟'}</b><small>${w?'كغ اليوم':'سجّل وزنك'}</small></button><button data-a="tab" data-v="body"><b>${s?hm(s.min):'؟'}</b><small>${s?(s.wakes?`نوم، كسر ${s.wakes}`:'نوم بلا كسر'):'نومك'}</small></button></div>
  ${rope()}
  <div class="key"><span><i style="background:#e23b24"></i>كيتل بيل</span><span><i style="background:#fff"></i>نط الحبل</span><span><i style="background:#2f63e8"></i>عقلة</span><span><i style="background:#b99bff"></i>راحة</span><span><i style="background:#ff8fb8"></i>اختبار</span></div></section>`;
}
const times=n=>n===1?'مرة':n===2?'مرتين':n<11?`${n} مرات`:`${n} مرة`;
const dose=i=>i.sec?(i.sec>=600?`${i.sec/60} دقيقة`:`${i.sets} × ${i.sec} ثانية`):`${i.sets} × ${i.reps} تكرار`;
function work(){
  const w=plan(day),D=S.days[day]?.sets||{},all=w.items.reduce((n,i)=>n+i.sets,0),got=w.items.reduce((n,i)=>n+Math.min(D[i.s]||0,i.sets),0),s=S.sleep[T()];
  return`${w.easy?`<div class="note"><h3>خففنا تمرين اليوم</h3><p>نمت ${hm(s.min)} ${s.wakes?`والنوم انكسر ${times(s.wakes)}`:'بس'}، فنزّلنا الجولات وطوّلنا الراحة.</p><button class="link" data-a="hard">رجّع التمرين الكامل</button></div>`:w.deload?'<div class="note"><h3>أسبوع خفيف</h3><p>جولات أقل حتى يرتاح جسمك قبل اختبار آخر المرحلة.</p></div>':''}
  ${w.kind==='test'?`<div class="note"><h3>صوّر نفسك بكل حركة</h3><p>افتح المدرّب من كل تمرين واحفظ الفيديو. بتلاقي المقارنة مع أول يوم بشاشة الصور.</p></div>`:''}
  <div>${w.items.map(i=>{const e=ex(i.s),c=COACHED[i.s];return`<div class="ex"><div class="row between"><h3><button data-a="info" data-v="${i.s}">${esc(e.n)}</button></h3>${c?`<button class="btn sm eye" data-a="coach" data-v="${c}">${ic('eye')}صحّحني</button>`:''}</div>
  <p class="soft">${dose(i)}${i.rest?`، راحة ${i.rest} ثانية`:''}</p><div class="dots">${Array.from({length:i.sets},(_,x)=>`<button class="${x<(D[i.s]||0)?'on':''}" data-a="set" data-v="${i.s}" data-n="${x+1}" aria-label="جولة ${x+1}">${x<(D[i.s]||0)?ic('ok'):x+1}</button>`).join('')}</div></div>`}).join('')}</div>
  <button class="btn wide" data-a="fin" ${got||isDone(day)?'':'disabled'}>${isDone(day)?'مكتمل، اضغط للتراجع':got<all?`أنهِ التمرين (${got} من ${all})`:'علّق حبة اليوم على الحبل'}</button>`;
}
function skills(){
  const c={bell:'var(--red)',bar:'var(--blue)',rope:'var(--yellow)'};
  return Object.keys(TREE).map(g=>`<div><h2 style="margin:10px 0 16px">${SKILLS[g]}</h2><ol class="branch" style="--c:${c[g]}">${TREE[g].map((x,i)=>{const ok=passed(S.best,x),o=open(S.best,g,i);
    return`<li class="${ok?'ok':o?'':'lock'}"><button class="knot" data-a="node" data-v="${x.id}" ${o?'':'disabled'} aria-label="${esc(x.n)}">${ok?ic('ok'):o?(S.best[x.id]||0):ic('lock')}</button><div><h3>${esc(x.n)}</h3><p class="soft">${x.goal} ${x.unit}${!ok&&S.best[x.id]?`، أفضل نتيجة ${S.best[x.id]}`:''}</p></div></li>`}).join('')}</ol></div>`).join('');
}
function library(){
  const L=[...LIB,...EXTRA.filter(e=>e.g!=='rest')].filter(e=>libq==='all'||e.g===libq);
  return`<div class="row wrap">${[['all','الكل'],['bell','كيتل بيل'],['bar','عقلة'],['rope','حبل']].map(([k,n])=>`<button class="btn sm ${libq===k?'':'alt'}" data-a="lib" data-v="${k}" aria-pressed="${libq===k}">${n}</button>`).join('')}</div>
  <ul class="lib">${L.map(e=>`<li><button data-a="info" data-v="${e.s}"><b>${esc(e.n)}</b><small>${esc([...e.m,e.lv].filter(Boolean).join('، '))}</small></button></li>`).join('')}</ul>
  <p class="soft">بيانات ${LIB.length} تمرين من<br><a href="https://movekit.com" target="_blank" rel="noopener" style="color:inherit">MoveKit</a><br>برخصة المشاع الإبداعي مع نسب المصدر. تمارين الحبل الإضافية والنزول البطيء من إعداد التطبيق.</p>`;
}
function dayV(){
  const k=kind(day);
  return`<section class="head"><div><p class="row" style="gap:4px"><button class="btn sm alt" data-a="mv" data-v="-1" ${day<2?'disabled':''} aria-label="اليوم السابق">‹</button><b style="padding:0 6px">يوم ${day}</b><button class="btn sm alt" data-a="mv" data-v="1" ${day>=DAYS?'disabled':''} aria-label="اليوم التالي">›</button></p><h1 style="margin:14px 0 20px">${SKILLS[k]}</h1></div>${fig(FIG[k])}</section>
  <div class="seg">${[['work','تمرين اليوم'],['tree','المهارات'],['lib','المكتبة']].map(([v,n])=>`<button data-a="seg" data-v="${v}" aria-pressed="${seg===v}">${n}</button>`).join('')}</div>
  <section class="sag stack">${seg==='work'?work():seg==='tree'?skills():library()}</section>`;
}
function eye(){
  return`<section><h1>المدرّب شايفك</h1><p style="margin-top:10px">بيعدّ التكرار النظيف بس. إذا غلطت، الشاشة بتحمر وبتسمع التصحيح.</p></section>
  <section class="sag stack"><div class="drills">${Object.entries(DRILLS).map(([k,d])=>`<button data-a="coach" data-v="${k}">${fig(d.fig)}<b>${d.n}</b><small>${d.view}</small></button>`).join('')}</div>
  <p class="soft">التحليل كله بيصير على جهازك وما بينبعت أي فيديو. المدرّب بيقرا المفاصل، وما بيقدر يشوف تقوّس الضهر ولا وزن الكيتل بيل، فخفف الوزن لما تتعلم حركة جديدة.</p></section>`;
}
async function pics(){
  const k=await keys('photo'),vk=await keys('video'),cell=async t=>{const b=await get('photo',T()+':'+t);return`<button class="shot" data-a="snap" data-v="${t}">${b?`<img src="${src(b)}" alt="">`:`<span>${ic('pics')}<b>${t==='face'?'سلفي اليوم':'صورة الجسم'}</b></span>`}${b?`<span class="tag">${t==='face'?'سلفي':'جسم'}</span>`:''}</button>`};
  const of=t=>k.filter(x=>x.endsWith(':'+t)),strip=async t=>{const a=of(t).slice(-14);return a.length?`<div class="film">${(await Promise.all(a.map(async x=>`<figure><img src="${src(await get('photo',x))}" alt=""><figcaption>يوم ${dayOf(x.slice(0,10))}</figcaption></figure>`))).join('')}</div>`:''};
  const body=of('body'),face=of('face'),m=body.length>=face.length?'body':'face',ab=of(m);
  const drills=[...new Set(vk.map(x=>x.split(':')[1]))];
  return`<section><h1>وقفة اليوم</h1><p style="margin:8px 0 18px">يوم ${today()}، ${k.length} صورة محفوظة على جهازك.</p><div class="duo">${await cell('face')}${await cell('body')}</div>
  <label class="row between" style="margin-top:18px"><span style="margin:0">ذكّرني كل يوم الساعة</span><input id="remind" type="time" value="${esc(S.remind)}" style="width:150px"></label>
  ${web()?'<button class="btn sm alt" data-a="cal" style="margin-top:12px">ضيف التذكير للتقويم</button>':native()?'':'<p class="soft" style="margin-top:8px">التذكير بيشتغل من البرنامج المثبّت على جوالك.</p>'}</section>
  <section class="sag stack"><h2>أول يوم وهلأ</h2>${ab.length>1?`<div class="cmp">${(await Promise.all([ab[0],ab.at(-1)].map(async x=>`<div><img src="${src(await get('photo',x))}" alt=""><span>يوم ${dayOf(x.slice(0,10))}</span></div>`))).join('')}</div>`:'<p>المقارنة بتطلع من تاني يوم تصوير.</p>'}
  <h2>مونتاج التحوّل</h2>${k.length?`${await strip('body')}${await strip('face')}`:''}
  ${Math.max(body.length,face.length)>1?`<div class="duo"><label><span>الصور</span><select id="mt"><option value="body" ${m==='body'?'selected':''}>الجسم (${body.length})</option><option value="face" ${m==='face'?'selected':''}>السلفي (${face.length})</option></select></label><label><span>سرعة الصورة</span><select id="ms"><option value="600">هادية</option><option value="280" selected>متوسطة</option><option value="140">سريعة</option></select></label></div><button class="btn wide" data-a="film">اعمل الفيديو</button><div id="out"></div>`:'<p>الفيديو بيحتاج صورتين على الأقل من نفس النوع. كل يوم بتنزاد لقطة، ومعها رقم اليوم ووزنك.</p>'}
  <h2>فيديوهات الاختبار</h2>${drills.length?`<div class="row wrap">${drills.map(d=>`<button class="btn sm alt" data-a="vcmp" data-v="${d}">${DRILLS[d]?.n||''}</button>`).join('')}</div><div id="vout"></div>`:'<p>بيوم 1 و30 و60 و90 و120 بتصوّر نفس الحركات، وبتشوفهم هون جنب بعض.</p>'}</section>`;
}
function chart(){
  const e=Object.entries(S.weight).filter(([d])=>dayOf(d)>=1&&dayOf(d)<=DAYS).sort(),W=360,H=200,all=[...e.map(x=>x[1]),S.w0,S.goal].filter(Boolean),lo=Math.min(...all)-1,hi=Math.max(...all)+1;
  const x=n=>W-14-(n-1)/(DAYS-1)*(W-30),y=v=>14+(hi-v)/(hi-lo)*(H-46); // time runs right to left
  const line=e.map(([d])=>`${x(dayOf(d)).toFixed(1)},${y(avg(S.weight,d)).toFixed(1)}`).join(' ');
  return`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="منحنى الوزن"><path d="M${x(1)} ${y(S.w0)}L${x(DAYS)} ${y(S.goal)}" stroke="var(--ink)" stroke-width="2" stroke-dasharray="3 8" stroke-linecap="round"/>
  ${e.map(([d,v])=>`<circle cx="${x(dayOf(d))}" cy="${y(v)}" r="2.6" fill="none" stroke="var(--ink)" stroke-width="1.3"/>`).join('')}<polyline points="${line}" fill="none" stroke="var(--ink)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  ${[1,30,60,90,120].map(n=>`<text x="${x(n)}" y="${H-4}" text-anchor="middle">${n}</text>`).join('')}</svg>`;
}
function night(){
  const l=latest(S.sleep);if(!l)return'<p>ما في بيانات نوم لسا. اربط سوارك، أو سجّل ليلتك بإيدك.</p>';
  const s=l.v,t=v=>new Date(v).toLocaleTimeString('ar-u-nu-latn',{hour:'numeric',minute:'2-digit'}),span=s.to-s.from;
  const last=Array.from({length:14},(_,i)=>addDays(T(),i-13));
  return`<div class="row between"><span class="hero" style="font-size:76px">${hm(s.min)}</span><p style="text-align:end"><b>${s.wakes?`انكسر النوم ${times(s.wakes)}`:'نوم متواصل'}</b><br>${s.wakes?`${s.awake} دقيقة صحيان`:''}<br><small>${dm(l.d)}</small></p></div>
  <div class="night" role="img" aria-label="الليلة من البداية للنهاية">${s.gaps.map(([a,b])=>`<i style="left:${(a-s.from)/span*100}%;width:${Math.max(1.2,(b-a)/span*100)}%"></i>`).join('')}</div><div class="row between" style="direction:ltr;margin-top:4px"><small>${t(s.from)}</small><small>${t(s.to)}</small></div>
  <div class="bars" style="margin-bottom:34px" role="img" aria-label="ساعات النوم لآخر 14 ليلة">${last.map((d,i)=>{const q=S.sleep[d];return`<div class="${poorSleep(q)?'low':''}" style="height:${q?Math.min(100,q.min/600*100):0}%">${i%3===1?`<small>${parse(d).getDate()}</small>`:''}</div>`}).join('')}</div>`;
}
const ago=t=>{const d=Math.floor((Date.now()-t)/864e5);return d<1?'اليوم':d===1?'مبارح':d===2?'قبل يومين':d<11?`قبل ${d} أيام`:`قبل ${d} يوم`};
function gcard(){return`<h2 style="margin-top:34px">سوار فيت بيت</h2><p>${S.gid?`${S.pulled?`آخر سحب ${ago(S.pulled)}.`:'جاهز للسحب.'} منقرا النوم والوزن والخطوات من جوجل هيلث مباشرة لجوالك.`:'بيسحب النوم والوزن والخطوات من جوجل هيلث مباشرة لجوالك، بدون سيرفر بالنص.'}</p>
  <button class="btn" data-a="google">${S.gid?'اسحب بياناتي':'اربط السوار'}</button>
  <h2 style="margin-top:34px">نسختك الاحتياطية</h2><p>${S.backed?`آخر نسخة ${ago(S.backed)}.`:'ما حفظت ولا نسخة لسا.'} كل شي محفوظ على هالجوال بس، وحذف البرنامج بيمسحه.</p>
  <div class="row"><button class="btn" style="flex:1" data-a="backup">احفظ نسخة</button><label class="btn alt" style="flex:1;display:grid;place-items:center;cursor:pointer"><span style="margin:0">استرجع نسخة</span><input id="rf" type="file" style="position:absolute;opacity:0;width:1px;height:1px;min-height:0"></label></div><p class="soft">النسخة فيها الأرقام والصور، بدون فيديوهات الاختبار.</p>`}
const nudge=()=>{if(!web())return'';
  if(!installed()&&/iP(hone|ad)/.test(navigator.userAgent))return'<div class="note" style="background:#fff;margin-bottom:14px"><h3>ثبّته على شاشتك أول</h3><p>من سفاري اضغط زر المشاركة، وبعدها إضافة إلى الشاشة الرئيسية. ابدأ التسجيل من هناك، لأن بيانات سفاري منفصلة عنه.</p></div>';
  if(dayOf(T())>7&&Date.now()-(S.backed||0)>7*864e5)return'<div class="note" style="background:#fff;margin-bottom:14px"><h3>وقت النسخة الأسبوعية</h3><p>احفظ صورك وأرقامك بملفات الآيفون.</p><button class="btn sm" style="margin-top:8px" data-a="backup">احفظ نسخة</button></div>';return''};
function body(){
  const a=avg(S.weight,latest(S.weight)?.d||T()),pw=avg(S.weight,addDays(latest(S.weight)?.d||T(),-7)),w=latest(S.waist),w1=Object.entries(S.waist).sort()[0],eat=S.eaten[T()]||0,st=S.steps[T()],now=a||S.w0;
  const wd=a&&pw?Math.round((a-pw)*10)/10:null,waistD=w&&w1&&w.d!==w1[0]?Math.round((w.v-w1[1])*10)/10:null;
  return`<section><p>متوسط آخر سبع أيام</p><div class="row between" style="align-items:end"><span class="hero">${now?now.toFixed(1):'؟'}</span><p style="text-align:end;padding-bottom:10px">${wd===null?'':`<b>${wd<=0?'نزل':'زاد'} ${Math.abs(wd)} كغ</b><br>عن الأسبوع الماضي<br>`}الهدف ${S.goal} كغ</p></div>
  ${chart()}<p class="soft">الخط السميك متوسطك، والمنقط طريقك للهدف.</p>
  <div class="row" style="margin-top:14px"><button class="btn" style="flex:1" data-a="log" data-v="weight">سجّل الوزن</button><button class="btn alt" style="flex:1" data-a="log" data-v="waist">سجّل الخصر</button></div>
  ${w?`<p style="margin-top:14px">خصرك ${w.v} سم${waistD===null?'.':`، ${waistD<=0?'أنزل':'أعلى'} من أول قياس بـ ${Math.abs(waistD)} سم.`} ${waistD<0&&a&&a<S.w0?'الوزن والخصر عم ينزلوا سوا، وهي إشارة إن أغلب النازل دهون.':''}</p>`:''}</section>
  <section class="sag stack"><h2>النوم</h2>${night()}<button class="btn alt sm" data-a="log" data-v="sleep">سجّل ليلة بإيدك</button>
  <h2 style="margin-top:34px">البروتين</h2><p>${eat} من ${S.protein} غرام اليوم</p><div class="meter"><i style="width:${Math.min(100,eat/(S.protein||1)*100)}%"></i></div>
  <div class="row wrap">${[10,25,40].map(g=>`<button class="btn sm" data-a="eat" data-v="${g}">+${g}</button>`).join('')}<button class="btn sm alt" data-a="eat" data-v="-10">−10</button></div>
  ${st?`<h2 style="margin-top:34px">الخطوات</h2><p><b class="hero" style="font-size:56px">${st.toLocaleString('en')}</b></p>`:''}
  ${web()?gcard():`<h2 style="margin-top:34px">صحة آبل وسوار فيت بيت</h2>${native()?`<p>${S.linked?'مربوط، وبيتحدّث كل ما فتحت التطبيق.':'بنقرا النوم والوزن والخطوات بس، وما منكتب شي.'}</p><button class="btn" data-a="health">${S.linked?'حدّث هلأ':'اربط صحة آبل'}</button>`:'<p>القراءة التلقائية بتشتغل من تطبيق الآيفون. هون فيك تسجّل بإيدك.</p>'}
  <details><summary>كيف بيوصل نومك من السوار؟</summary><ol class="steps"><li>افتح تطبيق جوجل هيلث على الآيفون.</li><li>ادخل على الاتصالات، وبعدها التطبيقات والخدمات.</li><li>اختار صحة آبل واسمح بمشاركة النوم والخطوات والوزن.</li><li>ارجع لهون واضغط اربط صحة آبل.</li></ol></details>`}
  <button class="link" data-a="edit">عدّل بداية الرحلة والأهداف</button></section>`;
}
const form=()=>`<form id="set" class="stack"><label><span>أول يوم بالرحلة</span><input id="f-start" type="date" required value="${esc(S.start||T())}"></label>
 <div class="duo"><label><span>وزنك هلأ (كغ)</span><input id="f-w0" type="number" inputmode="decimal" step="0.1" min="35" max="300" required value="${S.w0||''}"></label><label><span>هدفك (كغ)</span><input id="f-goal" type="number" inputmode="decimal" step="0.1" min="35" max="300" required value="${S.goal||''}"></label></div>
 <label><span>كم عقلة كاملة بتقدر تعمل؟</span><input id="f-pull" type="number" inputmode="numeric" min="0" max="60" required value="${S.start?S.pull:''}" placeholder="0 إذا لسا"></label>
 ${S.start?`<label><span>هدف البروتين باليوم (غرام)</span><input id="f-prot" type="number" inputmode="numeric" min="30" max="400" required value="${S.protein}"></label>`:''}
 <button class="btn wide">${S.start?'احفظ':'ابدأ الرحلة'}</button></form>`;
const hello=()=>`<section class="top"><div><h1 style="font-size:clamp(48px,14vw,76px)">120 يوم<br>حبل واحد</h1></div>${fig('pullup')}</section>
 <section><p style="font-size:18px">كل يوم حبة بالحبل. كيتل بيل، ونط، وعقلة، لحد ما توصل للكيتل بيل بآخره.</p></section>
 <section class="sag stack">${nudge()}${form()}${web()?'<label class="link" style="cursor:pointer"><span>عندي نسخة محفوظة، استرجعها</span><input id="rf" type="file" style="position:absolute;opacity:0;width:1px;height:1px;min-height:0"></label>':''}<p class="soft">إذا عندك إصابة أو مرض مزمن، احكي مع طبيبك قبل ما تبدأ.</p></section>`;

let drawing=0;
async function render(top){
  const id=++drawing,old=url;url=[];
  const h=!S.start?hello():await({path,day:dayV,eye,pics,body}[tab])();if(id!==drawing)return;
  document.documentElement.style.setProperty('--field',`var(${!S.start?'--yellow':{path:'--yellow',day:FIELD[kind(day)],eye:'--blue',pics:'--pink',body:'--purple'}[tab]})`);
  view.innerHTML=h;old.forEach(u=>URL.revokeObjectURL(u));mount(document);
  nav.hidden=!S.start;nav.innerHTML=Object.entries(TABS).map(([k,n])=>`<button data-a="tab" data-v="${k}" ${tab===k?'aria-current="page"':''}>${ic(k)}${n}</button>`).join('');
  if(top)scrollTo(0,0);
}
function show(h){sheet.innerHTML=`<div class="stack">${h}</div>`;if(!sheet.open)sheet.showModal();mount(document)}
const shut=()=>{sheet.close();sheet.innerHTML=''};
sheet.addEventListener('click',e=>{if(e.target===sheet)shut()});
sheet.addEventListener('close',()=>mount(document));

/* ---------- timer ---------- */
let tk,tEnd,tNext;
function run(sec,label,then){clearInterval(tk);tEnd=Date.now()+sec*1000;tNext=then;timer.hidden=false;let b=-1;
  const f=()=>{const l=Math.max(0,Math.ceil((tEnd-Date.now())/1000));if(l!==b){b=l;if(l>0&&l<4)beep(600);timer.innerHTML=`<span class="big">${l>=100?hm(l):l}</span><b style="flex:1">${esc(label)}</b><button class="btn sm" data-a="skip">تخطّى</button>`}if(l<=0){beep(1000,.35);stopT(true)}};f();tk=setInterval(f,200)}
function stopT(go){clearInterval(tk);timer.hidden=true;const n=tNext;tNext=null;if(go&&n)n()}
function mark(s,n){const D=S.days[day]??={};(D.sets??={})[s]=n;save();render()}

/* ---------- actions ---------- */
function result(r){
  const d=DRILLS[r.kind],bad=Object.entries(r.counts).sort((a,b)=>b[1]-a[1]),val=d.hold?r.held:r.clean;
  // the tree step this drill is working on
  let up='';for(const g in TREE)TREE[g].forEach((x,i)=>{if(x.drill===r.kind&&open(S.best,g,i)&&val>(S.best[x.id]||0)){const was=passed(S.best,x);S.best[x.id]=val;if(!was&&passed(S.best,x))up=x.n}});
  if(r.kind==='pullup'&&r.clean>S.pull)S.pull=r.clean;save();
  let vu='';if(r.video){vu=src(r.video);last=r}
  show(`<div class="row between"><h1>${d.hold?`${r.held} ثانية`:`${r.clean} نظيف`}</h1>${d.hold?'':`<p>من ${r.reps} تكرار</p>`}</div>${up?`<div class="note" style="background:var(--yellow)"><h3>انفتحت مهارة: ${esc(up)}</h3></div>`:''}
  ${bad.length?`<h3>اشتغل على هدول</h3><ul class="steps">${bad.map(([f,n])=>`<li>${FAULTS[f].say} <small>(${times(n)})</small></li>`).join('')}</ul>`:'<p>ولا غلطة انرصدت. زيد جولة أو وزن المرة الجاية.</p>'}
  ${vu?`<video class="out" src="${vu}" controls playsinline loop></video><button class="btn wide" data-a="keep">احفظ الفيديو للمقارنة</button>`:''}<button class="btn wide alt" data-a="close">تمام</button>`);
}
let last,made;
const hh=async(f,n)=>{ // hand a finished file to the person: iPhone share sheet, or a download
  const N=native();
  if(N){const b=await new Promise(r=>{const q=new FileReader;q.onload=()=>r(q.result.split(',')[1]);q.readAsDataURL(f)});const w=await N.Filesystem.writeFile({path:n,data:b,directory:'CACHE'});await N.Share.share({files:[w.uri]}).catch(()=>{});return true}
  const file=new File([f],n,{type:f.type||'application/octet-stream'});
  if(web()&&navigator.canShare?.({files:[file]}))try{await navigator.share({files:[file]});return true}catch(e){if(e.name==='AbortError')return false}
  const D=await Promise.race([window.claude?.use?.('downloads'),new Promise(r=>setTimeout(()=>r(null),4000))]);
  if(D)return D.save({filename:n,data:f});
  const a=document.createElement('a');a.href=src(f);a.download=n;a.click();return true};
const A={
 tab(v){tab=v;if(v==='day'){day=today();seg='work'}render(true)},
 go(v){tab='day';day=+v;seg='work';render(true)},mv(v){day+=+v;seg='work';render()},seg(v){seg=v;render()},lib(v){libq=v;render()},
 hard(){S.easyOff=T();save();render()},close:shut,skip(){stopT(true)},
 set(s,b){const n=+b.dataset.n,i=plan(day).items.find(x=>x.s===s),cur=S.days[day]?.sets?.[s]||0;beep(1,.01);
  if(n<=cur){stopT();return mark(s,n-1)}
  const next=()=>{mark(s,cur+1);if(cur+1<i.sets&&i.rest)run(i.rest,'راحة')};
  if(i.sec&&i.sec<600)run(i.sec,ex(s).n,next);else next()},
 fin(){const D=S.days[day]??={};D.fin=!D.fin;save();if(D.fin){beep(660,.15);setTimeout(()=>beep(990,.3),160);toast('حبة جديدة على الحبل.');tab='path';render(true)}else render()},
 info(s){const e=ex(s),c=COACHED[s];show(`<h2>${esc(e.n)}</h2>${e.en?`<span class="en" lang="en">${esc(e.en)}</span>`:''}${c?`<div style="width:46%;margin:auto">${fig(DRILLS[c].fig)}</div>`:''}<p>${esc(e.d)}</p><p class="soft">${esc([e.m.join('، '),e.q.join('، '),e.lv].filter(Boolean).join('. '))}</p>
  ${c?`<button class="btn wide" data-a="coach" data-v="${c}">صحّحني بالكاميرا</button>`:''}${e.u?`<a class="btn alt wide" style="display:grid;place-items:center;text-decoration:none" href="${esc(e.u)}" target="_blank" rel="noopener">شوف الحركة ثلاثية الأبعاد</a>`:''}<button class="btn wide alt" data-a="close">رجوع</button>`)},
 node(id){let x;for(const g in TREE)x??=TREE[g].find(q=>q.id===id);const e=ex(x.s);show(`<h2>${esc(x.n)}</h2><p>الهدف ${x.goal} ${x.unit}.</p><p>${esc(e.d)}</p>${x.drill?`<button class="btn wide" data-a="coach" data-v="${x.drill}">جرّب قدام الكاميرا</button>`:''}
  <form id="node" data-id="${id}" class="row"><input id="n-v" type="number" inputmode="numeric" min="0" max="999" required aria-label="نتيجتك" placeholder="نتيجتك"><button class="btn">سجّل</button></form>`)},
 coach(k){const d=DRILLS[k];show(`<div class="row"><div style="width:42%">${fig(d.fig)}</div><div style="flex:1"><h2>${d.n}</h2><p>صوّر ${d.view}.</p></div></div><p>حط الجوال على ارتفاع خصرك، وابعد خطوتين أو تلاتة حتى يبين جسمك كامل من راسك لقدميك.</p>
  <button class="btn wide" data-a="live" data-v="${k}">افتح الكاميرا</button><label class="btn alt wide" style="display:grid;place-items:center;cursor:pointer"><span style="margin:0">حلّل فيديو من الجوال</span><input id="vf" data-k="${k}" type="file" accept="video/*" style="position:absolute;opacity:0;width:1px;height:1px;min-height:0"></label>`)},
 async live(k,b,file){shut();clearInterval(tk);timer.hidden=true;try{const r=await coach(k,{file});if(r)result(r);else toast('ما انرصد ولا تكرار.')}catch(e){toast(e.message==='video'?'هالفيديو ما انفتح. جرّب واحد تاني.':/^(.*vendor|Failed|Import|Load)/i.test(e.message)?'ما اكتمل تحميل المدرّب. جرّب مرة تانية.':camError(e))}render()},
 async keep(){await put('video',`${T()}:${last.kind}`,last.video);shut();toast('انحفظ الفيديو بشاشة الصور.')},
 async snap(t){const k=(await keys('photo')).filter(x=>x.endsWith(':'+t)&&!x.startsWith(T())).at(-1);let b;
  try{b=await photo(t,k&&await get('photo',k))}catch{return show(`<h2>الكاميرا مقفولة هون</h2><p>فيك تختار صورة من جوالك بدالها.</p><label class="btn wide" style="display:grid;place-items:center"><span style="margin:0">اختار صورة</span><input id="pf" data-k="${t}" type="file" accept="image/*" style="position:absolute;opacity:0;width:1px;height:1px;min-height:0"></label>`)}
  if(b)savePhoto(t,b)},
 async film(){const t=$('#mt').value,ms=+$('#ms').value,o=$('#out'),btn=$('[data-a=film]'),ks=(await keys('photo')).filter(x=>x.endsWith(':'+t));btn.disabled=true;
  o.innerHTML='<div class="meter"><i style="width:0"></i></div>';
  try{const items=[];for(const k of ks){const d=k.slice(0,10),w=S.weight[d]?avg(S.weight,d):0;items.push({blob:await get('photo',k),label:`اليوم ${dayOf(d)}`,sub:w?`${w.toFixed(1)} كغ`:''})}
   made=await montage(items,ms,p=>{const i=$('i',o);if(i)i.style.width=p*100+'%'});
   o.innerHTML=`<video class="out" src="${src(made)}" controls playsinline loop></video><button class="btn wide" style="margin-top:12px" data-a="share">احفظ الفيديو</button>`}
  catch(e){console.error(e);o.innerHTML='<p>هالمتصفح ما بيقدر يسجّل فيديو. جرّب من تطبيق الآيفون أو متصفح أحدث.</p>'}btn.disabled=false},
 async share(){try{await hh(made,`tahawwul-${today()}.${made.type.includes('mp4')?'mp4':'webm'}`)}catch{toast('ما انحفظ الفيديو.')}},
 async vcmp(d){const ks=(await keys('video')).filter(x=>x.endsWith(':'+d)),two=[...new Set([ks[0],ks.at(-1)])];$('#vout').innerHTML=`<div class="cmp" style="margin-top:12px">${(await Promise.all(two.map(async x=>`<div><video src="${src(await get('video',x))}" muted playsinline loop autoplay></video><span>يوم ${dayOf(x.slice(0,10))}</span></div>`))).join('')}${two.length<2?'<div>الاختبار الجاي</div>':''}</div>`},
 eat(g){S.eaten[T()]=Math.max(0,(S.eaten[T()]||0)+ +g);save();render()},
 async health(){try{const g=await health.sync(true);toast(g.sleep||g.weight||g.steps?`وصل ${g.sleep} ليلة نوم و${g.weight} قياس وزن و${g.steps} يوم خطوات.`:'ما وصل شي. تأكد من السماح للتطبيق جوّا إعدادات صحة آبل.')}catch{toast('ما قدرنا نفتح صحة آبل.')}render()},
 async google(){if(!S.gid)return setup();if(!google.ready())return google.signIn();await gpull()},
 async backup(){try{const f=await pack();if(await hh(f,`habl-${T()}.habl`)){S.backed=Date.now();save();toast('انحفظت النسخة.');render()}}catch(e){console.error(e);toast('ما انحفظت النسخة. جرّب مرة تانية.')}},
 cal(){const[h,m]=S.remind.split(':'),d=T().replace(/-/g,''),t=`${d}T${h}${m}00`;
  // a floating time, so it follows the phone's own clock
  const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//habl//AR','BEGIN:VEVENT',`UID:habl-photo-${d}${h}${m}@habl`,`DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g,'')}`,`DTSTART:${t}`,'DURATION:PT5M','RRULE:FREQ=DAILY;COUNT=120','SUMMARY:صورة اليوم: سلفي وجسم',`URL:${google.here()}`,'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:صورة اليوم','TRIGGER:PT0M','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n');
  hh(new Blob([ics],{type:'text/calendar'}),'habl.ics').catch(()=>toast('ما انفتح التقويم.'))},
 edit(){show(`<h2>بداية الرحلة والأهداف</h2>${form()}`)},
 log(k){if(k==='sleep')return show(`<h2>ليلة النوم</h2><form id="slp" class="stack"><label><span>صحيت يوم</span><input id="s-d" type="date" required max="${T()}" value="${T()}"></label><div class="duo"><label><span>نمت الساعة</span><input id="s-a" type="time" required></label><label><span>صحيت الساعة</span><input id="s-b" type="time" required></label></div><div class="duo"><label><span>كم مرة انكسر؟</span><input id="s-n" type="number" inputmode="numeric" min="0" max="20" value="0"></label><label><span>دقايق الصحيان</span><input id="s-m" type="number" inputmode="numeric" min="0" max="400" value="0"></label></div><button class="btn wide">احفظ</button></form>`);
  const w=k==='weight',v=latest(S[k])?.v||(w?S.w0:'');show(`<h2>${w?'وزنك':'محيط خصرك'}</h2><form id="num" data-k="${k}" class="stack"><label><span>التاريخ</span><input id="q-d" type="date" required max="${T()}" value="${T()}"></label><label><span>${w?'كيلوغرام':'سنتيمتر، عند السرة'}</span><input id="q-v" type="number" inputmode="decimal" step="0.1" min="${w?35:40}" max="${w?300:220}" required value="${v}"></label><button class="btn wide">احفظ</button></form>`)}
};
function setup(){show(`<h2>اربط السوار</h2><p>بدك رقم ربط مجاني من حساب جوجل تبعك، مرة وحدة بس. الصق الرقم هون.</p><form id="gid" class="stack"><label><span>رقم الربط</span><input id="g-id" dir="ltr" autocomplete="off" autocapitalize="off" spellcheck="false" required></label><button class="btn wide">احفظ وكمّل</button></form><p class="soft">عنوان الرجوع اللي لازم ينكتب عند جوجل:</p><p dir="ltr" style="overflow-wrap:anywhere;user-select:all">${esc(google.here())}</p>`)}
async function gpull(){toast('عم نسحب بيانات السوار…');try{const g=await google.pull(S.pulled?30:120);toast(`وصل ${g.sleep} ليلة نوم و${g.weight} قياس وزن و${g.steps} يوم خطوات.${g.bad.length?' جزء من البيانات ما وصل.':''}`)}catch{toast('ما وصلت بيانات من جوجل هيلث. جرّب تدخل مرة تانية.')}render()}
async function savePhoto(t,b){await put('photo',`${T()}:${t}`,b);toast('انحفظت صورة اليوم.');health.remind(false,await wd.pics()===2).catch(()=>{});render()}
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&!b.disabled)return void A[b.dataset.a](b.dataset.v,b);
  const r=e.target.closest('#rope');if(r){ // nearest bead opens its day
    const q=r.createSVGPoint();q.x=e.clientX;q.y=e.clientY;const p=q.matrixTransform(r.getScreenCTM().inverse());let best=0,d=400;[...r.querySelectorAll('g[transform*=rotate]')].forEach((g,i)=>{const[x,y]=g.getAttribute('transform').match(/-?[\d.]+/g).map(Number),m=(x-p.x)**2+(y-p.y)**2;if(m<d){d=m;best=i+1}});if(best)A.go(best)}});
document.addEventListener('submit',e=>{e.preventDefault();const f=e.target,v=q=>+$(q,f).value;
  if(f.id==='set'){const first=!S.start;S.start=$('#f-start',f).value;S.w0=v('#f-w0');S.goal=v('#f-goal');S.pull=v('#f-pull');
    if(first){S.protein=Math.round(S.goal*1.8/5)*5;if(S.start<=T())S.weight[S.start]=S.w0}else S.protein=v('#f-prot');save();if(!first)shut();render(true)}
  if(f.id==='gid'){const x=$('#g-id',f).value.trim();if(!google.validId(x))return toast('هالرقم مو كامل. انسخه من جديد من صفحة جوجل.');S.gid=x;save();google.signIn();return}
  if(f.id==='num'){S[f.dataset.k][$('#q-d',f).value]=v('#q-v');save();shut();render()}
  if(f.id==='node'){const id=f.dataset.id,n=v('#n-v');S.best[id]=Math.max(n,S.best[id]||0);if(['p4','p5','p6'].includes(id))S.pull=Math.max(S.pull,n);save();shut();render()}
  if(f.id==='slp'){const d=$('#s-d',f).value,at=q=>{const[h,m]=$(q,f).value.split(':');const x=parse(d);x.setHours(+h,+m,0,0);return+x};let a=at('#s-a');const b=at('#s-b');if(a>=b)a-=864e5;const n=v('#s-n'),m=n?v('#s-m'):0,min=Math.round((b-a)/6e4)-m;
    if(min<=0)return toast('دقايق الصحيان أطول من النوم. راجع الأرقام.');
    // the exact times of breaks are not known when typed by hand, so they are spread evenly
    const gaps=Array.from({length:n},(_,i)=>{const c=a+(b-a)*(i+1)/(n+1),h=m/n*3e4;return[c-h,c+h]});S.sleep[d]={from:a,to:b,min,gaps,wakes:n,awake:m,src:'hand'};save();shut();render()}});
document.addEventListener('change',async e=>{const t=e.target;
  if(t.id==='remind'&&t.value){S.remind=t.value;save();if(native())toast(await health.remind(true,await wd.pics()===2).catch(()=>false)?`رح نذكّرك كل يوم الساعة ${t.value}.`:'التنبيهات مقفولة. فعّلها من إعدادات الآيفون.')}
  if(t.id==='rf'&&t.files[0]){const f=t.files[0];try{const n=await unpack(f);toast(`رجعت بياناتك و${n} صورة.`)}catch(x){console.error(x);toast('هالملف مو نسخة صالحة من البرنامج.')}t.value='';render(true)}
  if(t.id==='vf'&&t.files[0])A.live(t.dataset.k,null,t.files[0]);
  if(t.id==='pf'&&t.files[0]){const f=t.files[0],i=await createImageBitmap(f).catch(()=>null);if(!i)return toast('هالصورة ما انفتحت.');const k=Math.min(1,1440/i.height),c=document.createElement('canvas');c.width=i.width*k;c.height=i.height*k;c.getContext('2d').drawImage(i,0,0,c.width,c.height);c.toBlob(b=>{shut();savePhoto(t.dataset.k,b)},'image/jpeg',.88)}});

if(window.Capacitor?.isNativePlatform?.())await import('../vendor/native.js').catch(console.error);
await load();
const wake=async()=>{if(!S.start)return;if(S.linked)await health.sync(false).catch(()=>{});if(native())health.remind(false,await wd.pics()===2).catch(()=>{});
  // never redraw under someone who is typing or training
  if(!sheet.open&&$('#cam').hidden&&timer.hidden&&!/INPUT|SELECT/.test(document.activeElement?.tagName)&&!$('#out video'))render()};
const back=web()?google.returned():null;if(back!==null)tab='body';
await render();wake();
if(back)gpull();else if(back===false)toast('ما اكتمل الدخول لجوجل.');
if(web()){navigator.storage?.persist?.().catch(()=>{});if('serviceWorker'in navigator&&isSecureContext)navigator.serviceWorker.register('sw.js').catch(console.error)}
let seenDay=T();document.addEventListener('visibilitychange',()=>{if(!document.hidden&&(S.linked||seenDay!==T())){seenDay=T();wake()}});
