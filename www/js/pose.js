// Form coach: turns pose landmarks (MediaPipe order, in pixels) into reps and corrections. No DOM here.
const I={nose:0,shL:11,shR:12,elL:13,elR:14,wrL:15,wrR:16,hipL:23,hipR:24,knL:25,knR:26,anL:27,anR:28,heelL:29,heelR:30,toeL:31,toeR:32};
export const INDEX=I;
const ang=(a,b,c)=>{const u=[a.x-b.x,a.y-b.y],v=[c.x-b.x,c.y-b.y];const d=(u[0]*v[0]+u[1]*v[1])/((Math.hypot(...u)*Math.hypot(...v))||1);return Math.acos(Math.max(-1,Math.min(1,d)))*180/Math.PI};
const mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const LEG=['shL','shR','hipL','hipR','knL','knR','anL','anR'],ARM=['shL','shR','elL','elR','wrL','wrR','hipL','hipR'];

export const DRILLS={
 swing:{n:'أرجحة الكيتل بيل',fig:'swing',view:'من الجنب',low:115,high:162,dip:140,need:LEG},
 squat:{n:'سكوات غوبلت',fig:'squat',view:'من الجنب',low:100,high:158,dip:135,need:LEG},
 hinge:{n:'ديدلفت بالكيتل بيل',fig:'hinge',view:'من الجنب',low:112,high:162,dip:140,need:LEG},
 press:{n:'ضغط فوق الرأس',fig:'press',view:'من قدّام',low:90,high:155,dip:0,need:ARM},
 pullup:{n:'العقلة',fig:'pullup',view:'من قدّام أو من ورا',low:88,high:148,dip:120,need:ARM},
 hang:{n:'التعلّق على البار',fig:'hang',view:'من قدّام أو من ورا',hold:true,need:ARM},
 rope:{n:'نط الحبل',fig:'rope',view:'من قدّام',need:[...ARM,'knL','knR','anL','anR']}
};
// say: what is shown and spoken. at: joints painted red
export const FAULTS={
 depth:{say:'انزل أكتر، لسا ما وصلت للعمق',at:['hip','kn']},
 lean:{say:'ارفع صدرك، جسمك مايل كتير لقدّام',at:['sh','hip']},
 heel:{say:'نزّل كعبك على الأرض',at:['an']},
 squatty:{say:'لا تنزل سكوات، ادفع وركك لورا',at:['kn','hip']},
 shallow:{say:'ادفع وركك لورا أكتر',at:['hip']},
 lockout:{say:'افرد وركك للآخر وشد المؤخرة',at:['hip']},
 back:{say:'لا ترجع بضهرك لورا، وقّف مستقيم',at:['sh','hip']},
 high:{say:'وقّف الأرجحة عند مستوى الصدر',at:['wr']},
 elbow:{say:'افرد كوعك للآخر فوق راسك',at:['el']},
 tilt:{say:'لا تميل على جنب، شد بطنك',at:['sh','hip']},
 chin:{say:'اسحب لفوق حتى تمر دقنك فوق البار',at:['sh','el']},
 extend:{say:'انزل للآخر وافرد إيديك',at:['el']},
 sway:{say:'ثبّت جسمك، لا تتأرجح',at:['hip','an']},
 even:{say:'اسحب بالجهتين سوا، كتف أعلى من التاني',at:['sh']},
 straight:{say:'افرد إيديك وانت متعلّق',at:['el']},
 jump:{say:'نط أوطى، يكفي سنتيمترات قليلة',at:['an']},
 wide:{say:'قرّب إيديك من خصرك ولف من المعصم',at:['wr']},
 knees:{say:'لا تثني ركبك كتير، نط من مشط القدم',at:['kn']}
};

