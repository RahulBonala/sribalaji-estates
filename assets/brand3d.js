/* Sri Balaji Estates — 3D line logo.
   The name is drawn from short line segments. The segments peel away in
   order (S, R, I first) and redraw as a plot: boundary, roads, plot lines,
   trees, then a wireframe home. The home holds, then every line flies back
   into the name and the loop repeats. brandmark.js (2D SVG) stays as the
   fallback for no WebGL, reduced motion and paused motion. */
import * as THREE from './vendor/three.module.min.js';

const INK = new THREE.Color(0x0e1320), GOLD = new THREE.Color(0xa8823f), GOLD2 = new THREE.Color(0xcfa862);
const LOT = new THREE.Color(0xc3ad84), LEAF = new THREE.Color(0x6f8660);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------- Stroke font (cap height 1, origin bottom-left) ---------- */
function arc(cx, cy, rx, ry, a0, a1, n) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); }
  return pts;
}
const L = (x1, y1, x2, y2) => [[x1, y1], [x2, y2]];
const GLYPHS = {
  S: { w: 0.62, p: [arc(0.31, 0.75, 0.27, 0.25, 15, 270, 12), arc(0.31, 0.25, 0.29, 0.25, 90, -165, 12)] },
  R: { w: 0.64, p: [L(0, 0, 0, 1), [[0, 1], [0.32, 1]].concat(arc(0.32, 0.75, 0.26, 0.25, 90, -90, 8)).concat([[0, 0.5]]), L(0.3, 0.5, 0.64, 0)] },
  I: { w: 0.34, p: [L(0.17, 0, 0.17, 1), L(0, 1, 0.34, 1), L(0, 0, 0.34, 0)] },
  B: { w: 0.62, p: [L(0, 0, 0, 1), [[0, 1], [0.3, 1]].concat(arc(0.3, 0.76, 0.24, 0.24, 90, -90, 8)).concat([[0, 0.52]]), [[0.3, 0.52]].concat(arc(0.32, 0.26, 0.28, 0.26, 90, -90, 8)).concat([[0, 0]])] },
  A: { w: 0.74, p: [L(0, 0, 0.37, 1), L(0.37, 1, 0.74, 0), L(0.15, 0.36, 0.59, 0.36)] },
  L: { w: 0.54, p: [L(0, 1, 0, 0), L(0, 0, 0.54, 0)] },
  J: { w: 0.5, p: [L(0.14, 1, 0.5, 1), [[0.34, 1]].concat(arc(0.17, 0.26, 0.17, 0.26, 0, -180, 8))] },
  E: { w: 0.54, p: [L(0, 0, 0, 1), L(0, 1, 0.54, 1), L(0, 0.52, 0.46, 0.52), L(0, 0, 0.54, 0)] },
  T: { w: 0.62, p: [L(0, 1, 0.62, 1), L(0.31, 1, 0.31, 0)] }
};

// Polyline → segments no longer than `max`
function chop(pts, max, out, meta) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], d = a.distanceTo(b), n = Math.max(1, Math.ceil(d / max));
    for (let k = 0; k < n; k++) out.push(Object.assign({ a: a.clone().lerp(b, k / n), b: a.clone().lerp(b, (k + 1) / n) }, meta));
  }
}

function textSegments() {
  const segs = [];
  function word(str, cap, track, y, row) {
    let w = 0; for (const ch of str) w += ch === ' ' ? 0.45 : GLYPHS[ch].w + track; w -= track;
    let x = -w * cap / 2;
    for (const ch of str) {
      if (ch === ' ') { x += 0.45 * cap; continue; }
      const g = GLYPHS[ch];
      g.p.forEach(poly => chop(poly.map(p => new THREE.Vector3(x + p[0] * cap, y + p[1] * cap, 0)), cap * 0.16, segs, { row }));
      x += (g.w + track) * cap;
    }
  }
  word('SRI BALAJI', 1.7, 0.24, -0.15, 0);
  word('ESTATES', 0.5, 1.05, -1.45, 1);
  segs.forEach(s => { s.key = s.row * 100 + Math.min(s.a.x, s.b.x); });
  segs.sort((p, q) => p.key - q.key);
  return segs;
}

