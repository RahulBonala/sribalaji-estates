/* Sri Balaji Estates: 3D line logo.
   1. The real wordmark (Fraunces + Inter outlines) sits solid and crisp.
   2. The fill lifts away and the outlines cut cleanly into short pieces.
   3. The pieces fly, in order, into a surveyed plot: boundary, roads with
      kerb returns, inset plots, trees, then a compound and a detailed home.
   4. The home holds, then every piece returns and the name is whole again.
   brandmark.js (2D SVG) is the fallback for no WebGL / reduced or paused motion. */
import * as THREE from './vendor/three.module.min.js';
import { LineSegments2 } from './vendor/lines/LineSegments2.js';
import { LineSegmentsGeometry } from './vendor/lines/LineSegmentsGeometry.js';
import { LineMaterial } from './vendor/lines/LineMaterial.js';
import GLYPHS from './brand-glyphs.js';

const INK = new THREE.Color(0x0e1320), GOLD = new THREE.Color(0xa8823f), GOLD2 = new THREE.Color(0xcfa862);
const LOT = new THREE.Color(0xc9b48c), LEAF = new THREE.Color(0x5f7a52), KERB = new THREE.Color(0x2a3140), WALL = new THREE.Color(0x6b7280);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function chop(pts, max, out, meta) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], d = a.distanceTo(b);
    if (d < 1e-6) continue;
    const n = Math.max(1, Math.ceil(d / max));
    for (let k = 0; k < n; k++) out.push(Object.assign({ a: a.clone().lerp(b, k / n), b: a.clone().lerp(b, (k + 1) / n) }, meta));
  }
}

/* ---------- Wordmark: outlines + filled shapes ---------- */
function wordmark() {
  const segs = [], shapes = [];
  function inside(p, poly) {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c;
    }
    return c;
  }
  function row(str, set, cap, track, base, rowIx) {
    const G = GLYPHS[set];
    let w = 0; for (const ch of str) w += ch === ' ' ? 0.3 : G[ch].adv + track; w -= track;
    let x = -w * cap / 2;
    for (const ch of str) {
      if (ch === ' ') { x += 0.3 * cap; continue; }
      const g = G[ch];
      const contours = g.c.map(c => c.map(p => new THREE.Vector2(x + p[0] * cap, base + p[1] * cap)));
      contours.forEach(c => chop(c.map(p => V(p.x, p.y, 0)), cap * 0.13, segs, { row: rowIx }));
      // filled glyph: a contour inside an odd number of others is a hole of its closest container
      const depth = contours.map((c, i) => contours.filter((o, j) => j !== i && inside(c[0], o)));
      contours.forEach((c, i) => {
        if (depth[i].length % 2) return;
        const sh = new THREE.Shape(c);
        contours.forEach((h, j) => {
          if (depth[j].length === depth[i].length + 1 && depth[j].includes(c)) sh.holes.push(new THREE.Path(h));
        });
        shapes.push(sh);
      });
      x += (g.adv + track) * cap;
    }
  }
  row('SRI BALAJI', 'serif', 1.75, 0.07, -0.25, 0);
  row('ESTATES', 'sans', 0.42, 0.95, -1.35, 1);
  segs.forEach(s => { s.key = s.row * 100 + (s.a.x + s.b.x) / 2; });
  segs.sort((p, q) => p.key - q.key);
  return { segs, shapes };
}

/* ---------- The plot (ground plane y = 0) ---------- */
const W = 6.4, D = 3.7, RZ = 0.42, RX0 = -2.3, RX1 = -1.5, R = 0.3;
const HOUSE = { x: 3.75, z: -2.05, w: 0.8, d: 0.82, h: 1.02, rh: 0.78, ov: 0.1 };
const YARD = { x0: 2.55, x1: 4.95, z0: -3.55, z1: -0.6 };

