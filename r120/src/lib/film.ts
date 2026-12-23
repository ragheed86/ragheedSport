import { preparePhoto, recMime, type Framing } from './vision';
/* One renderer for the transformation video and the documentary: scenes are drawn on a canvas in real time and recorded on the device. No watermark. */
export const RATIOS = { '9:16': [9, 16], '16:9': [16, 9], '1:1': [1, 1], '4:5': [4, 5] } as const;
export type Ratio = keyof typeof RATIOS;
export const sizeOf = (r: Ratio, short: 1080 | 2160): [number, number] => { const [a, b] = RATIOS[r], k = short / Math.min(a, b); return [Math.round((a * k) / 2) * 2, Math.round((b * k) / 2) * 2]; };
export interface Scene { image?: Blob; video?: Blob; audio?: Blob; title?: string; big?: string; lines?: string[]; progress?: number; seconds: number; gapNote?: string }
export interface Opts { ratio: Ratio; short: 1080 | 2160; transition: 'cut' | 'fade' | 'wipe'; music?: Blob; blurFace: boolean; blurBackground: boolean; steady: boolean; rtl: boolean; signal: AbortSignal; on: (p: number) => void }
/** 4K is only offered when the photos really hold that many pixels. */
export const can4K = (sizes: { w: number; h: number }[]) => sizes.length > 0 && sizes.every((s) => Math.min(s.w, s.h) >= 2160);
export async function render(scenes: Scene[], o: Opts): Promise<Blob> {
  const type = recMime(); if (!type || !HTMLCanvasElement.prototype.captureStream) throw Error('unsupported'); if (!scenes.length) throw Error('empty');
  const [W, H] = sizeOf(o.ratio, o.short), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { alpha: false })!, u = Math.min(W, H) / 1080, ac = new AudioContext(), dest = ac.createMediaStreamDestination(), stop = () => { if (o.signal.aborted) throw new DOMException('cancelled', 'AbortError'); };
  await Promise.all([document.fonts.load('700 100px "Saira Extra Condensed"', '0'), document.fonts.load('700 50px "IBM Plex Sans Arabic"', 'اليوم'), document.fonts.load('700 50px "Space Grotesk"', 'Day')]);
  type Ready = { s: Scene; img?: CanvasImageSource & { width: number; height: number }; framing?: Framing | null; vid?: HTMLVideoElement; url?: string; len: number };
  let base: Framing | null = null;
  const prep = async (s: Scene): Promise<Ready> => {
    if (s.image) { const p = await preparePhoto(await createImageBitmap(s.image), { face: o.blurFace, background: o.blurBackground, frame: o.steady }); if (p.framing && !base) { const k = Math.max(W / p.img.width, H / p.img.height); base = { cx: p.framing.cx * k + (W - p.img.width * k) / 2, cy: p.framing.cy * k + (H - p.img.height * k) / 2, size: p.framing.size * k }; } return { s, ...p, len: s.seconds }; }
    if (s.video) { const v = document.createElement('video'), url = URL.createObjectURL(s.video); v.src = url; v.muted = true; v.playsInline = true; await new Promise<void>((r, j) => { v.onloadeddata = () => r(); v.onerror = () => j(Error('video')); }); return { s, vid: v, url, len: Number.isFinite(v.duration) ? Math.min(v.duration, s.seconds) : s.seconds }; }
    return { s, len: s.seconds };
  };
  const paint = (r: Ready, a = 1, wipe = 1) => {
    x.save(); x.globalAlpha = a; if (wipe < 1) { x.beginPath(); x.rect(o.rtl ? W * (1 - wipe) : 0, 0, W * wipe, H); x.clip(); } x.fillStyle = '#111211'; x.fillRect(0, 0, W, H);
    const m = r.vid ?? r.img; if (m) { const w = r.vid ? r.vid.videoWidth : r.img!.width, h = r.vid ? r.vid.videoHeight : r.img!.height; let k = Math.max(W / w, H / h), dx = (W - w * k) / 2, dy = (H - h * k) / 2;
      // steady framing only moves and scales the whole picture evenly; it never reshapes the body
      if (o.steady && r.framing && base && r.framing.size > 0) { k = Math.max(k, Math.min(k * 1.6, base.size / r.framing.size)); dx = Math.min(0, Math.max(W - w * k, base.cx - r.framing.cx * k)); dy = Math.min(0, Math.max(H - h * k, base.cy - r.framing.cy * k)); } x.drawImage(m, dx, dy, w * k, h * k); }
    const f = (s: number, num = false) => `700 ${s * u}px ${num ? '"Saira Extra Condensed"' : o.rtl ? '"IBM Plex Sans Arabic"' : '"Space Grotesk"'}, sans-serif`, edge = o.rtl ? W - 56 * u : 56 * u; x.direction = o.rtl ? 'rtl' : 'ltr'; x.textAlign = o.rtl ? 'right' : 'left'; x.textBaseline = 'alphabetic';
    const t = (s: string, y: number, font: string, color: string) => { x.font = font; let q = s; while (x.measureText(q).width > W - 112 * u && q.length > 4) q = q.slice(0, -2); if (q !== s) q += '…'; if (m) { x.lineWidth = 10 * u; x.lineJoin = 'round'; x.strokeStyle = '#111211b0'; x.strokeText(q, edge, y); } x.fillStyle = color; x.fillText(q, edge, y); };
    let y = H - (r.s.progress !== undefined ? 110 : 80) * u; for (const l of [...(r.s.lines ?? [])].reverse()) { t(l, y, f(46), '#f4f1e8'); y -= 66 * u; } if (r.s.big) { t(r.s.big, y, f(270, true), '#f4f1e8'); y -= 230 * u; }
    if (r.s.title) { const words = r.s.title.split(' '), ls: string[] = ['']; x.font = f(78); for (const w of words) { const n = (ls.at(-1) + ' ' + w).trim(); if (x.measureText(n).width > W - 112 * u && ls.at(-1)) ls.push(w); else ls[ls.length - 1] = n; } const y0 = m ? 170 * u : H / 2 - (ls.length - 1) * 50 * u; ls.slice(0, 7).forEach((l, i) => t(l, y0 + i * 100 * u, f(78), '#f4f1e8')); }
    if (r.s.gapNote) t(r.s.gapNote, H / 2, f(60), '#858886'); if (r.s.progress !== undefined) { x.fillStyle = '#ffffff40'; x.fillRect(56 * u, H - 64 * u, W - 112 * u, 10 * u); x.fillStyle = '#ff572d'; const w = (W - 112 * u) * r.s.progress; x.fillRect(o.rtl ? W - 56 * u - w : 56 * u, H - 64 * u, w, 10 * u); } x.restore();
  };
  const free = (r: Ready) => { r.vid?.pause(); if (r.url) URL.revokeObjectURL(r.url); (r.img as ImageBitmap | undefined)?.close?.(); };
  let rec: MediaRecorder | null = null, cur: Ready | null = null, music: AudioBufferSourceNode | null = null; const chunks: Blob[] = [], stream = c.captureStream(30);
  try {
    const withSound = !!o.music || scenes.some((s) => s.audio); await ac.resume(); if (withSound) stream.addTrack(dest.stream.getAudioTracks()[0]!);
    const total = scenes.reduce((n, s) => n + s.seconds, 0); let passed = 0; cur = await prep(scenes[0]!); stop(); paint(cur);
    if (o.music) { music = ac.createBufferSource(); music.buffer = await ac.decodeAudioData(await o.music.arrayBuffer()); music.loop = true; const g = ac.createGain(); g.gain.value = scenes.some((s) => s.audio) ? 0.25 : 0.8; music.connect(g).connect(dest); }
    rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: o.short === 2160 ? 32e6 : 12e6 }); rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); }; rec.start(1000); music?.start();
    for (let i = 0; i < scenes.length; i++) {
      const next = scenes[i + 1] ? prep(scenes[i + 1]!) : null; next?.catch(() => {}); let voice: AudioBufferSourceNode | null = null, len = cur.len;
      if (cur.s.audio) try { voice = ac.createBufferSource(); voice.buffer = await ac.decodeAudioData(await cur.s.audio.arrayBuffer()); voice.connect(dest); len = Math.max(len, voice.buffer.duration); voice.start(); } catch { voice = null; }
      if (cur.vid) await cur.vid.play().catch(() => {}); let ready: Ready | null = null; void next?.then((r) => { ready = r; }, () => {}); const t0 = performance.now(), tr = o.transition === 'cut' ? 0 : Math.min(0.5, len * 0.35);
      for (;;) { stop(); const t = (performance.now() - t0) / 1000; if (t >= len) break; paint(cur); const k = tr ? (t - (len - tr)) / tr : 0; if (k > 0 && ready) { if (o.transition === 'fade') paint(ready, k); else paint(ready, 1, k); } o.on(Math.min(0.99, (passed + Math.min(t, cur.s.seconds)) / total)); await new Promise((r) => (document.hidden ? setTimeout(r, 33) : requestAnimationFrame(r))); }
      voice?.stop(); passed += cur.s.seconds; const old = cur; if (next) cur = await next; free(old);
    }
    await new Promise<void>((r) => { rec!.onstop = () => r(); rec!.stop(); }); o.on(1); const b = new Blob(chunks, { type: type.split(';')[0]! }); if (!b.size) throw Error('empty'); return b;
  } finally { if (rec && rec.state !== 'inactive') rec.stop(); try { music?.stop(); } catch { /* not started */ } stream.getTracks().forEach((t) => t.stop()); if (cur) free(cur); void ac.close(); }
}
