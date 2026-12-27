/* Draws the 3D athlete. Loaded only when a screen shows it, because the 3D library is large. */
import * as T from 'three';
import { bodyAt, MOVES, ropeAt, type Body, type MoveKey, type V3 } from './moves';
/** One colour per material in athlete.bin: skin, shirt, shorts, shoe, sock, hair, eye. Black and white like the pictures; only the weight is yellow. */
const TONE = ['#b4b1ac', '#4a4d4b', '#2c2f2d', '#5d605e', '#1b1d1c', '#171817', '#d8d6d0'], C = { sole: '#f5f2ea', beard: '#2a2a29', bell: '#d9ff43', handle: '#8f9693' };
const v = (a: V3) => new T.Vector3(...a);
export interface Stage { show: (m: MoveKey) => void; /** Draws one moment, `t` from 0 to 1. */ at: (t: number) => void; turn: (azimuth: number, tilt?: number) => void; size: (w: number, h: number) => void; end: () => void }
export async function stage(canvas: HTMLCanvasElement, dark: boolean): Promise<Stage> {
  const body = await figure();
  const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' }), scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 0.1, 30), junk: { dispose: () => void }[] = [], mats = new Map<string, T.MeshStandardMaterial>();
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.15;
  const mat = (c: string, rough = 0.75, metal = 0) => { let m = mats.get(c); if (!m) { m = new T.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal }); mats.set(c, m); junk.push(m); } return m; };
  const mesh = (g: T.BufferGeometry, m: T.Material) => { junk.push(g); const x = new T.Mesh(g, m); x.castShadow = x.receiveShadow = true; return x; };
  scene.add(new T.HemisphereLight('#ffffff', '#5a5f66', 1.5)); const sun = new T.DirectionalLight('#ffffff', 3); sun.position.set(2.2, 4.2, 2.6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 4; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 2.4, bottom: -1.2, near: 0.5, far: 9 }); const rim = new T.DirectionalLight('#ffffff', 1.6); rim.position.set(-2.5, 2.2, -2.8); scene.add(sun, rim);
  const floor = mesh(new T.CircleGeometry(1.25, 64), new T.MeshStandardMaterial({ color: dark ? '#2b2e2b' : '#ddd8ca', roughness: 1 })); junk.push(floor.material as T.Material); floor.rotation.x = -Math.PI / 2; floor.castShadow = false; scene.add(floor);
  const ring = mesh(new T.RingGeometry(1.22, 1.25, 64), new T.MeshBasicMaterial({ color: '#d9ff43' })); junk.push(ring.material as T.Material); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.002; ring.castShadow = false; scene.add(ring);
  const man = body.build(); junk.push(man.mesh.geometry, man.mesh.material as T.Material, man.mesh.skeleton); scene.add(man.mesh);
  const bell = new T.Group(), iron = mesh(new T.SphereGeometry(0.102, 28, 20), mat(C.bell, 0.45)), grip = mesh(new T.TorusGeometry(0.058, 0.0155, 12, 28, Math.PI * 1.25), mat(C.handle, 0.35, 0.6)), foot = mesh(new T.CylinderGeometry(0.06, 0.06, 0.02, 24), mat(C.handle, 0.35, 0.6)); iron.position.y = -0.135; foot.position.y = -0.232; grip.rotation.z = -Math.PI * 0.125; grip.position.y = -0.045; bell.add(iron, grip, foot); scene.add(bell); const DOWN = new T.Vector3(0, -1, 0);
  // a beaded rope: every bead lies along the curve between the two hands
  const beads = 64, bead = new T.InstancedMesh(new T.CapsuleGeometry(0.0085, 0.022, 3, 8), mat(C.bell, 0.45), beads), handle = (['L', 'R'] as const).map(() => mesh(new T.CylinderGeometry(0.013, 0.013, 0.15, 12), mat(C.handle, 0.35, 0.6))); bead.castShadow = true; bead.frustumCulled = false; junk.push(bead.geometry, bead); scene.add(bead, ...handle); const UPWARD = new T.Vector3(0, 1, 0), one = new T.Vector3(1, 1, 1), M = new T.Matrix4(), Q = new T.Quaternion();
  let key: MoveKey = 'squat', az = 0.7, tilt = 0.12, aspect = 1;
  const aim = () => { const high = MOVES[key].drill === 'press' || !!MOVES[key].rope, h = high ? 2.4 : 1.95, w = MOVES[key].bell === 'arm' ? 1.75 : 1.4, y = high ? 1.12 : 0.9, half = Math.tan((cam.fov * Math.PI) / 360), d = Math.max(h / 2 / half, w / 2 / half / aspect) + 0.2; cam.aspect = aspect; cam.position.set(Math.sin(az) * Math.cos(tilt) * d, y + Math.sin(tilt) * d, Math.cos(az) * Math.cos(tilt) * d); cam.lookAt(0, y - 0.03, MOVES[key].bell === 'arm' ? 0.14 : -0.08); cam.updateProjectionMatrix(); };
  return {
    show: (m) => { key = m; aim(); }, turn: (a, t = tilt) => { az = a; tilt = Math.min(1.1, Math.max(0, t)); aim(); }, size: (w, h) => { gl.setPixelRatio(Math.min(2, devicePixelRatio || 1)); gl.setSize(w, h, false); aspect = w / Math.max(1, h); aim(); },
    at: (t) => { const b = bodyAt(key, t); man.put(key, b); bell.position.set(...b.bell.at); bell.quaternion.setFromUnitVectors(DOWN, v(b.bell.dir)); 
      const line = ropeAt(key, t, b, beads); bell.visible = !line; bead.visible = !!line; handle.forEach((h) => { h.visible = !!line; });
      if (line) { for (let i = 0; i < beads; i++) { const p = v(line[i]!), q = v(line[i + 1]!), d = q.clone().sub(p); one.setY(d.length() / 0.039); bead.setMatrixAt(i, M.compose(p.add(q).multiplyScalar(0.5), Q.setFromUnitVectors(UPWARD, d.normalize()), one)); } bead.instanceMatrix.needsUpdate = true; (['L', 'R'] as const).forEach((s, i) => { const w = v(b.j[`wr${s}`]), d = w.clone().sub(v(b.j[`el${s}`])).normalize(); handle[i]!.position.copy(w).addScaledVector(d, 0.075); handle[i]!.quaternion.setFromUnitVectors(UPWARD, d); }); }
      gl.render(scene, cam); },
    end: () => { for (const x of junk) x.dispose(); sun.shadow.map?.dispose(); gl.dispose(); gl.forceContextLoss(); },
  };
}