/* ---------- The plot (ground plane y = 0) ---------- */
function plotSegments() {
  const segs = [], V = (x, y, z) => new THREE.Vector3(x, y, z);
  const W = 6.4, D = 3.7, add = (pts, stage, color, max = 0.6) => chop(pts, max, segs, { stage, color });
  // 0 boundary + survey pegs
  add([V(-W, 0, -D), V(W, 0, -D), V(W, 0, D), V(-W, 0, D), V(-W, 0, -D)], 0, GOLD);
  [[-W, -D], [W, -D], [W, D], [-W, D]].forEach(([x, z]) => add([V(x, 0, z), V(x, 0.45, z)], 0, GOLD, 1));
  // 1 roads: main avenue (x) and a cross road (z), with centre dashes
  const rz = 0.5, rx0 = -2.3, rx1 = -1.5;
  [-rz, rz].forEach(z => { add([V(-W, 0, z), V(rx0, 0, z)], 1, INK); add([V(rx1, 0, z), V(W, 0, z)], 1, INK); });
  [rx0, rx1].forEach(x => { add([V(x, 0, -D), V(x, 0, -rz)], 1, INK); add([V(x, 0, rz), V(x, 0, D)], 1, INK); });
  for (let x = -W + 0.4; x < W - 0.3; x += 0.95) if (x + 0.45 < rx0 || x > rx1) add([V(x, 0, 0), V(x + 0.45, 0, 0)], 1, GOLD2, 1);
  // 2 plot lines: back-to-back rows in each block, then individual plots
  const blocks = [[-W, rx0, rz, D], [rx1, W, rz, D], [-W, rx0, -D, -rz], [rx1, W, -D, -rz]];
  blocks.forEach(([x0, x1, z0, z1]) => {
    const zm = (z0 + z1) / 2; add([V(x0, 0, zm), V(x1, 0, zm)], 2, LOT);
    const n = Math.round((x1 - x0) / 1.25);
    for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n; add([V(x, 0, z0), V(x, 0, z1)], 2, LOT); }
  });
  // 3 trees along the avenue: trunk + octahedron canopy
  [-5.3, -3.6, 0.2, 1.4, 5.6].forEach((x, i) => [-0.95, 0.95].forEach(z => {
    if ((i + (z > 0 ? 1 : 0)) % 2) return;
    const c = V(x, 0.62, z), r = 0.26, P = [V(r, 0, 0), V(-r, 0, 0), V(0, r * 1.3, 0), V(0, -r, 0), V(0, 0, r), V(0, 0, -r)].map(p => p.add(c));
    add([V(x, 0, z), V(x, c.y - r, z)], 3, LEAF, 1);
    [[0, 2], [0, 3], [1, 2], [1, 3], [4, 2], [4, 3], [5, 2], [5, 3], [0, 4], [4, 1], [1, 5], [5, 0]].forEach(([a, b]) => add([P[a], P[b]], 3, LEAF, 1));
  }));
  // 4 the home: gable-front wireframe facing the avenue
  const hx = 3.4, hz = -2.15, w = 0.95, d = 1.15, h = 1.15, rh = 0.95, ov = 0.12;
  const b = [V(hx - w, 0, hz - d), V(hx + w, 0, hz - d), V(hx + w, 0, hz + d), V(hx - w, 0, hz + d)];
  const t = b.map(p => p.clone().setY(h));
  for (let i = 0; i < 4; i++) { add([b[i], b[(i + 1) % 4]], 4, INK, 0.35); add([b[i], t[i]], 4, INK, 0.35); add([t[i], t[(i + 1) % 4]], 4, INK, 0.35); }
  // gable roof facing the street: ridge runs front-to-back
  const ez = [hz - d - ov, hz + d + ov], ey = h - 0.04;
  const r0 = V(hx, h + rh, ez[0]), r1 = V(hx, h + rh, ez[1]);
  add([r0, r1], 4, GOLD, 0.35);
  ez.forEach((z, i) => {
    const top = i ? r1 : r0;
    add([V(hx - w - ov, ey, z), top], 4, GOLD, 0.35);
    add([V(hx + w + ov, ey, z), top], 4, GOLD, 0.35);
  });
  [-1, 1].forEach(sx => add([V(hx + sx * (w + ov), ey, ez[0]), V(hx + sx * (w + ov), ey, ez[1])], 4, GOLD, 0.35));
  const fz = hz + d; // front face: door + two windows
  add([V(hx - 0.18, 0, fz), V(hx - 0.18, 0.62, fz), V(hx + 0.18, 0.62, fz), V(hx + 0.18, 0, fz)], 4, INK, 0.3);
  [-0.58, 0.58].forEach(dx => add([V(hx + dx - 0.17, 0.42, fz), V(hx + dx + 0.17, 0.42, fz), V(hx + dx + 0.17, 0.74, fz), V(hx + dx - 0.17, 0.74, fz), V(hx + dx - 0.17, 0.42, fz)], 4, INK, 0.3));
  // order: by stage, then left→right (home: bottom→top)
  segs.forEach(s => { const m = s.a.clone().add(s.b).multiplyScalar(0.5); s.key = s.stage === 4 ? m.y * 10 + m.x * 0.01 : m.x + m.z * 0.05; });
  segs.sort((p, q) => p.stage - q.stage || p.key - q.key);
  return segs;
}

/* ---------- Timeline (seconds) ---------- */
const STAGE_T = [1.7, 2.7, 3.7, 4.8, 5.6];       // start of each plot stage
const STAGE_SPREAD = [0.9, 0.9, 1.0, 0.7, 1.5];
const MOVE = 1.05, BACK = 10.4, BACK_SPREAD = 0.9, CYCLE = 13.2, INTRO = 1.2;

