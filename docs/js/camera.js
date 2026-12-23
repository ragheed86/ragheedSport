// Full-screen camera: the form coach, and the daily photo with yesterday's picture as a ghost.
import {Coach,DRILLS,FAULTS,INDEX} from './pose.js';
import {S} from './store.js';
const box=document.getElementById('cam');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let ac;export function beep(f=880,d=.12){try{ac??=new(window.AudioContext||window.webkitAudioContext);ac.resume();const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;o.connect(g).connect(ac.destination);g.gain.setValueAtTime(.25,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+d);o.start();o.stop(ac.currentTime+d)}catch{}}
let voice;
function speak(t,urgent){if(S.mute||!window.speechSynthesis)return;const y=speechSynthesis;if(y.speaking&&!urgent)return;if(urgent)y.cancel();
  const u=new SpeechSynthesisUtterance(t);voice??=y.getVoices().find(v=>v.lang.startsWith('ar'));if(voice)u.voice=voice;u.lang='ar-SA';u.rate=1.08;y.speak(u)}
export const mime=()=>['video/mp4;codecs=avc1.42E01E','video/mp4','video/webm;codecs=vp8','video/webm'].find(m=>window.MediaRecorder?.isTypeSupported(m));

let landmarker;
async function bytes(url,on){const r=await fetch(url);if(!r.ok)throw Error(url+' '+r.status);if(!r.body)return new Uint8Array(await r.arrayBuffer());
  const rd=r.body.getReader(),parts=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;on(n)}
  const o=new Uint8Array(n);let i=0;for(const p of parts){o.set(p,i);i+=p.length}return o}