const FEET = ['L', 'R'] as const, HIPS = 0.451;
/** A frame with x along `d` and y as close to `n` as it can be. */
const frame = (d: T.Vector3, n: T.Vector3) => { const x = d.clone().normalize(), y = n.clone().addScaledVector(x, -n.dot(x)).normalize(); return new T.Matrix4().makeBasis(x, y, x.clone().cross(y)); };
let loading: Promise<ReturnType<typeof parse>> | null = null;
/** The body is fetched once and shared by every screen that shows it. A failed load is not remembered, so the next try can succeed. */
function figure() { return (loading ??= fetch(`${process.env.NEXT_PUBLIC_BASE ?? ''}/athlete.bin`).then((r) => { if (!r.ok) throw Error('athlete'); return r.arrayBuffer(); }).then(parse).catch((e) => { loading = null; throw e; })); }
/** Reads scripts/art/export_athlete.py's file: a dressed CC0 body with a small skeleton. */
function parse(buf: ArrayBuffer) {
  const [n, tri, nb] = new Uint32Array(buf, 0, 3) as unknown as [number, number, number]; let o = 12; const ends = new Float32Array(buf, o, nb * 6); o += nb * 24; const palms = new Float32Array(buf, o, 6); o += 24;
  const raw = new Int16Array(buf, o, n * 3); o += n * 6; const which = new Uint8Array(buf, o, n * 4); o += n * 4; const much = new Uint8Array(buf, o, n * 4); o += n * 4; const mat = new Uint8Array(buf, o, n); o += n; const paint = new Uint8Array(buf, o, n); o += n; o += -o & 3; const index = new Uint16Array(buf, o, tri);
  const pos = Float32Array.from(raw, (x) => x / 8192), tone = TONE.map((c) => new T.Color(c)), sole = new T.Color(C.sole), beard = new T.Color(C.beard), col = new Float32Array(n * 3), c = new T.Color();
  for (let i = 0; i < n; i++) { c.copy(mat[i] === 3 && pos[i * 3 + 1]! < -0.8 ? sole : tone[mat[i]!]!); if (paint[i]) c.lerp(beard, paint[i]! / 255); c.toArray(col, i * 3); }
  const head = (i: number) => new T.Vector3().fromArray(ends, i * 6), tail = (i: number) => new T.Vector3().fromArray(ends, i * 6 + 3), bone = (s: 'L' | 'R', k: number) => 3 + (s === 'R' ? 7 : 0) + k, FRONT = new T.Vector3(0, 0, 1), DOWN = new T.Vector3(0, -1, 0);
  // how each bone lies in the resting body: its direction, and a second one that fixes the twist
  const rest = Array.from({ length: nb }, (_, i) => { const d = tail(i).sub(head(i)); return { at: head(i), len: d.length(), back: new T.Matrix4() }; }), lay = (i: number, d: T.Vector3, t: T.Vector3) => { rest[i]!.back.copy(frame(d, t)).transpose(); };
  for (let i = 0; i < 3; i++) lay(i, new T.Vector3(0, 1, 0), FRONT);
  for (const s of FEET) { const at = (k: number) => bone(s, k), dir = (k: number) => tail(at(k)).sub(head(at(k))); lay(at(0), dir(0), FRONT); const u = dir(1), f = dir(2), bent = u.clone().normalize().sub(f.clone().normalize()); lay(at(1), u, bent); lay(at(2), f, bent); lay(at(3), dir(3), new T.Vector3().fromArray(palms, s === 'L' ? 0 : 3)); lay(at(4), dir(4), FRONT); lay(at(5), dir(5), FRONT); lay(at(6), new T.Vector3(s === 'L' ? 0.03 : -0.03, 0, 1), DOWN); }
  const build = () => {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('skinIndex', new T.BufferAttribute(which, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(much, 4, true)); g.setIndex(new T.BufferAttribute(index, 1)); g.computeVertexNormals();
    const bones = rest.map(() => { const b = new T.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; }), mesh = new T.SkinnedMesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: T.DoubleSide })); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.bind(new T.Skeleton(bones, rest.map((r) => new T.Matrix4().makeTranslation(r.at.clone().negate()))), new T.Matrix4());
    const lie = (i: number, at: T.Vector3, d: T.Vector3, twist: T.Vector3, long = 1) => { bones[i]!.matrixWorld.makeTranslation(at).multiply(frame(d, twist)).multiply(new T.Matrix4().makeScale(long, 1, 1)).multiply(rest[i]!.back); };
    const put = (key: MoveKey, { j, lean }: Body) => {
      const m = MOVES[key], a = (lean * Math.PI) / 180, up = new T.Vector3(0, Math.cos(a), Math.sin(a)), front = new T.Vector3(0, -Math.sin(a), Math.cos(a)), look = a * 0.55, hips = v(j.pelvis), tall = v(j.chest).sub(hips).length() / HIPS, on = (i: number) => hips.clone().addScaledVector(up, (rest[i]!.at.y - rest[0]!.at.y) * tall).addScaledVector(front, rest[i]!.at.z - rest[0]!.at.z).add(new T.Vector3(rest[i]!.at.x, 0, 0));
      lie(0, hips, up, front, tall); lie(1, hips, up, front, tall); lie(2, on(2), new T.Vector3(0, Math.cos(look), Math.sin(look)), new T.Vector3(0, -Math.sin(look), Math.cos(look)));
      for (const s of FEET) {
        const side = s === 'L' ? 1 : -1, i = (k: number) => bone(s, k), sh = v(j[`sh${s}`]), el = v(j[`el${s}`]), wr = v(j[`wr${s}`]), hip = v(j[`hip${s}`]), kn = v(j[`kn${s}`]), an = v(j[`an${s}`]), u = el.clone().sub(sh), f = wr.clone().sub(el), t = u.clone().normalize().sub(f.clone().normalize()), n = t.length();
        t.lerp(new T.Vector3(side * 0.35, 0, 0).addScaledVector(front, -1).normalize().multiplyScalar(0.15), Math.max(0, 1 - n / 0.15)); // a straight arm has no plane of its own
        const c0 = on(i(0)); lie(i(0), c0, sh.clone().sub(c0), front, sh.distanceTo(c0) / rest[i(0)]!.len); lie(i(1), sh, u, t, u.length() / rest[i(1)]!.len); lie(i(2), el, f, t, f.length() / rest[i(2)]!.len);
        const held = !m.rope && (m.hold === 'both' || s === 'R'), palm = !held || m.bell === 'horns' ? new T.Vector3(-side, 0, 0) : f.clone().cross(new T.Vector3(1, 0, 0)).negate(); lie(i(3), wr, f, palm);
        const th = kn.clone().sub(hip), cf = an.clone().sub(kn), out = v(j[`toe${s}`]).sub(v(j[`heel${s}`])); const flat = out.clone().setY(0).normalize(); lie(i(4), hip, th, flat.clone().addScaledVector(DOWN, th.z > 0 ? -th.z * 2 : 0), th.length() / rest[i(4)]!.len); lie(i(5), kn, cf, flat, cf.length() / rest[i(5)]!.len); lie(i(6), an, out, DOWN);
      }
    };
    return { mesh, put };
  };
  return { build };
}
