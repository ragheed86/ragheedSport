// One jointed athlete drives the demos, and the tests feed the same joints to the form coach.
const L={thigh:18,shin:18,arm:13,torso:24};
const rad=d=>d*Math.PI/180;
export function ik(a,b,l1,l2,dir){ // joint between a and b, bent towards dir (+1/-1)
  let dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||.01,k=Math.min(d,l1+l2-.01);
  const e=[a[0]+dx/d*k,a[1]+dy/d*k];
  const t=(l1*l1-l2*l2+k*k)/(2*k),h=Math.sqrt(Math.max(0,l1*l1-t*t));
  return {mid:[a[0]+dx/d*t-dy/d*h*dir,a[1]+dy/d*t+dx/d*h*dir],end:e};
}
// side view: hip, lean (deg), ankle, wrist. front view: y of shoulders, wrist and ankle offsets from the centre
export const MOVES={
 swing:{view:'side',prop:'bell',ms:1700,k:[{hip:[38,64],lean:62,wr:[42,73]},{hip:[50,57.1],lean:0,wr:[75.5,39]}]},
 squat:{view:'side',prop:'bell',ms:2600,k:[{hip:[50,57.1],lean:4,wr:[61,46]},{hip:[35,77],lean:30,wr:[57,66]}]},
 hinge:{view:'side',prop:'bell',ms:2800,k:[{hip:[50,57.1],lean:0,wr:[53,58]},{hip:[36,64],lean:66,wr:[59,79]}]},
 press:{view:'front',prop:'bell1',ms:2400,k:[{sy:34,wx:12,wy:36,ay:93.5},{sy:34,wx:9.5,wy:8.4,ay:93.5}]},
 pullup:{view:'front',prop:'bar',ms:2800,k:[{sy:33.5,wx:13,wy:8,ay:90},{sy:19,wx:13,wy:8,ay:76}]},
 hang:{view:'front',prop:'bar',ms:3600,k:[{sy:33.5,wx:13,wy:8,ay:90},{sy:33,wx:13,wy:8,ay:89.5}]},
 rope:{view:'front',prop:'rope',ms:620,k:[{sy:34.4,wx:17,wy:55,ay:93.6},{sy:30,wx:17,wy:51,ay:89}]}
};
const mix=(a,b,t)=>Array.isArray(a)?a.map((v,i)=>v+(b[i]-v)*t):a+(b-a)*t;
export function joints(name,t,over={}){
  const m=MOVES[name],p={};for(const k in m.k[0])p[k]=mix(m.k[0][k],m.k[1][k],t);
  Object.assign(p,typeof over==='function'?over(p,t):over);
  const j={};
  if(m.view==='side'){
    const a=rad(p.lean),sh=[p.hip[0]+L.torso*Math.sin(a),p.hip[1]-L.torso*Math.cos(a)],ank=p.ank||[50,93];
    const leg=ik(p.hip,ank,L.thigh,L.shin,-1),arm=ik(sh,p.wr,L.arm,L.arm,1);
    for(const s of['L','R'])Object.assign(j,{['sh'+s]:sh,['hip'+s]:p.hip,['kn'+s]:leg.mid,['an'+s]:ank,['toe'+s]:[ank[0]+8,ank[1]+2],['heel'+s]:[ank[0]-2,ank[1]+2],['el'+s]:arm.mid,['wr'+s]:arm.end});
    const b=a*.65;j.head=[sh[0]+13*Math.sin(b),sh[1]-13*Math.cos(b)];
  }else{
    const c=50+(p.dx||0);
    for(const[s,g]of[['L',1],['R',-1]]){
      const sh=[c+9*g,p.sy],hip=[c+5*g+(p.hx||0),p.sy+24],an=[c+6*g,p.ay],up=s==='L'||m.prop!=='bell1';
      const wr=up?[50+p.wx*g,p.wy]:[c+13*g,p.sy+24],arm=ik(sh,wr,L.arm,L.arm,up?-g:-g),leg=ik(hip,an,L.thigh,L.shin,-g);
      Object.assign(j,{['sh'+s]:sh,['hip'+s]:hip,['kn'+s]:leg.mid,['an'+s]:leg.end,['toe'+s]:[leg.end[0]+3*g,leg.end[1]+3],['heel'+s]:[leg.end[0],leg.end[1]+2],['el'+s]:arm.mid,['wr'+s]:arm.end});
    }
    j.head=[c,p.sy-13];
  }
  return j;
}
const P=a=>a.map(v=>v.toFixed(1)).join(' ');
const bell=(x,y,r=8)=>`<path d="M${x-4.6} ${y+7} L${x-3.6} ${y-.5} Q${x} ${y-3} ${x+3.6} ${y-.5} L${x+4.6} ${y+7}" fill="none" stroke="var(--fig-prop)" stroke-width="3" stroke-linejoin="round"/><circle cx="${x}" cy="${y+12}" r="${r}" fill="var(--fig-prop)"/><path d="M${x-r*.62} ${y+10} a${r*.7} ${r*.7} 0 0 1 ${r*.6} -${r*.42}" stroke="#fff" stroke-opacity=".75" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
export function draw(name,t,phase=0){
  const m=MOVES[name],j=joints(name,t),far=[],near=[];
  const limb=(a,b,c,w,cl)=>`<path d="M${P(a)} L${P(b)} L${P(c)}" class="${cl}" stroke-width="${w}"/>`;
  let back='',front='';
  if(m.prop==='bar')back+=`<path d="M4 7H96" stroke="var(--fig-bar)" stroke-width="3.4" stroke-linecap="round"/>`;
  if(m.prop==='rope'){const y=Math.cos(phase*2*Math.PI),top=j.wrL[1]-y*62;const r=`<path d="M${P(j.wrL)} C 96 ${top} 4 ${top} ${P(j.wrR)}" fill="none" stroke="var(--fig-prop)" stroke-width="2.2"/>`;Math.sin(phase*2*Math.PI)>0?front+=r:back+=r}
  const torso=m.view==='side'?`<path d="M${P(j.shL)} L${P(j.hipL)}" class="top" stroke-width="13"/>`
    :`<path d="M${P(j.shL)} L${P(j.shR)} L${P(j.hipR)} L${P(j.hipL)}Z" class="top" stroke-width="6" fill="var(--fig-top)"/>`;
  const legs=s=>limb(j['hip'+s],j['kn'+s],j['an'+s],7.4,'leg')+`<path d="M${P(j['heel'+s])} L${P(j['toe'+s])}" class="shoe" stroke-width="4.6"/>`;
  const arm=s=>limb(j['sh'+s],j['el'+s],j['wr'+s],5.2,'skin');
  if(m.prop==='bell')front+=bell(...(name==='swing'?[j.wrL[0]+(t>.5?2:0),j.wrL[1]-1]:[j.wrL[0]+1,j.wrL[1]-(name==='squat'?6:0)]));
  if(m.prop==='bell1')front+=bell(j.wrL[0]+4,j.wrL[1]-1,6.5);
  const head=`<circle cx="${j.head[0]}" cy="${j.head[1]}" r="6.8" fill="var(--fig-skin)"/><path d="M${j.head[0]-6.8} ${j.head[1]-.5} a6.8 6.8 0 0 1 13.6 0 q-6.8 -3.4 -13.6 0" fill="var(--fig-hair)"/>`;
  const body=m.view==='side'?legs('L')+torso+head+arm('L'):legs('L')+legs('R')+torso+head+arm('L')+arm('R');
  return `${back}${m.prop==='bar'?'':'<ellipse cx="50" cy="97" rx="25" ry="2.2" fill="var(--fig-shadow)"/>'}${body}${front}`;
}
const still=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
let live=[];
export function mount(root=document){
  live=[...root.querySelectorAll('svg[data-fig]')];
  for(const s of live)s.innerHTML=draw(s.dataset.fig,s.dataset.fig==='swing'?1:.25,.25);
}
function tick(now){
  if(!still()&&!document.hidden)for(const s of live){if(!s.isConnected||!s.offsetParent&&!s.getClientRects().length)continue;
    const m=MOVES[s.dataset.fig],f=(now%m.ms)/m.ms;s.innerHTML=draw(s.dataset.fig,m.prop==='rope'?Math.max(0,Math.sin(f*2*Math.PI)):(1-Math.cos(f*2*Math.PI))/2,f)}
  requestAnimationFrame(tick)}
if(typeof requestAnimationFrame!=='undefined')requestAnimationFrame(tick);
export const fig=(n,cls='')=>`<svg data-fig="${n}" class="fig ${cls}" viewBox="0 -10 100 112" aria-hidden="true"></svg>`;