function plotSegments() {
  const segs = [], add = (pts, stage, color, max = 0.5) => chop(pts, max, segs, { stage, color });
  // 0 · boundary and survey corner marks
  add([V(-W, 0, -D), V(W, 0, -D), V(W, 0, D), V(-W, 0, D), V(-W, 0, -D)], 0, GOLD);
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sz]) => {
    const cx = sx * (W + 0.16), cz = sz * (D + 0.16);
    add([V(cx - sx * 0.42, 0, cz), V(cx, 0, cz), V(cx, 0, cz - sz * 0.42)], 0, GOLD, 1);
  });
  // 1 · roads: kerbs with rounded returns at the junction, even centre dashes
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz]) => {
    const px = sx < 0 ? RX0 : RX1, pz = sz * RZ, cx = px + sx * R, cz = pz + sz * R;
    const arc = [];
    for (let i = 0; i <= 8; i++) { const t = i / 8 * Math.PI / 2; arc.push(V(cx - sx * R * Math.sin(t), 0, cz - sz * R * Math.cos(t))); }
    add([V(sx < 0 ? -W : W, 0, pz)].concat(arc).concat([V(px, 0, sz * D)]), 1, KERB);
  });
  const dash = (x0, z0, x1, z1) => add([V(x0, 0, z0), V(x1, 0, z1)], 1, GOLD2, 1);
  for (let x = -W + 0.3; x < W - 0.3; x += 0.62) if (x + 0.3 < RX0 - 0.15 || x > RX1 + 0.15) dash(x, 0, Math.min(x + 0.3, W - 0.3), 0);
  const mx = (RX0 + RX1) / 2;
  for (let z = RZ + 0.35; z < D - 0.25; z += 0.62) { dash(mx, z, mx, Math.min(z + 0.3, D - 0.2)); dash(mx, -z, mx, -Math.min(z + 0.3, D - 0.2)); }
  // 2 · plots: each one an inset rectangle, two rows back to back per block
  const blocks = [[-W, RX0, RZ, D], [RX1, W, RZ, D], [-W, RX0, -D, -RZ], [RX1, W, -D, -RZ]];
  blocks.forEach(([x0, x1, z0, z1]) => {
    x0 += 0.14; x1 -= 0.14; z0 += 0.16; z1 -= 0.16;
    const n = Math.round((x1 - x0) / 1.2), pw = (x1 - x0) / n, zm = (z0 + z1) / 2, g = 0.05;
    for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) {
      const a = x0 + pw * i + g, b = x0 + pw * (i + 1) - g, c = r ? zm + g : z0 + g, d = r ? z1 - g : zm - g;
      if (a > YARD.x0 - 0.3 && b < YARD.x1 + 0.3 && d < 0) continue; // the home's double plot
      add([V(a, 0, c), V(b, 0, c), V(b, 0, d), V(a, 0, d), V(a, 0, c)], 2, LOT, 0.6);
    }
  });
  // 3 · trees: trunk + three rings (a clean sphere), lining the avenue
  [[-5.55, 1], [-4.2, -1], [-2.95, 1], [-0.75, -1], [0.7, 1], [2.05, -1], [5.6, -1], [4.25, 1]].forEach(([x, s]) => {
    const z = s * 0.66, r = 0.24, cy = 0.62, ring = fn => { const p = []; for (let i = 0; i <= 18; i++) p.push(fn(i / 18 * Math.PI * 2)); return p; };
    add([V(x, 0, z), V(x, cy - r, z)], 3, LEAF, 1);
    add(ring(a => V(x + Math.cos(a) * r, cy, z + Math.sin(a) * r)), 3, LEAF, 1);
    add(ring(a => V(x + Math.cos(a) * r, cy + Math.sin(a) * r, z)), 3, LEAF, 1);
  });
  // 4 · the home: double plot, compound wall with gate, path, porch, house
  const Y = YARD, wh = 0.16, H = HOUSE, gx0 = H.x - 0.26, gx1 = H.x + 0.26, fz = H.z + H.d;
  add([V(Y.x0, 0, Y.z1), V(Y.x0, 0, Y.z0), V(Y.x1, 0, Y.z0), V(Y.x1, 0, Y.z1)], 4, GOLD, 0.6);
  add([V(Y.x0, 0, Y.z1), V(gx0, 0, Y.z1)], 4, GOLD, 0.6); add([V(gx1, 0, Y.z1), V(Y.x1, 0, Y.z1)], 4, GOLD, 0.6);
  add([V(gx0, wh, Y.z1), V(Y.x0, wh, Y.z1), V(Y.x0, wh, Y.z0), V(Y.x1, wh, Y.z0), V(Y.x1, wh, Y.z1), V(gx1, wh, Y.z1)], 4, WALL, 0.6);
  [[Y.x0, Y.z1], [Y.x0, Y.z0], [Y.x1, Y.z0], [Y.x1, Y.z1]].forEach(([x, z]) => add([V(x, 0, z), V(x, wh, z)], 4, WALL, 1));
  [gx0, gx1].forEach(x => add([V(x, 0, Y.z1), V(x, wh + 0.12, Y.z1)], 4, GOLD, 1)); // gate pillars
  [-0.16, 0.16].forEach(dx => add([V(H.x + dx, 0, Y.z1), V(H.x + dx, 0, fz + 0.26)], 4, WALL, 0.5)); // path
  const box = (x0, x1, y0, y1, z0, z1, color, max) => {
    const b = [V(x0, y0, z0), V(x1, y0, z0), V(x1, y0, z1), V(x0, y0, z1)], t = b.map(p => p.clone().setY(y1));
    for (let i = 0; i < 4; i++) { add([b[i], b[(i + 1) % 4]], 4, color, max); add([b[i], t[i]], 4, color, max); add([t[i], t[(i + 1) % 4]], 4, color, max); }
  };
  box(H.x - 0.3, H.x + 0.3, 0, 0.06, fz, fz + 0.26, WALL, 0.4);                       // porch step
  box(H.x - H.w, H.x + H.w, 0, H.h, H.z - H.d, H.z + H.d, INK, 0.3);                   // walls
  const ey = H.h, ez0 = H.z - H.d - H.ov, ez1 = H.z + H.d + H.ov, xl = H.x - H.w - H.ov, xr = H.x + H.w + H.ov, ry = H.h + H.rh;
  [ez0, ez1].forEach(z => add([V(xl, ey, z), V(H.x, ry, z), V(xr, ey, z)], 4, GOLD, 0.3)); // gables
  add([V(H.x, ry, ez0), V(H.x, ry, ez1)], 4, GOLD, 0.3);                               // ridge
  add([V(xl, ey, ez0), V(xl, ey, ez1)], 4, GOLD, 0.3); add([V(xr, ey, ez0), V(xr, ey, ez1)], 4, GOLD, 0.3); // eaves
  const fd = fz + 0.005;                                                                 // door with frame and handle
  add([V(H.x - 0.17, 0, fd), V(H.x - 0.17, 0.62, fd), V(H.x + 0.17, 0.62, fd), V(H.x + 0.17, 0, fd)], 4, INK, 0.25);
  add([V(H.x - 0.12, 0, fd), V(H.x - 0.12, 0.56, fd), V(H.x + 0.12, 0.56, fd), V(H.x + 0.12, 0, fd)], 4, GOLD, 0.25);
  add([V(H.x + 0.07, 0.28, fd), V(H.x + 0.07, 0.34, fd)], 4, GOLD, 1);
  [-0.52, 0.52].forEach(dx => {                                                          // windows with mullions
    const x0 = H.x + dx - 0.17, x1 = H.x + dx + 0.17, y0 = 0.38, y1 = 0.74;
    add([V(x0, y0, fd), V(x1, y0, fd), V(x1, y1, fd), V(x0, y1, fd), V(x0, y0, fd)], 4, INK, 0.25);
    add([V(H.x + dx, y0, fd), V(H.x + dx, y1, fd)], 4, GOLD, 1); add([V(x0, (y0 + y1) / 2, fd), V(x1, (y0 + y1) / 2, fd)], 4, GOLD, 1);
  });
  add([V(H.x - 0.1, ey + 0.3, ez1), V(H.x + 0.1, ey + 0.3, ez1), V(H.x + 0.1, ey + 0.44, ez1), V(H.x - 0.1, ey + 0.44, ez1), V(H.x - 0.1, ey + 0.3, ez1)], 4, INK, 0.25); // gable vent
  segs.forEach(s => {
    const m = s.a.clone().add(s.b).multiplyScalar(0.5);
    s.key = s.stage === 4 ? m.y * 10 + (m.z + 4) * 0.01 : s.stage === 0 ? Math.atan2(m.z, m.x) : m.x + m.z * 0.05;
  });
  segs.sort((p, q) => p.stage - q.stage || p.key - q.key);
  return segs;
}

