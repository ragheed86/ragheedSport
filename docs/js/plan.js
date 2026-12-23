// The 120-day programme: what to train on each day, and the skill tree. Pure functions, no DOM.
import {LIB} from './library.js';
export const DAYS=120,TESTS=[1,30,60,90,120];
export const PHASES=['الأساس','القوة','السرعة','الإتقان'];
export const SKILLS={bell:'الكيتل بيل',rope:'نط الحبل',bar:'العقلة',rest:'راحة نشطة',test:'اختبار'};
// The library holds a single rope exercise, so these rope steps are the app's own.
const own=(s,n,d)=>({s,g:'rope',n,en:'',d,m:['السمانة'],q:['حبل'],lv:'',own:true});
export const EXTRA=[
 own('rope-basic','نط بالقدمين سوا','نط خفيف بالقدمين مع بعض، والحبل يلف من المعصم مو من الكتف.'),
 own('rope-step','خطوة الملاكم','انقل وزنك من قدم لقدم مع كل لفة، كأنك تركض بمكانك بهدوء.'),
 own('rope-high','ركبة عالية','بدّل القدمين مع رفع الركبة لمستوى الورك، والجذع مستقيم.'),
 own('rope-cross','الحبل المتقاطع','قاطع إيديك قدام بطنك لما ينزل الحبل، وافتحهم باللفة اللي بعدها.'),
 own('rope-double','اللفة المزدوجة','نطة أعلى شوي، والحبل يمر مرتين تحت قدميك قبل ما تنزل.'),
 {s:'slow-negative',g:'bar',n:'نزول بطيء من العقلة',en:'',d:'اطلع فوق البار بمساعدة كرسي، وانزل ببطء على خمس ثواني حتى تنفرد إيديك.',m:['الظهر'],q:['بار العقلة'],lv:'',own:true},
 {s:'walk',g:'rest',n:'مشي خفيف',en:'',d:'مشي مريح تقدر تحكي وانت عم تمشي.',m:[],q:[],lv:'',own:true}
];
const by=new Map([...LIB,...EXTRA].map(e=>[e.s,e]));
export const ex=s=>by.get(s);
// which exercises the camera can judge
export const COACHED={'kettlebell-swing':'swing','kettlebell-goblet-squat':'squat','kettlebell-romanian-deadlift':'hinge','kettlebell-sumo-deadlift':'hinge',
 'single-arm-kettlebell-military-press-to-side':'press','pull-ups':'pullup','chin-ups':'pullup','band-assisted-pull-up':'pullup','wide-grip-pull-up':'pullup','dead-hang':'hang',
 'jump-rope':'rope','rope-basic':'rope','rope-step':'rope'};
export const phase=n=>Math.min(3,Math.floor((n-1)/30));
export function kind(n){if(TESTS.includes(n))return'test';return['bell','rope','bar','bell','rope','bar','rest'][(n-1)%7]}

const R=(s,sets,reps,rest=75)=>({s,sets,reps,rest}),T=(s,sets,sec,rest=45)=>({s,sets,sec,rest});
const SW='kettlebell-swing',GS='kettlebell-goblet-squat',DL='kettlebell-romanian-deadlift',ROW='kettlebell-single-arm-row',PR='single-arm-kettlebell-military-press-to-side',TGU='kettlebell-turkish-get-up',CAR='kettlebell-suitcase-carry',HALO='kettlebell-halo';
const BELL=[ // [first bell day, second bell day] per phase
 [[R(DL,3,10),R(GS,3,8),R(ROW,3,8),T(CAR,3,30)],[R('kettlebell-sumo-deadlift',3,10),R(SW,4,8),R(PR,3,6),R(HALO,2,8,45)]],
 [[R(SW,5,12),R(GS,4,8),R(ROW,4,8),T(CAR,3,40)],[R(SW,5,10),R(PR,4,6),R('kettlebell-alternating-curtsy-lunge',3,8),R(HALO,3,8,45)]],
 [[R(SW,8,15,45),R(GS,4,10),R(ROW,4,10),R(TGU,3,2,90)],[R(SW,8,12,45),R(PR,4,8),R(DL,4,10),R('kettlebell-windmill',3,4)]],
 [[R(SW,10,15,40),R(GS,5,10),R(TGU,4,2,90),T(CAR,4,45)],[R(SW,10,12,40),R(PR,5,8),R('prying-goblet-squat',3,8),R('kettlebell-windmill',4,5)]]];