async function detector(on){
  if(landmarker)return landmarker;
  const total=21497594;let a=0,b=0;const up=()=>on(Math.min(1,(a+b)/total));
  const at=p=>new URL('../vendor/'+p,import.meta.url).href;
  const[raw,,V]=await Promise.all([bytes(at('pose_model.json'),n=>{a=n;up()}),bytes(at('vision_wasm_internal.wasm'),n=>{b=n;up()}),import('../vendor/vision.mjs')]);
  // the model travels as base64 in a .json file, a type every host serves
  const model=Uint8Array.from(atob(JSON.parse(new TextDecoder().decode(raw))[0]),c=>c.charCodeAt(0));
  const fs={wasmLoaderPath:at('vision_wasm_internal.js'),wasmBinaryPath:at('vision_wasm_internal.wasm')};
  const mk=d=>V.PoseLandmarker.createFromOptions(fs,{baseOptions:{modelAssetBuffer:model.slice(),delegate:d},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.6,minTrackingConfidence:.6});
  try{landmarker=await mk('GPU')}catch{landmarker=await mk('CPU')}
  return landmarker;
}
export const camError=e=>e?.name==='NotAllowedError'?'الكاميرا مقفولة هون. اسمح إلها من إعدادات المتصفح، أو حلّل فيديو من جوالك.':e?.name==='NotFoundError'?'ما لقينا كاميرا على هالجهاز. فيك تحلّل فيديو بدالها.':'ما قدرنا نشغّل الكاميرا. جرّب مرة تانية، أو حلّل فيديو من جوالك.';
const openCam=facing=>navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:facing,width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30}}});
const BONES=[['shL','shR'],['hipL','hipR'],...['L','R'].flatMap(s=>[['sh'+s,'el'+s],['el'+s,'wr'+s],['sh'+s,'hip'+s],['hip'+s,'kn'+s],['kn'+s,'an'+s],['an'+s,'toe'+s]])];
function skeleton(c,p,side,bad,w,oneSide){
  const k=Math.max(w,c.canvas.height)/220;c.lineCap='round';
  const red=new Set(bad.flatMap(f=>FAULTS[f].at.flatMap(j=>[j+'L',j+'R'])));
  for(const[a,b]of BONES){if(oneSide&&!(a.endsWith(side)&&b.endsWith(side)))continue;if(p[a].v<.4||p[b].v<.4)continue;
    c.beginPath();c.moveTo(p[a].x,p[a].y);c.lineTo(p[b].x,p[b].y);c.lineWidth=k*2.6;c.strokeStyle='#1f1433';c.stroke();c.lineWidth=k*1.5;c.strokeStyle=red.has(a)&&red.has(b)?'#ff6647':'#f9bd20';c.stroke()}
  for(const j in INDEX){if(j==='nose'||p[j].v<.4||oneSide&&!j.endsWith(side))continue;c.beginPath();c.arc(p[j].x,p[j].y,k*(red.has(j)?3.4:1.8),0,7);c.fillStyle=red.has(j)?'#ff6647':'#fff';c.fill()}
}
// Runs one set. src: a video File, or nothing for the live camera. Resolves with the result, or null if nothing was done.
export async function coach(kind,{file}={}){
  const d=DRILLS[kind],C=new Coach(kind);let facing='user',stream,raf,rec,chunks=[],lock,stopped=false,flash=0,sayT=0,lastSay=0;
  box.className='';box.hidden=false;
  box.innerHTML=`<video playsinline muted></video><canvas></canvas><div class="count" hidden><span>0</span><small></small></div><div class="say" hidden></div><div class="cd"></div>
  <div class="hud t"><button class="pill" data-c="stop">إنهاء</button><div class="row"><button class="pill" data-c="mute"></button>${file?'':'<button class="pill" data-c="flip">اقلب الكاميرا</button>'}</div></div>
  <div class="load"><h2>عم نجهّز عين المدرّب</h2><div class="meter"><i style="width:0"></i></div><p>أول مرة بتاخد شوي، وبعدها بتفتح أسرع.</p><button class="pill" data-c="stop">رجوع</button></div>`;
  const $=q=>box.querySelector(q),v=$('video'),cv=$('canvas'),cx=cv.getContext('2d'),mute=$('[data-c=mute]'),lab=()=>mute.textContent=S.mute?'شغّل الصوت':'اكتم الصوت';lab();
  let finish;const done=new Promise(r=>finish=r);
  const say=(t,bad)=>{const e=$('.say');e.hidden=!t;e.textContent=t||'';e.classList.toggle('bad',!!bad);sayT=performance.now()};
  const start=async()=>{stream?.getTracks().forEach(t=>t.stop());stream=await openCam(facing);if(stopped){stream.getTracks().forEach(t=>t.stop());return}
    v.srcObject=stream;await v.play();const m=facing==='user';v.classList.toggle('mir',m);cv.classList.toggle('mir',m)};
  box.onclick=async e=>{const c=e.target.closest('[data-c]')?.dataset.c;
    if(c==='stop')finish();if(c==='mute'){S.mute=!S.mute;if(S.mute)window.speechSynthesis?.cancel();lab()}
    if(c==='flip'){facing=facing==='user'?'environment':'user';try{await start()}catch(er){say(camError(er),true)}}};
  let url,err;
  try{
    beep(1,.01);
    if(file){url=URL.createObjectURL(file);v.src=url;await new Promise((r,j)=>{v.onloadeddata=r;v.onerror=()=>j(Error('video'))})}else await start();
    const lm=await Promise.race([detector(p=>{const i=$('.load i');if(i)i.style.width=p*100+'%'}),done]);
    if(!lm)throw Error('stopped');
    $('.load').remove();navigator.wakeLock?.request('screen').then(l=>stopped?l.release():lock=l).catch(()=>{});
    if(!file){say(`حط الجوال ${d.view}، وابعد حتى يبين جسمك كامل`);speak('خد مكانك');for(let i=5;i>0&&!stopped;i--){$('.cd').textContent=i;beep(500);if(await Promise.race([wait(1000).then(()=>0),done.then(()=>1)]))throw Error('stopped')}$('.cd').textContent='';beep(1000,.3);say('')}
    $('.count').hidden=false;$('.count small').textContent=d.hold?'ثانية':'نظيف';
    const shot=document.createElement('canvas'),sx=shot.getContext('2d'),W=()=>{const k=Math.min(1,720/Math.max(v.videoWidth,v.videoHeight));shot.width=Math.round(v.videoWidth*k/2)*2;shot.height=Math.round(v.videoHeight*k/2)*2};W();
    if(!file&&mime()&&shot.captureStream)try{rec=new MediaRecorder(shot.captureStream(24),{mimeType:mime(),videoBitsPerSecond:1.8e6});rec.ondataavailable=e=>e.data.size&&chunks.push(e.data);rec.start(1000)}catch{rec=null}
    if(file){v.play();v.onended=()=>finish()}
    let seen=-1,ts=0;
    const loop=()=>{ if(stopped)return;raf=requestAnimationFrame(loop);
      if(v.readyState<2||v.currentTime===seen)return;seen=v.currentTime;
      if(cv.width!==v.videoWidth||cv.height!==v.videoHeight){cv.width=v.videoWidth;cv.height=v.videoHeight;if(!rec)W()}
      const now=performance.now(),w=cv.width,h=cv.height;ts=Math.max(ts+1,Math.round(now));
      const res=lm.detectForVideo(v,ts),pts=res.landmarks[0]?.map(p=>({x:p.x*w,y:p.y*h,visibility:p.visibility}))||[];
      const o=C.update(pts,file?seen*1000+1:now);
      cx.clearRect(0,0,w,h);if(o.points)skeleton(cx,o.points,o.side,o.active?.length?o.active:flash>now?[o.lastFault||last].filter(Boolean):[],w,d.view==='من الجنب');
      if(rec){const m=facing==='user';sx.save();if(m){sx.translate(shot.width,0);sx.scale(-1,1)}sx.drawImage(v,0,0,shot.width,shot.height);sx.drawImage(cv,0,0,shot.width,shot.height);sx.restore()}
      if(o.faults.length){const f=o.faults[0];last=f;flash=now+1500;say(FAULTS[f].say,true);if(now-lastSay>2500){lastSay=now;beep(240,.25);speak(FAULTS[f].say,true)}}
      const bad=flash>now||o.active?.length>0;box.classList.toggle('bad',bad);
      if(!bad&&now-sayT>1800)say(o.visible?'':'ابعد شوي حتى يبين جسمك كامل');
      const n=d.hold?Math.floor(C.held/1000):C.clean;
      if(String(n)!==$('.count span').textContent){$('.count span').textContent=n;if(!d.hold&&o.cleanRep){beep(1200,.07);if(kind!=='rope'||n%10===0)speak(String(n))}else if(d.hold&&n&&n%10===0)speak(String(n))}
      if(!d.hold)$('.count small').textContent=`نظيف من ${C.reps}`+(o.pace?`، ${o.pace} نطة بالدقيقة`:'');
    };let last;loop();
    await done;
  }catch(e){if(e.message!=='stopped'){console.error(e);err=e}}
  stopped=true;cancelAnimationFrame(raf);window.speechSynthesis?.cancel();lock?.release?.();
  let video=null;if(rec&&rec.state!=='inactive'){await new Promise(r=>{rec.onstop=r;rec.stop()});video=new Blob(chunks,{type:rec.mimeType.split(';')[0]})}
  stream?.getTracks().forEach(t=>t.stop());v.srcObject=null;if(url)URL.revokeObjectURL(url);
  box.hidden=true;box.innerHTML='';box.className='';
  if(err)throw err;
  return C.reps||C.held>1000||Object.keys(C.counts).length?{kind,reps:C.reps,clean:C.clean,held:Math.floor(C.held/1000),counts:C.counts,video}:null;
}
// Takes one 3:4 photo. ghost: the last photo of this kind, shown over the camera only.
export async function photo(type,ghost){
  let facing='user',stream,secs=type==='body'?10:3;const gu=ghost&&URL.createObjectURL(ghost);
  box.className='photo';box.hidden=false;
  box.innerHTML=`<video playsinline muted></video>${gu?`<img class="ghost" src="${gu}" alt="">`:''}<div class="cd"></div>
  <div class="hud t"><button class="pill" data-c="stop">رجوع</button><div class="row">${gu?'<button class="pill" data-c="ghost">أخفِ الخيال</button>':''}<button class="pill" data-c="flip">اقلب</button></div></div>
  <div class="hud b"><button class="pill" data-c="secs">بعد ${secs} ثواني</button><button class="shutter" data-c="snap" aria-label="صوّر"></button><span class="pill">${type==='face'?'سلفي':'جسم'}</span></div>`;
  const $=q=>box.querySelector(q),v=$('video');let finish,out=null,busy=false,closed=false;const done=new Promise(r=>finish=r);
  const start=async()=>{stream?.getTracks().forEach(t=>t.stop());stream=await openCam(facing);if(closed)return stream.getTracks().forEach(t=>t.stop());v.srcObject=stream;v.classList.toggle('mir',facing==='user');await v.play()};
  box.onclick=async e=>{const c=e.target.closest('[data-c]')?.dataset.c;if(c==='stop')finish();
    if(c==='ghost'){const g=$('.ghost');g.hidden=!g.hidden;$('[data-c=ghost]').textContent=g.hidden?'أظهر الخيال':'أخفِ الخيال'}
    if(c==='flip'){facing=facing==='user'?'environment':'user';start().catch(()=>{})}
    if(c==='secs'){secs={3:10,10:0,0:3}[secs];$('[data-c=secs]').textContent=secs?`بعد ${secs} ثواني`:'فوراً'}
    if(c==='snap'&&!busy){busy=true;for(let i=secs;i>0&&!closed;i--){$('.cd').textContent=i;beep(500);await wait(1000)}if(closed)return;beep(1300,.2);
      // what the ghost lines up with is the visible, cropped frame, so save exactly that
      const r=box.clientWidth/box.clientHeight,vw=v.videoWidth,vh=v.videoHeight,w=Math.min(vw,vh*r),h=w/r,s=document.createElement('canvas');s.height=Math.min(1440,Math.round(h*1.0));s.width=Math.round(s.height*r);
      const x=s.getContext('2d');if(facing==='user'){x.translate(s.width,0);x.scale(-1,1)}x.drawImage(v,(vw-w)/2,(vh-h)/2,w,h,0,0,s.width,s.height);
      out=await new Promise(r=>s.toBlob(r,'image/jpeg',.88));finish()}};
  let err;try{beep(1,.01);await start();await done}catch(e){err=e}
  closed=true;stream?.getTracks().forEach(t=>t.stop());box.hidden=true;box.innerHTML='';box.className='';if(gu)URL.revokeObjectURL(gu);
  if(err)throw err;return out;
}
// Draws the photos into a vertical video in real time and records it. items: [{blob,label,sub}]
export async function montage(items,ms,on){
  const c=document.createElement('canvas');c.width=720;c.height=1280;const x=c.getContext('2d'),type=mime();
  if(!type||!c.captureStream)throw Error('rec');
  const load=b=>createImageBitmap(b);
  const cover=(i,a)=>{const k=Math.max(720/i.width,1280/i.height);x.globalAlpha=a;x.drawImage(i,(720-i.width*k)/2,(1280-i.height*k)/2,i.width*k,i.height*k);x.globalAlpha=1};
  await document.fonts.load('90px Lalezar','اليوم 1');
  let cur=await load(items[0].blob),next=items[1]&&await load(items[1].blob),i=0;
  const paint=f=>{cover(cur,1);if(next&&f>.7)cover(next,(f-.7)/.3);const it=items[i];
    x.fillStyle='#f9bd20';x.beginPath();x.roundRect(40,1070,640,150,75);x.fill();x.fillStyle='#1f1433';x.direction='rtl';x.textBaseline='middle';
    x.font='92px Lalezar';x.textAlign='right';x.fillText(it.label,636,1152);if(it.sub){x.font='62px Lalezar';x.textAlign='left';x.fillText(it.sub,84,1152)}};
  paint(0);const r=new MediaRecorder(c.captureStream(30),{mimeType:type,videoBitsPerSecond:6e6}),ch=[];r.ondataavailable=e=>e.data.size&&ch.push(e.data);r.start();
  for(;i<items.length;){const hold=i===0||i===items.length-1?Math.max(ms,1100):ms,t0=performance.now();
    for(;;){const f=(performance.now()-t0)/hold;if(f>=1)break;paint(f);await new Promise(q=>requestAnimationFrame(q))}
    on((i+1)/items.length);if(i===items.length-1)break;cur=next;i++;next=items[i+1]&&await load(items[i+1].blob)}
  await new Promise(q=>{r.onstop=q;r.stop()});return new Blob(ch,{type:type.split(';')[0]});
}
