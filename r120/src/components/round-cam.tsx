'use client';
import { useEffect, useRef, useState } from 'react';
import { screenOn } from '@/lib/native';
import { Coach, DRILLS, FAULTS, Feedback, type DrillKey, type Fault, type Lm } from '@/lib/pose';
import { beep, say } from '@/lib/sound';
import { drawStance, facing as heading, isSide, OFF, offBy } from '@/lib/stance';
import { camError, landmarker, openCam } from '@/lib/vision';
import { COL, draw, JN } from './coach-cam';
import { cx, useApp } from './ui';
export type Watch = 'rest' | 'place' | 'work';
export interface Told { t: string; c: keyof typeof COL }
/** Nobody can reach the phone from three metres away, so the shadow gives up by itself. */
const PATIENCE = 25000;
/** The camera behind a whole workout. It stays open from the first round to the last; `watch` says what to do with the picture and `set` changes with every set. */
export function RoundCam({ drill, skip, watch, set, facing, voice, onReady, onPlaced, onRep, onTell, onError }: { drill: DrillKey; /** Corrections that don't fit this exercise. */ skip?: Fault[]; watch: Watch; set: string; facing: 'user' | 'environment'; voice: boolean; onReady: () => void; onPlaced: () => void; onRep: (reps: number, clean: number) => void; onTell: (m: Told) => void; onError: (m: string) => void }) {
  const { L, ar } = useApp(), video = useRef<HTMLVideoElement>(null), cv = useRef<HTMLCanvasElement>(null), [load, setLoad] = useState<number | null>(0), [tall, setTall] = useState(true), now = useRef({ drill, skip, watch, set, voice, onReady, onPlaced, onRep, onTell, onError }); now.current = { drill, skip, watch, set, voice, onReady, onPlaced, onRep, onTell, onError };
  useEffect(() => {
    let on = true, raf = 0, stream: MediaStream | null = null, lock: Awaited<ReturnType<typeof screenOn>> | null = null; const v = video.current!, c = cv.current!;
    void (async () => {
      try {
        stream = await openCam(facing); if (!on) { stream.getTracks().forEach((t) => t.stop()); return; } v.srcObject = stream; await v.play(); if (!on) return; setTall(v.videoHeight > v.videoWidth);
        const lm = await landmarker('VIDEO', (n) => on && setLoad(n)); if (!on) return; setLoad(null); now.current.onReady(); screenOn().then((l) => { if (on) lock = l; else void l.release(); }).catch(() => {});
        const x = c.getContext('2d')!; let seen = -1, ts = 0, before = performance.now(), job = '', coach = new Coach(drill, skip), fb = new Feedback(), t0 = 0, good = 0, flip = false, turned = 0, told = '', spoke = 0, wait = 0, lastMsg = -1e9, lastBad: Fault | null = null, placed = false;
        const tell = (t: string, k: keyof typeof COL) => { if (t !== told) { told = t; now.current.onTell({ t, c: k }); } };
        const loop = () => {
          if (!on) return; raf = requestAnimationFrame(loop); if (v.readyState < 2 || v.currentTime === seen) return; seen = v.currentTime; const o = now.current, at = performance.now(), dt = Math.min(200, at - before), w = v.videoWidth, h = v.videoHeight; before = at; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
          const id = `${o.watch}|${o.drill}|${o.set}`; if (id !== job) { job = id; coach = new Coach(o.drill, o.skip); fb = new Feedback(); t0 = at; good = 0; told = ''; spoke = at; lastMsg = -1e9; lastBad = null; placed = false; wait = 0; x.clearRect(0, 0, w, h); }
          if (o.watch === 'rest') return; // the phone rests with you
          ts = Math.max(ts + 1, Math.round(at)); const pts: Lm[] = lm.detectForVideo(v, ts).landmarks[0]?.map((p) => ({ x: p.x * w, y: p.y * h, visibility: p.visibility })) ?? [], q = coach.update(pts, at - t0 + 1), miss = q.missing.map((m) => JN[m]?.[ar ? 0 : 1]).filter(Boolean).join(ar ? ' و' : ', '); x.clearRect(0, 0, w, h);
          if (o.watch === 'place') {
            const off = q.points && offBy(o.drill, q.points, q.side, w, h), ok = !!q.points && !off; if (q.points && isSide(o.drill)) { const d = heading(pts); turned = d && d < 0 !== flip ? turned + 1 : 0; if (turned > 12) { flip = !flip; turned = 0; } }
            good = ok ? good + dt : Math.max(0, good - dt * 2); drawStance(x, o.drill, { color: ok ? COL.ok : '#f5f2ea', alpha: ok ? 0.5 : 0.38, flip });
            const t = ok ? (ar ? 'ممتاز، خليك هيك' : 'Good, hold it') : off ? OFF[off](o.drill)[ar ? 0 : 1] : q.reason === 'joints' ? (ar ? `مو مبين: ${miss}. ابعد شوي` : `Hidden: ${miss}. Step back a little`) : ar ? 'اوقف قدام الكاميرا، جوّا الظل' : 'Stand in front of the camera, inside the shadow';
            if (t !== told) { wait += dt; if (wait > 350 || !told) { wait = 0; tell(t, ok ? 'ok' : 'lost'); if (o.voice && at - spoke > 3500) { say(t, ar, true); spoke = at; } } } else wait = 0;
            if (!placed && (good >= 1000 || at - t0 > PATIENCE)) { placed = true; beep(1000, 0.15); o.onPlaced(); }
            return;
          }
          const t = at - t0, said = q.faults.length ? fb.pick(q.faults, t) : null, bad = q.active[0] ?? said ?? (t - lastMsg < 1500 ? lastBad : null), side = DRILLS[o.drill].view === 'side';
          if (q.points) draw(x, q.points, COL.ok, { ...(side && { side: q.side }), ...(bad && { bad: new Set(FAULTS[bad].at), badCol: COL[FAULTS[bad].level] }) });
          if (said) { const m = ar ? FAULTS[said].ar : FAULTS[said].en; told = ''; tell(m, FAULTS[said].level); lastMsg = t; lastBad = said; beep(FAULTS[said].level === 'red' ? 240 : 420, 0.2); if (o.voice) say(m, ar, true); }
          else if (!q.visible) tell(q.reason === 'joints' ? (ar ? `العد واقف: ${miss} مو مبين` : `Not counting: ${miss} hidden`) : ar ? 'العد واقف: ما في حدا بالصورة' : 'Not counting: nobody in view', 'lost');
          else if (t - lastMsg > 2200) tell(ar ? 'مبين كامل، كمّل' : 'In view, keep going', 'ok');
          if (q.rep) { if (q.cleanRep) beep(1200, 0.07); if (o.voice && !said) say(String(coach.reps), ar); o.onRep(coach.reps, coach.clean); }
        }; loop();
      } catch (e) { if (on) { stream?.getTracks().forEach((t) => t.stop()); setLoad(null); now.current.onError((e as Error).message === 'model' ? L('ما نزل ملف التحليل. تأكد من النت لأول مرة.', 'The analysis file did not load. The first run needs a connection.') : camError(e, ar)); } }
    })();
    return () => { on = false; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); void lock?.release().catch(() => {}); };
  }, [facing]); // eslint-disable-line
  const m = facing === 'user';
  return <div className="absolute inset-x-0 top-0 bottom-[calc(env(safe-area-inset-bottom)+104px)] bg-black"><video ref={video} playsInline muted className={cx('absolute inset-0 size-full', tall ? 'object-cover' : 'object-contain', m && '-scale-x-100', watch === 'rest' && 'opacity-40')} /><canvas ref={cv} className={cx('absolute inset-0 size-full', tall ? 'object-cover' : 'object-contain', m && '-scale-x-100')} />
    {load !== null && <div className="absolute inset-0 grid place-items-center bg-black/85 p-8 text-center"><div className="w-full max-w-sm"><p className="mb-3 text-xl font-bold">{L('عم نجهّز المدرب', 'Preparing the coach')}</p><div className="h-2 overflow-hidden rounded-full bg-white/25"><div className="h-full rounded-full bg-hot" style={{ width: `${load * 100}%` }} /></div></div></div>}</div>;
}