const ROPE=[[T('rope-basic',8,20,40)],[T('rope-basic',5,40,40),T('rope-step',5,30,40)],[T('rope-step',6,50,35),T('rope-high',4,30,40),T('rope-cross',4,20,40)],[T('rope-step',6,60,30),T('rope-cross',5,30,35),T('rope-double',6,20,50)]];
const CORE=[R('hanging-knee-raises',3,6,60)];
const BAR=[ // by how many pull-ups the person can do now: none, 1-4, 5+
 p=>[T('dead-hang',4,[15,20,25,30][p],60),R('scapular-pull-up',3,6+p,60),R('inverted-row',4,8+p),R('slow-negative',4,2+p,90)],
 p=>[T('dead-hang',3,[25,30,40,45][p],60),R('pull-ups',5,1+(p>1),100),R('band-assisted-pull-up',3,5+p,90),R('slow-negative',3,3,90)],
 p=>[T('dead-hang',2,40,45),R('pull-ups',5,3+p,110),R('chin-ups',3,4+p,100),R('hanging-knee-raises',3,8+2*p,60)]];
export const barLevel=m=>m>=5?2:m>=1?1:0;
export function workout(n,{pull=0,easy=false}={}){
  const k=kind(n),p=phase(n);let items;
  if(k==='test')items=[n===1?R(DL,1,10,120):R(SW,1,15,120),R(GS,1,10,120),T('dead-hang',1,30,120),...(pull>0?[R('pull-ups',1,pull+1,120)]:[]),T('rope-basic',1,60,60)];
  else if(k==='rest')items=[T('walk',1,1800,0)];
  else if(k==='bell')items=BELL[p][(n-1)%7===0?0:1];
  else if(k==='rope')items=[...ROPE[p],...((n-1)%7===4?CORE:[])];
  else items=BAR[barLevel(pull)](p);
  const deload=k!=='test'&&(n-1)%30>=21&&(n-1)%30<28; // the fourth week of each phase is lighter
  if((easy||deload)&&k!=='test'&&k!=='rest')items=items.map(i=>({...i,sets:Math.max(1,Math.round(i.sets*.65)),rest:easy?Math.round(i.rest*1.3/5)*5:i.rest}));
  return{n,kind:k,phase:p,deload,easy,items};
}
export const poorSleep=s=>!!s&&(s.min<360||s.wakes>=4||s.awake>=60);

// Skill tree: a step opens when the one before it is reached. drill: the camera can record the result itself
const N=(id,n,goal,unit,s,drill)=>({id,n,goal,unit,s,drill});
export const TREE={
 bell:[N('k1','انحناء الورك',10,'تكرار نظيف',DL,'hinge'),N('k2','سكوات غوبلت',10,'تكرار نظيف',GS,'squat'),N('k3','أول أرجحة',10,'تكرار نظيف',SW,'swing'),N('k4','أرجحة متواصلة',30,'تكرار نظيف',SW,'swing'),N('k5','ضغط بذراع واحدة',5,'تكرار لكل جهة',PR,'press'),N('k6','النهوض التركي',3,'تكرار لكل جهة',TGU)],
 bar:[N('p1','التعلّق',30,'ثانية','dead-hang','hang'),N('p2','تحريك لوح الكتف',8,'تكرار','scapular-pull-up'),N('p3','نزول بطيء',5,'تكرار بخمس ثواني','slow-negative'),N('p4','أول عقلة كاملة',1,'تكرار نظيف','pull-ups','pullup'),N('p5','خمس عقلات',5,'تكرار نظيف','pull-ups','pullup'),N('p6','عشر عقلات',10,'تكرار نظيف','pull-ups','pullup')],
 rope:[N('r1','أول إيقاع',20,'نطة متواصلة','rope-basic','rope'),N('r2','دقيقة كاملة',100,'نطة متواصلة','rope-basic','rope'),N('r3','خطوة الملاكم',60,'ثانية','rope-step'),N('r4','ركبة عالية',40,'ثانية','rope-high'),N('r5','الحبل المتقاطع',10,'مرات متتالية','rope-cross'),N('r6','اللفة المزدوجة',5,'مرات متتالية','rope-double')]};
export const passed=(b,x)=>(b[x.id]||0)>=x.goal;
export const open=(b,g,i)=>i===0||passed(b,TREE[g][i-1]);
