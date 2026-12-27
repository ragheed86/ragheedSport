'use client';
import { useEffect, useRef, useState } from 'react';
import type { Stage } from '@/lib/athlete';
import { MOVES, type MoveKey } from '@/lib/moves';
import { DRILLS } from '@/lib/pose';
import { cx, useApp } from './ui';
/** A turning view that starts three quarters on, from the side the camera coach will watch. */
const START = (m: MoveKey) => (DRILLS[MOVES[m].drill].view === 'side' ? 0.95 : 0.35);
/** The exercise performed by the 3D athlete, over and over. Drag to look from another side. `clear` leaves the picture behind it visible. */
export function Demo3D({ move, className, still, slow }: { move: MoveKey; className?: string; still?: boolean; slow?: boolean }) {
  const { L, ar } = useApp(), cv = useRef<HTMLCanvasElement>(null), st = useRef<Stage | null>(null), view = useRef({ az: START(move), tilt: 0.12 }), now = useRef({ move, still, slow }), [bad, setBad] = useState(false); now.current = { move, still, slow };
  useEffect(() => { view.current = { az: START(move), tilt: 0.12 }; st.current?.show(move); st.current?.turn(view.current.az, view.current.tilt); }, [move]);
  useEffect(() => {
    let on = true, raf = 0, last = 0, t = 0; const c = cv.current!, ro = new ResizeObserver(() => { if (c.clientWidth && c.clientHeight) { st.current?.size(c.clientWidth, c.clientHeight); st.current?.at(t); } });
    void import('@/lib/athlete').then(({ stage }) => {
      if (!on) return; const s = stage(c, document.documentElement.dataset.theme !== 'light'); st.current = s; s.show(now.current.move); s.turn(view.current.az, view.current.tilt); s.size(c.clientWidth || 200, c.clientHeight || 260); ro.observe(c);
      // thirty pictures a second is smooth enough here and leaves the phone's power to the coach
      const tick = (n: number) => { if (!on) return; raf = requestAnimationFrame(tick); if (n - last < 31 || document.hidden) return; const dt = Math.min(100, n - last); last = n; if (!now.current.still) t = (t + dt / (MOVES[now.current.move].ms * (now.current.slow ? 2 : 1))) % 1; s.at(t); }; raf = requestAnimationFrame(tick);
    }).catch(() => { if (on) setBad(true); });
    return () => { on = false; cancelAnimationFrame(raf); ro.disconnect(); st.current?.end(); st.current = null; };
  }, []);
  const drag = useRef<{ x: number; y: number } | null>(null), name = ar ? MOVES[move].ar : MOVES[move].en;
  if (bad) return <div className={cx('grid place-items-center p-3 text-center text-sm', className)}>{L('ما قدر جهازك يعرض المجسّم.', 'This device could not show the 3D view.')}</div>;
  return <canvas ref={cv} role="img" aria-label={L(`مجسّم ثلاثي الأبعاد: ${name}`, `3D demonstration: ${name}`)} className={cx('block touch-pan-y select-none', className)} onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { const d = drag.current; if (!d) return; view.current.az -= (e.clientX - d.x) * 0.011; view.current.tilt += (e.clientY - d.y) * 0.004; drag.current = { x: e.clientX, y: e.clientY }; view.current.tilt = Math.min(1.1, Math.max(0, view.current.tilt)); st.current?.turn(view.current.az, view.current.tilt); }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} />;
}