/* ---------- Timeline (seconds) ---------- */
const FILL_OUT = 1.25, CUT = 1.55, STAGE_T = [2.15, 3.15, 4.15, 5.25, 6.0], STAGE_SPREAD = [0.85, 0.9, 1.0, 0.7, 1.6];
const MOVE = 1.05, BACK = 10.9, BACK_SPREAD = 0.9, CYCLE = 14.2;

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
  const { segs: text, shapes } = wordmark(), plot = plotSegments();
  const N = Math.max(text.length, plot.length);
  // data-tone="dark" = drawn on a dark background: cream letters and brighter colours (the glow is a CSS blur)
  const darkBg = host.getAttribute('data-tone') === 'dark';
  const pad = parseFloat(host.getAttribute('data-b3d-pad')) || 1;
  const TEXT = darkBg ? new THREE.Color(0xf5f1e8) : INK;
  const NIGHT = [[INK, 0xf5f1e8], [GOLD, 0xdcb874], [GOLD2, 0xeccd8f], [LOT, 0xb3a37f], [LEAF, 0x9cc488], [KERB, 0xd4d9e2], [WALL, 0xa3acbb]]
    .map(([a, b]) => [a, new THREE.Color(b)]);
  const tint = c => { if (!darkBg) return c; const m = NIGHT.find(([a]) => a.equals(c)); return m ? m[1] : c; };

  // Pair segments proportionally, so S, R, I become the boundary and ESTATES becomes the home
  const counts = {}, seen = {}, S = [];
  plot.forEach(p => { counts[p.stage] = (counts[p.stage] || 0) + 1; });
  plot.forEach(p => { p.rank = (seen[p.stage] = (seen[p.stage] || 0) + 1) / counts[p.stage]; });
  for (let i = 0; i < N; i++) {
    const t = text[Math.min(text.length - 1, Math.floor(i * text.length / N))];
    const p = plot[Math.min(plot.length - 1, Math.floor(i * plot.length / N))];
    S.push({ ta: t.a, tb: t.b, pa: p.a, pb: p.b, color: tint(p.color), stage: p.stage, rank: p.rank, g: i / (N - 1) });
  }

  // Crisp screen-space lines
  const geo = new LineSegmentsGeometry();
  const pos = new Float32Array(N * 6), col = new Float32Array(N * 6);
  geo.setPositions(pos); geo.setColors(col);
  const lineMat = new LineMaterial({ linewidth: 1.6, vertexColors: true, worldUnits: false, transparent: true });
  const lines = new LineSegments2(geo, lineMat);
  lines.frustumCulled = false; lines.renderOrder = 2;
  scene.add(lines);
  const posBuf = geo.attributes.instanceStart.data, colBuf = geo.attributes.instanceColorStart.data;

  // Solid wordmark
  const fillMat = new THREE.MeshBasicMaterial({ color: TEXT, transparent: true, opacity: 1, depthWrite: false });
  const fill = new THREE.Mesh(new THREE.ShapeGeometry(shapes, 6), fillMat);
  fill.position.z = -0.002; scene.add(fill);

  // Soft solids for the finished scene: road surface and the home (hides the lines behind it)
  const roadMat = new THREE.MeshBasicMaterial({ color: darkBg ? 0xffffff : 0x0e1320, transparent: true, opacity: 0, depthWrite: false });
  const road = new THREE.Group();
  const plane = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), roadMat); m.rotation.x = -Math.PI / 2; m.position.set(x, -0.003, z); road.add(m); };
  plane(W * 2, RZ * 2, 0, 0); plane(RX1 - RX0, D - RZ, (RX0 + RX1) / 2, (D + RZ) / 2); plane(RX1 - RX0, D - RZ, (RX0 + RX1) / 2, -(D + RZ) / 2);
  scene.add(road);
  const solid = color => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2, side: THREE.DoubleSide });
  const homeMat = solid(darkBg ? 0x1a2233 : 0xfbf8f1), roofMat = solid(darkBg ? 0x3b3324 : 0xefe3c8);
  const home = new THREE.Group(), H = HOUSE;
  const body = new THREE.Mesh(new THREE.BoxGeometry(H.w * 2, H.h, H.d * 2), homeMat); body.position.set(H.x, H.h / 2, H.z); home.add(body);
  const tri = new THREE.Shape([new THREE.Vector2(-H.w - H.ov, 0), new THREE.Vector2(H.w + H.ov, 0), new THREE.Vector2(0, H.rh)]);
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: (H.d + H.ov) * 2, bevelEnabled: false }), roofMat);
  roof.position.set(H.x, H.h, H.z - H.d - H.ov); home.add(roof);
  scene.add(home);

  const A = new THREE.Vector3(), B = new THREE.Vector3(), M = new THREE.Vector3();
  const front = new THREE.Vector3(), plotPos = new THREE.Vector3(), look = new THREE.Vector3();
  function fitDist(wid, hei) { const th = Math.tan(camera.fov * Math.PI / 360) * 2; return Math.max(wid / (th * camera.aspect), hei / th); }
  function size() {
    const r = host.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(canvas.getBoundingClientRect().height || r.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    lineMat.linewidth = (darkBg ? 1.5 : 1.3) * dpr;
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const still = () => reduce || document.documentElement.classList.contains('motion-off');
  let t0 = 0, visible = false, raf = 0, frozen = false;

  function pose(t) {
    const b = ease(clamp((t - 1.8) / 1.9)) - ease(clamp((t - BACK - 0.1) / 1.8));
    const portrait = camera.aspect < 0.8, pd = portrait ? Math.min(pad, 1.02) : pad, pp = portrait ? 1.08 : Math.max(1, pad * 0.86);
    const dF = fitDist(17.6 * pd, 5.6 * pd), dP = fitDist(15.6 * pp, 8.4 * pp);
    front.set(0, -0.3, dF);
    const az = (24 + Math.sin(t / CYCLE * Math.PI * 2) * 5) * Math.PI / 180, el = (portrait ? 42 : 29) * Math.PI / 180;
    plotPos.set(Math.sin(az) * Math.cos(el) * dP, Math.sin(el) * dP, Math.cos(az) * Math.cos(el) * dP);
    camera.position.copy(front).lerp(plotPos, b);
    look.set(lerp(0, 0.3, b), lerp(-0.3, 0.3, b), lerp(0, 0.5, b));
    camera.lookAt(look);

    // name: solid → outline → cut into pieces; whole and solid again at the end of the loop
    fillMat.opacity = 1 - ease(clamp((t - FILL_OUT) / 0.5)) + ease(clamp((t - (CYCLE - 0.75)) / 0.55));
    fill.visible = fillMat.opacity > 0.005;
    lineMat.opacity = clamp(1 - fillMat.opacity * 1.15); // outline only shows once the solid letters lift away
    const cut = ease(clamp((t - CUT) / 0.5)) - ease(clamp((t - (CYCLE - 1.25)) / 0.5));
    roadMat.opacity = (darkBg ? 0.045 : 0.06) * (ease(clamp((t - 4.0) / 0.8)) - ease(clamp((t - BACK) / 0.6)));
    const hv = ease(clamp((t - 7.7) / 0.7)) - ease(clamp((t - BACK) / 0.5));
    homeMat.opacity = roofMat.opacity = 0.94 * hv; home.visible = hv > 0.01;

    for (let i = 0; i < N; i++) {
      const s = S[i];
      const st = STAGE_T[s.stage] + s.rank * STAGE_SPREAD[s.stage];
      const out = ease(clamp((t - st) / MOVE));
      const back = ease(clamp((t - (BACK + (1 - s.g) * BACK_SPREAD)) / MOVE));
      const k = out - back;
      A.copy(s.ta).lerp(s.pa, k); B.copy(s.tb).lerp(s.pb, k);
      const lift = Math.sin(k * Math.PI) * (0.8 + s.g * 0.7);
      A.y += lift; B.y += lift;
      // a clean gap appears when the name is cut; the joins close again on landing
      const shrink = Math.max(0.05, 1 - 0.3 * cut * (1 - k) - 0.25 * Math.sin(k * Math.PI));
      M.addVectors(A, B).multiplyScalar(0.5);
      A.sub(M).multiplyScalar(shrink).add(M); B.sub(M).multiplyScalar(shrink).add(M);
      const o = i * 6;
      pos[o] = A.x; pos[o + 1] = A.y; pos[o + 2] = A.z; pos[o + 3] = B.x; pos[o + 4] = B.y; pos[o + 5] = B.z;
      const c = s.color, r = lerp(TEXT.r, c.r, k), g = lerp(TEXT.g, c.g, k), bl = lerp(TEXT.b, c.b, k);
      col[o] = col[o + 3] = r; col[o + 1] = col[o + 4] = g; col[o + 2] = col[o + 5] = bl;
    }
    posBuf.array.set(pos); posBuf.needsUpdate = true;
    colBuf.array.set(col); colBuf.needsUpdate = true;
    renderer.render(scene, camera);
  }

  function frame(now) {
    raf = 0;
    if (frozen) return;
    if (!t0) t0 = now;
    let t = (now - t0) / 1000;
    if (t > CYCLE) { t0 = now; t = 0; }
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
    if (!visible) pausedAt = performance.now();
    else { if (pausedAt && t0) t0 += performance.now() - pausedAt; pausedAt = 0; kick(); }
  }, { threshold: 0.15 }).observe(host);
  window.addEventListener('resize', () => { size(); if (!raf) pose(0); });
  window.addEventListener('sbe:motion', sync);
  sync(); size(); pose(0);
  if (window.ResizeObserver) new ResizeObserver(() => { size(); if (!raf) pose(0); }).observe(canvas);
  return { pose: t => { frozen = true; pose(t); }, N };
}