export class Coach{
  constructor(kind){this.kind=kind;this.d=DRILLS[kind];this.reps=0;this.clean=0;this.held=0;this.counts={};this.run={};this.repFaults=new Set();
    this.state='up';this.min=999;this.dipMin=999;this.peak=0;this.s=null;this.side='L';this.last=0;this.good=0;this.lost=0;this.cycleReady=kind!=='press';this.topGap=9;this.jt=0;this.stamps=[]}
  // lm: 33 points in pixels with visibility, t in ms
  update(lm,t){
    const out={visible:false,rep:false,faults:[],side:this.side};
    const dt=this.last?Math.min(200,t-this.last):0;this.last=t;
    const p={};const a=this.kind==='rope'?.85:.6;
    const usable=lm&&lm.length>=33;
    if(usable)for(const k in I){const q=lm[I[k]],o=this.s&&this.s[k];p[k]=o?{x:o.x+(q.x-o.x)*a,y:o.y+(q.y-o.y)*a,v:q.visibility??1}:{x:q.x,y:q.y,v:q.visibility??1}}
    // from the side one half of the body hides the other, so only the better half has to be seen
    const seen=s=>this.d.need.filter(k=>k.endsWith(s)).every(k=>p[k].v>.5);
    const front=this.d.view!=='من الجنب';
    if(!usable||!(front?seen('L')&&seen('R'):seen('L')||seen('R'))){this.lost+=dt;if(this.lost>600){this.s=null;this.run={}}return out}
    this.lost=0;this.s=p;out.visible=true;
    if(!front){const v=s=>['sh','hip','kn','an'].reduce((n,k)=>n+p[k+s].v,0),o=this.side==='L'?'R':'L';if(v(o)>v(this.side)+.5)this.side=o}
    out.side=this.side;out.points=p;
    const S=this.side,g=k=>p[k+S],sh=mid(p.shL,p.shR),hip=mid(p.hipL,p.hipR),torso=Math.hypot(sh.x-hip.x,sh.y-hip.y)||1;
    const now=[];
    if(this.kind==='rope')this.rope(p,hip,torso,t,now,out);
    else if(this.kind==='hang')this.hang(p,hip,torso,dt,now,out);
    else{
      let m;
      if(!front){
        const knee=ang(g('hip'),g('kn'),g('an')),hipA=ang(g('sh'),g('hip'),g('kn')),face=Math.sign(g('toe').x-g('heel').x)||1;
        const lean=Math.atan2((g('sh').x-g('hip').x)*face,g('hip').y-g('sh').y)*180/Math.PI;
        m=this.kind==='squat'?knee:hipA;
        if(this.kind==='squat'){
          if(knee<130&&lean>52)now.push('lean');
          if(knee<130&&g('toe').y-g('heel').y>torso*.16)now.push('heel');
        }else{
          if(m<125&&knee<(this.kind==='swing'?95:85))now.push('squatty');
          if(m>150&&lean<-13)now.push('back');
          if(this.kind==='swing'&&g('wr').y<p.nose.y-torso*.08)now.push('high');
        }
      }else if(this.kind==='press'){
        const s=p.wrL.y<p.wrR.y?'L':'R';m=ang(p['sh'+s],p['el'+s],p['wr'+s]);
        out.side=s;
        if(p['wr'+s].y>p['sh'+s].y+torso*.25){this.lastMetric=m;return this.close(now,out)} // bell is down, not pressing
        if(!this.cycleReady){if(m<this.d.low)this.cycleReady=true;else return this.close(now,out)}
        if(m>150&&p['wr'+s].y>p.nose.y)m=150;
        if(Math.abs(Math.atan2(sh.x-hip.x,hip.y-sh.y))*180/Math.PI>14)now.push('tilt');
      }else{
        const wr=mid(p.wrL,p.wrR);m=(ang(p.shL,p.elL,p.wrL)+ang(p.shR,p.elR,p.wrR))/2;
        if(wr.y>sh.y-torso*.1){this.state='up';this.min=this.dipMin=999;return this.close(now,out)} // not on the bar
        if(this.state==='down')this.topGap=Math.min(this.topGap,(p.nose.y-wr.y)/torso);
        if(Math.abs(hip.x-wr.x)/torso>.38)now.push('sway');
        if(m<130&&Math.abs(p.shL.y-p.shR.y)/(Math.abs(p.shL.x-p.shR.x)||1)>.27)now.push('even');
      }
      this.cycle(m,out);
    }
    return this.close(now,out);
  }
  cycle(m,out){
    const d=this.d,k=this.kind;
    if(this.state==='up'){
      this.dipMin=Math.min(this.dipMin,m);
      if(m<d.low){this.state='down';this.min=m;this.peak=m;this.topGap=9}
      else if(m>d.high){if(d.dip&&this.dipMin<d.dip)this.hit(k==='squat'?'depth':k==='pullup'?'chin':'shallow',out);this.dipMin=999}
    }else{
      if(m<this.min){this.min=m;this.peak=m}
      this.peak=Math.max(this.peak,m);
      if(m>d.high){
        this.state='up';this.dipMin=999;this.peak=0;
        if(k==='pullup'&&this.topGap>.1)this.hit('chin',out);
        this.rep(out);
      }else if(this.peak>this.min+28&&m<this.peak-22){ // turned round before finishing
        this.hit(k==='pullup'?'extend':k==='press'?'elbow':'lockout',out);this.min=m;this.peak=m;
      }
    }
  }
  rope(p,hip,torso,t,now,out){
    const y=hip.y;if(this.base===undefined){this.base=y;this.lo=y;this.hi=y}
    this.base+=(y-this.base)*.06;
    const up=(this.base-y)/torso; // + when above the running middle
    if(up>.018&&!this.air){this.air=true;this.lo=y}
    if(this.air)this.lo=Math.min(this.lo,y);else this.hi=Math.max(this.hi,y);
    if(this.air&&up<-.008){this.air=false;const h=(this.hi-this.lo)/torso;this.hi=y;
      if(t-this.jt>210&&h>.03){this.jt=t;if(h>.34){this.high=(this.high||0)+1;if(this.high>=2)this.hit('jump',out)}else this.high=0;this.rep(out);this.stamps.push(t);this.stamps=this.stamps.filter(x=>t-x<6000)}}
    out.pace=this.stamps.length>3?Math.round((this.stamps.length-1)*60000/(this.stamps.at(-1)-this.stamps[0])):0;
    if(Math.abs(p.wrL.x-hip.x)/torso>1.0&&Math.abs(p.wrR.x-hip.x)/torso>1.0)now.push('wide');
    if((ang(p.hipL,p.knL,p.anL)+ang(p.hipR,p.knR,p.anR))/2<128)now.push('knees');
  }
  hang(p,hip,torso,dt,now,out){
    const wr=mid(p.wrL,p.wrR);
    if(wr.y>p.nose.y-torso*.1){out.held=this.held;return}
    this.held+=dt;out.held=this.held;out.holding=true;
    if((ang(p.shL,p.elL,p.wrL)+ang(p.shR,p.elR,p.wrR))/2<140)now.push('straight');
    if(Math.abs(hip.x-wr.x)/torso>.34)now.push('sway');
  }
  rep(out){this.reps++;out.rep=true;if(!this.repFaults.size){this.clean++;out.cleanRep=true}this.repFaults.clear()}
  hit(f,out){if(!FAULTS[f])f='lockout';this.counts[f]=(this.counts[f]||0)+1;this.repFaults.add(f);out.faults.push(f)}
  close(now,out){ // a posture fault must last a few frames, and is reported once until it clears
    for(const f of now){this.run[f]=(this.run[f]||0)+1;if(this.run[f]===4)this.hit(f,out)}
    for(const f in this.run)if(!now.includes(f))this.run[f]=0;
    out.active=now.filter(f=>this.run[f]>=4);out.reps=this.reps;out.clean=this.clean;out.held=this.held;return out;
  }
}
