/* Draws the 3D athlete. Loaded only when a screen shows it, because the 3D library is large. */
import * as T from 'three';
import { bodyAt, MOVES, type Body, type MoveKey, type V3 } from './moves';
type Part = { mesh: T.Object3D; put: (b: Body) => void };
const C = { skin: '#a9a7a2', shirt: '#4b4e4c', shorts: '#2a2d2b', shoe: '#6a6d6a', sole: '#f5f2ea', hair: '#141514', bell: '#d9ff43', handle: '#8f9693' };
const UP = new T.Vector3(0, 1, 0), v = (a: V3) => new T.Vector3(...a);
export interface Stage { show: (m: MoveKey) => void; /** Draws one moment, `t` from 0 to 1. */ at: (t: number) => void; turn: (azimuth: number, tilt?: number) => void; size: (w: number, h: number) => void; end: () => void }
export function stage(canvas: HTMLCanvasElement, dark: boolean): Stage {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' }), scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 0.1, 30), junk: { dispose: () => void }[] = [], parts: Part[] = [], mats = new Map<string, T.MeshStandardMaterial>();
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.15;
  const mat = (c: string, rough = 0.75, metal = 0) => { let m = mats.get(c); if (!m) { m = new T.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal }); mats.set(c, m); junk.push(m); } return m; };
  const mesh = (g: T.BufferGeometry, m: T.Material) => { junk.push(g); const x = new T.Mesh(g, m); x.castShadow = x.receiveShadow = true; return x; };
  scene.add(new T.HemisphereLight('#ffffff', '#5a5f66', 1.5)); const sun = new T.DirectionalLight('#ffffff', 3); sun.position.set(2.2, 4.2, 2.6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 4; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 2.4, bottom: -1.2, near: 0.5, far: 9 }); const rim = new T.DirectionalLight('#ffffff', 1.6); rim.position.set(-2.5, 2.2, -2.8); scene.add(sun, rim);
  const floor = mesh(new T.CircleGeometry(1.25, 64), new T.MeshStandardMaterial({ color: dark ? '#2b2e2b' : '#ddd8ca', roughness: 1 })); junk.push(floor.material as T.Material); floor.rotation.x = -Math.PI / 2; floor.castShadow = false; scene.add(floor);
  const ring = mesh(new T.RingGeometry(1.22, 1.25, 64), new T.MeshBasicMaterial({ color: '#d9ff43' })); junk.push(ring.material as T.Material); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.002; ring.castShadow = false; scene.add(ring);
  /** A limb turned on a lathe from radii along its length, so muscles bulge where they should. */
  const limb = (from: keyof Body['j'], to: keyof Body['j'], radii: number[], color: string, a = 0, b = 1) => {
    const pts = radii.map((r, i) => new T.Vector2(r, i / (radii.length - 1))), curve = new T.SplineCurve(pts).getPoints(20).map((p) => new T.Vector2(Math.max(0.001, p.x), p.y)), x = mesh(new T.LatheGeometry(curve, 20), mat(color)); scene.add(x);
    parts.push({ mesh: x, put: ({ j }) => { const p = v(j[from]), d = v(j[to]).sub(p), n = d.length(); x.position.copy(p).addScaledVector(d, a); x.scale.set(1, n * (b - a), 1); x.quaternion.setFromUnitVectors(UP, d.normalize()); } });
  };
  const ball = (at: keyof Body['j'], r: number, color: string, drop = 0) => { const x = mesh(new T.SphereGeometry(r, 20, 14), mat(color)); scene.add(x); parts.push({ mesh: x, put: ({ j }) => x.position.set(j[at][0], j[at][1] - drop, j[at][2]) }); };
  for (const s of ['L', 'R'] as const) {
    limb(`hip${s}`, `kn${s}`, [0.082, 0.088, 0.078, 0.062, 0.05], C.skin); limb(`hip${s}`, `kn${s}`, [0.094, 0.099, 0.094, 0.087], C.shorts, -0.04, 0.6); ball(`kn${s}`, 0.052, C.skin); limb(`kn${s}`, `an${s}`, [0.05, 0.06, 0.057, 0.041, 0.034], C.skin); limb(`kn${s}`, `an${s}`, [0.044, 0.039, 0.04], C.sole, 0.8, 1.02);
    ball(`sh${s}`, 0.064, C.shirt, 0.014); limb(`sh${s}`, `el${s}`, [0.05, 0.053, 0.047, 0.038], C.skin); limb(`sh${s}`, `el${s}`, [0.062, 0.064, 0.061], C.shirt, 0, 0.5); ball(`el${s}`, 0.039, C.skin); limb(`el${s}`, `wr${s}`, [0.038, 0.044, 0.036, 0.026], C.skin);
    const hand = mesh(new T.SphereGeometry(1, 16, 12), mat(C.skin)); hand.scale.set(0.036, 0.05, 0.042); scene.add(hand); parts.push({ mesh: hand, put: ({ j }) => { const d = v(j[`wr${s}`]).sub(v(j[`el${s}`])).normalize(); hand.position.copy(v(j[`wr${s}`])).addScaledVector(d, 0.035); hand.quaternion.setFromUnitVectors(UP, d); } });
    const shoe = new T.Group(), top = mesh(new T.CapsuleGeometry(0.044, 0.15, 6, 16), mat(C.shoe)), sole = mesh(new T.CapsuleGeometry(0.047, 0.16, 4, 16), mat(C.sole)); top.rotation.x = sole.rotation.x = Math.PI / 2; top.scale.set(1, 1, 0.95); sole.scale.set(1, 1, 0.34); top.position.y = 0.032; sole.position.y = 0.004; shoe.add(top, sole); scene.add(shoe);
    parts.push({ mesh: shoe, put: ({ j }) => { const h = v(j[`heel${s}`]), t = v(j[`toe${s}`]); shoe.position.copy(h).lerp(t, 0.5); shoe.position.y -= 0.015; shoe.lookAt(t.clone().setY(t.y - 0.015)); } });
  }
  // trunk: oval slices from the hips to the base of the neck
  const slices: [y: number, w: number, d: number, c: string][] = [[-0.1, 0.02, 0.02, C.shorts], [-0.09, 0.12, 0.08, C.shorts], [-0.03, 0.166, 0.112, C.shorts], [0.05, 0.158, 0.108, C.shorts], [0.06, 0.16, 0.11, C.shirt], [0.16, 0.142, 0.1, C.shirt], [0.28, 0.165, 0.115, C.shirt], [0.4, 0.194, 0.124, C.shirt], [0.47, 0.198, 0.108, C.shirt], [0.515, 0.185, 0.09, C.shirt], [0.545, 0.135, 0.078, C.shirt], [0.57, 0.066, 0.062, C.shirt], [0.575, 0.01, 0.01, C.shirt]], trunk = new T.Group(); scene.add(trunk);
  for (const c of [C.shorts, C.shirt]) { const rows = slices.filter((x) => x[3] === c), g = new T.BufferGeometry(), N = 32, pos: number[] = [], idx: number[] = []; rows.forEach(([y, w, d], i) => { for (let k = 0; k <= N; k++) { const a = (k / N) * Math.PI * 2; pos.push(Math.sin(a) * w, y, Math.cos(a) * d); if (i && k) { const p = i * (N + 1) + k; idx.push(p - N - 2, p - N - 1, p, p - N - 2, p, p - 1); } } }); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); trunk.add(mesh(g, mat(c))); }
  parts.push({ mesh: trunk, put: ({ j, lean }) => { trunk.position.set(...j.pelvis); trunk.rotation.set((lean * Math.PI) / 180, 0, 0); } }); limb('chest', 'head', [0.058, 0.052, 0.052], C.skin);
  const head = new T.Group(), skull = mesh(new T.SphereGeometry(1, 28, 20), mat(C.skin)), hair = mesh(new T.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(C.hair)), nose = mesh(new T.SphereGeometry(0.017, 10, 8), mat(C.skin)); skull.scale.set(0.082, 0.115, 0.098); hair.scale.set(0.088, 0.1, 0.105); hair.position.set(0, 0.03, -0.008); hair.rotation.x = -0.3; nose.position.set(0, -0.01, 0.1); nose.scale.set(0.8, 1.3, 1); head.add(skull, hair, nose);
  for (const g of [-1, 1]) { const ear = mesh(new T.SphereGeometry(0.02, 10, 8), mat(C.skin)), eye = mesh(new T.SphereGeometry(0.0095, 8, 8), mat(C.hair)); ear.scale.set(0.5, 1.2, 0.9); ear.position.set(0.082 * g, 0, 0); eye.position.set(0.031 * g, 0.014, 0.088); head.add(ear, eye); } scene.add(head);
  parts.push({ mesh: head, put: ({ j, lean }) => { head.position.set(...j.head); head.rotation.set((lean * 0.55 * Math.PI) / 180, 0, 0); } });
  const bell = new T.Group(), iron = mesh(new T.SphereGeometry(0.102, 28, 20), mat(C.bell, 0.45)), grip = mesh(new T.TorusGeometry(0.058, 0.0155, 12, 28, Math.PI * 1.25), mat(C.handle, 0.35, 0.6)), foot = mesh(new T.CylinderGeometry(0.06, 0.06, 0.02, 24), mat(C.handle, 0.35, 0.6)); iron.position.y = -0.135; foot.position.y = -0.232; grip.rotation.z = -Math.PI * 0.125; grip.position.y = -0.045; bell.add(iron, grip, foot); scene.add(bell); const DOWN = new T.Vector3(0, -1, 0);
  parts.push({ mesh: bell, put: ({ bell: b }) => { bell.position.set(...b.at); bell.quaternion.setFromUnitVectors(DOWN, v(b.dir)); } });
  let key: MoveKey = 'squat', az = 0.7, tilt = 0.12, aspect = 1;
  const aim = () => { const high = MOVES[key].drill === 'press', h = high ? 2.4 : 1.95, w = 1.4, y = high ? 1.12 : 0.9, half = Math.tan((cam.fov * Math.PI) / 360), d = Math.max(h / 2 / half, w / 2 / half / aspect) + 0.2; cam.aspect = aspect; cam.position.set(Math.sin(az) * Math.cos(tilt) * d, y + Math.sin(tilt) * d, Math.cos(az) * Math.cos(tilt) * d); cam.lookAt(0, y - 0.03, -0.08); cam.updateProjectionMatrix(); };
  return {
    show: (m) => { key = m; aim(); }, turn: (a, t = tilt) => { az = a; tilt = Math.min(1.1, Math.max(0, t)); aim(); }, size: (w, h) => { gl.setPixelRatio(Math.min(2, devicePixelRatio || 1)); gl.setSize(w, h, false); aspect = w / Math.max(1, h); aim(); },
    at: (t) => { const b = bodyAt(key, t); for (const p of parts) p.put(b); gl.render(scene, cam); },
    end: () => { for (const x of junk) x.dispose(); sun.shadow.map?.dispose(); gl.dispose(); gl.forceContextLoss(); },
  };
}
