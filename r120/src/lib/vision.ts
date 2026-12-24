import { NATIVE } from './native';
import type { ImageSource, PoseLandmarker } from '@mediapipe/tasks-vision';
const base = process.env.NEXT_PUBLIC_BASE ?? '', cache: Partial<Record<'VIDEO' | 'IMAGE', Promise<PoseLandmarker>>> = {};
let model: Promise<Uint8Array> | undefined;
async function bytes(url: string, on?: (n: number) => void) { const r = await fetch(url); if (!r.ok) throw Error('model'); const rd = r.body!.getReader(), parts: Uint8Array[] = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; on?.(n); } const o = new Uint8Array(n); let i = 0; for (const p of parts) { o.set(p, i); i += p.length; } return o; }
/** Pose Landmarker (lite), served from this site and run on the device. IMAGE mode also returns a body mask, used for background blur. */
export function landmarker(mode: 'VIDEO' | 'IMAGE', on?: (p: number) => void): Promise<PoseLandmarker> {
  return (cache[mode] ??= (async () => {
    const { PoseLandmarker } = await import('@mediapipe/tasks-vision'); model ??= bytes(`${base}/vendor/pose_landmarker_lite.task`, (n) => on?.(Math.min(1, n / 5.8e6))).catch((e) => { model = undefined; throw e; });
    const buf = await model, fs = { wasmLoaderPath: `${base}/vendor/vision_wasm_internal.js`, wasmBinaryPath: `${base}/vendor/vision_wasm_internal.wasm` };
    const mk = (delegate: 'GPU' | 'CPU') => PoseLandmarker.createFromOptions(fs, { baseOptions: { modelAssetBuffer: buf.slice(), delegate }, runningMode: mode, numPoses: 1, minPoseDetectionConfidence: 0.6, minTrackingConfidence: 0.6, outputSegmentationMasks: mode === 'IMAGE' });
    return mode === 'IMAGE' ? mk('CPU') : mk('GPU').catch(() => mk('CPU'));
  })().catch((e) => { delete cache[mode]; throw e; }));
}
export const openCam = (facing: 'user' | 'environment', audio = false) => navigator.mediaDevices.getUserMedia({ audio, video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } } });
export const camError = (e: unknown, ar: boolean) => { const n = (e as Error)?.name; const m: Record<string, [string, string]> = { NotAllowedError: [NATIVE ? 'الإذن مقفول. افتح إعدادات الآيفون، التطبيقات، بعدها هالتطبيق، واسمح للكاميرا والمايك.' : 'الإذن مقفول لهالموقع. افتحه من إعدادات المتصفح، وجرّب مرة تانية.', NATIVE ? 'Permission is off. In iPhone Settings, Apps, R120, allow the camera and microphone.' : 'Permission is blocked for this site. Allow it in the browser settings and try again.'], NotFoundError: ['ما لقينا كاميرا أو مايك على هالجهاز.', 'No camera or microphone found on this device.'], NotReadableError: ['برنامج تاني عم يستخدم الكاميرا. سكّره وجرّب.', 'Another app is using the camera. Close it and try again.'] }; const x = m[n ?? ''] ?? ['ما اشتغلت الكاميرا. جرّب مرة تانية.', 'The camera did not start. Try again.']; return ar ? x[0] : x[1]; };
export const recMime = (audioOnly = false) => (audioOnly ? ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'] : ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']).find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m));
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
/** Blur by shrinking and stretching: Safari has no canvas filter. */
function blurred(src: CanvasImageSource, w: number, h: number, k: number) { const s = canvas(w / k, h / k); s.getContext('2d')!.drawImage(src, 0, 0, s.width, s.height); const o = canvas(w, h), c = o.getContext('2d')!; c.imageSmoothingQuality = 'high'; c.drawImage(s, 0, 0, w, h); return o; }
export interface Framing { cx: number; cy: number; size: number }
/** Copy of a photo with the face and/or background blurred, plus where the body sits. Throws when a blur was asked for and no body was found, so nothing unblurred slips out. The original is never changed. */
export async function preparePhoto(img: ImageBitmap, o: { face: boolean; background: boolean; frame: boolean }): Promise<{ img: CanvasImageSource & { width: number; height: number }; framing: Framing | null }> {
  if (!o.face && !o.background && !o.frame) return { img, framing: null };
  const lm = await landmarker('IMAGE'), k = Math.min(1, 1024 / Math.max(img.width, img.height)), small = canvas(img.width * k, img.height * k); small.getContext('2d')!.drawImage(img, 0, 0, small.width, small.height);
  const r = lm.detect(small as ImageSource), p = r.landmarks[0]; let out: ImageBitmap | HTMLCanvasElement = img;
  try {
    if (!p) { if (o.face || o.background) throw Error('no-body'); return { img, framing: null }; }
    const w = img.width, h = img.height;
    if (o.background) { const m = r.segmentationMasks?.[0]; if (!m) throw Error('no-body'); const a = m.getAsFloat32Array(), mc = canvas(m.width, m.height), mx = mc.getContext('2d')!, d = mx.createImageData(m.width, m.height); for (let i = 0; i < a.length; i++) d.data[i * 4 + 3] = Math.min(255, Math.max(0, (a[i]! - 0.3) * 425)); mx.putImageData(d, 0, 0); const body = canvas(w, h), b = body.getContext('2d')!; b.drawImage(mc, 0, 0, w, h); b.globalCompositeOperation = 'source-in'; b.drawImage(out, 0, 0); const c = blurred(out, w, h, 28); c.getContext('2d')!.drawImage(body, 0, 0); out = c; }
    if (o.face) { const pts = p.slice(0, 11).map((q) => [q.x * w, q.y * h] as const), xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, sh = Math.hypot((p[11]!.x - p[12]!.x) * w, (p[11]!.y - p[12]!.y) * h), rad = Math.max(Math.max(...xs) - Math.min(...xs), sh * 0.42) * 1.15, c = canvas(w, h), g = c.getContext('2d')!; g.drawImage(out, 0, 0); g.save(); g.beginPath(); g.ellipse(cx, cy, rad, rad * 1.3, 0, 0, 7); g.clip(); g.drawImage(blurred(out, w, h, Math.max(24, rad / 3)), 0, 0); g.restore(); out = c; }
    const sy = (p[11]!.y + p[12]!.y) / 2, hy = (p[23]!.y + p[24]!.y) / 2;
    return { img: out, framing: { cx: ((p[11]!.x + p[12]!.x) / 2) * w, cy: ((sy + hy) / 2) * h, size: Math.abs(hy - sy) * h } };
  } finally { r.close?.(); }
}