export function mount(host) {
  const canvas = document.createElement('canvas');
  canvas.className = 'b3d';
  canvas.setAttribute('aria-hidden', 'true');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { return null; }
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 2, 0.5, 200);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8ccb4, 2.2));
  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(-4, 8, 6); scene.add(key);

  const text = textSegments(), plot = plotSegments();
  const N = Math.max(text.length, plot.length);
  // pair every segment: proportional mapping keeps order (S, R, I → boundary … ESTATES → home)
  const S = [];
  for (let i = 0; i < N; i++) {
    const t = text[Math.min(text.length - 1, Math.floor(i * text.length / N))];
    const p = plot[Math.min(plot.length - 1, Math.floor(i * plot.length / N))];
    const stageList = plot.filter(q => q.stage === p.stage);
    S.push({ ta: t.a, tb: t.b, pa: p.a, pb: p.b, color: p.color, stage: p.stage,
      rank: stageList.indexOf(p) / Math.max(1, stageList.length - 1), g: i / (N - 1), tx: (t.a.x + 6.5) / 13 });
  }

  const geo = new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1, false);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.15 });
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3(), dir = new THREE.Vector3(), mid = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  for (let i = 0; i < N; i++) mesh.setColorAt(i, INK);

  // Camera fits both the front (name) view and the three-quarter (plot) view
  const front = new THREE.Vector3(), plotPos = new THREE.Vector3(), look = new THREE.Vector3();
  function fitDist(wid, hei) { const th = Math.tan(camera.fov * Math.PI / 360) * 2; return Math.max(wid / (th * camera.aspect), hei / th); }
  function size() {
    const r = host.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(canvas.getBoundingClientRect().height || r.height));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const still = () => reduce || document.documentElement.classList.contains('motion-off');
  let t0 = 0, visible = false, raf = 0, first = true, frozen = false;

  function pose(t) {
    // 0 = name, 1 = plot; camera blend follows the overall build
    const b = ease(clamp((t - 1.3) / 1.8)) - ease(clamp((t - BACK - 0.1) / 1.7));
    const dF = fitDist(16.2, 5.2), dP = fitDist(16, 8.6);
    front.set(0, -0.35, dF);
    const az = (24 + Math.sin(t / CYCLE * Math.PI * 2) * 6) * Math.PI / 180, el = 29 * Math.PI / 180;
    plotPos.set(Math.sin(az) * Math.cos(el) * dP, Math.sin(el) * dP, Math.cos(az) * Math.cos(el) * dP);
    camera.position.copy(front).lerp(plotPos, b);
    look.set(lerp(0, 0.3, b), lerp(-0.35, 0.3, b), lerp(0, 0.5, b));
    camera.lookAt(look);
    for (let i = 0; i < N; i++) {
      const s = S[i];
      const st = STAGE_T[s.stage] + s.rank * STAGE_SPREAD[s.stage];
      const out = ease(clamp((t - st) / MOVE));
      const back = ease(clamp((t - (BACK + (1 - s.g) * BACK_SPREAD)) / MOVE));
      const k = out - back;
      A.copy(s.ta).lerp(s.pa, k); B.copy(s.tb).lerp(s.pb, k);
      // lift a little mid-flight so pieces travel in 3D, not flat
      const lift = Math.sin(k * Math.PI) * (0.9 + s.g * 0.8);
      A.y += lift; B.y += lift;
      let grow = 1;
      if (first) grow = ease(clamp((t - s.tx * 0.7) / 0.5)); // first visit: the name writes itself in
      dir.subVectors(B, A); const len = dir.length() * grow;
      mid.copy(A).addScaledVector(dir, 0.5 * grow);
      if (len > 1e-5) q.setFromUnitVectors(up, dir.normalize()); else q.identity();
      const th = lerp(0.11, 0.06, k);
      sc.set(th, Math.max(1e-4, len), th);
      m4.compose(mid, q, sc); mesh.setMatrixAt(i, m4);
      col.copy(INK).lerp(s.color, k); mesh.setColorAt(i, col);
    }
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    renderer.render(scene, camera);
  }

  function frame(now) {
    raf = 0;
    if (frozen) return;
    if (!t0) t0 = now;
    let t = (now - t0) / 1000;
    if (first && t > INTRO + 0.4) { /* intro done */ }
    if (t > CYCLE) { t0 = now; t = 0; first = false; }
    pose(t);
    if (visible && !still()) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf && visible && !still()) raf = requestAnimationFrame(frame); };
  let pausedAt = 0;
  function sync() {
    const off = still();
    host.classList.toggle('b3d-on', !off);
    if (!off) size();
    if (off) { if (raf) cancelAnimationFrame(raf); raf = 0; pausedAt = performance.now(); }
    else { if (pausedAt && t0) t0 += performance.now() - pausedAt; pausedAt = 0; kick(); }
  }
  new IntersectionObserver(es => {
    visible = es[0].isIntersecting;
    if (!visible) { pausedAt = performance.now(); } else { if (pausedAt && t0) t0 += performance.now() - pausedAt; pausedAt = 0; kick(); }
  }, { threshold: 0.15 }).observe(host);
  window.addEventListener('resize', () => { size(); if (!raf) pose(0); });
  window.addEventListener('sbe:motion', sync);
  sync(); size(); pose(0);
  if (window.ResizeObserver) new ResizeObserver(() => { size(); if (!raf) pose(0); }).observe(canvas);
  return { pose: t => { frozen = true; first = false; pose(t); }, N };
}
