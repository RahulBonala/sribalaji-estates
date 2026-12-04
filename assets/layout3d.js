/* Sri Balaji Estates — illustrative plotted layout in 3D.
   A scale-model style scene that assembles as the section scrolls through
   the viewport: boundary → roads → plots → green space → homes.
   No scroll hijacking: progress is read from the section's position only. */
import * as THREE from './vendor/three.module.min.js';

const C = {
  bg: 0xf4efe4, ground: 0xebe3d2, site: 0xf1ead9, road: 0x2a3140, roadEdge: 0x3a4255,
  dash: 0xe2c48a, pad: 0xfbf8f1, outline: 0xa8823f, grass: 0xc7cfac, path: 0xe9dfc8,
  leaf: [0x7f9468, 0x8fa577, 0x6f8660], trunk: 0x8a6f52,
  wall: 0xfdfbf6, roof: 0x9b8660, glass: 0x243042, gold: 0xcfa862
};

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => 1 - Math.pow(1 - t, 3);
const easeBack = t => { const c = 1.4; t = t - 1; return t * t * ((c + 1) * t + c) + 1; };
const lerp = (a, b, t) => a + (b - a) * t;
// deterministic pseudo-random so the layout is identical on every visit
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export function mount(stage) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch (e) { return null; }
  stage.querySelector('.l3d-canvas').appendChild(canvas);
  renderer.setClearColor(C.bg, 1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(C.bg, 230, 420);
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 800);

  scene.add(new THREE.HemisphereLight(0xfff8ec, 0xcbbfa6, 1.25));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.1);
  sun.position.set(-60, 110, 70);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 70, bottom: -70, near: 10, far: 320 });
  sun.shadow.bias = -0.0004;
  sun.shadow.radius = 4;
  scene.add(sun);

  const mat = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.9, metalness: 0 }, o));
  const M = {
    ground: mat(C.ground), site: mat(C.site), road: mat(C.road, { roughness: 0.75 }), dash: mat(C.dash, { roughness: 0.6 }),
    pad: mat(C.pad), grass: mat(C.grass), path: mat(C.path), trunk: mat(C.trunk),
    wall: mat(C.wall, { roughness: 0.7 }), roof: mat(C.roof, { roughness: 0.6 }), glass: mat(C.glass, { roughness: 0.25, metalness: 0.2 }),
    gold: mat(C.gold, { roughness: 0.35, metalness: 0.55 })
  };
  const leafM = C.leaf.map(c => mat(c, { flatShading: true }));
  const anim = [];  // { obj, t0, dur, kind, ... }
  const add = (obj, t0, dur, kind, extra) => { anim.push(Object.assign({ obj, t0, dur, kind }, extra || {})); return obj; };
  const box = (w, h, d, m) => { const g = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); g.castShadow = true; g.receiveShadow = true; return g; };

  // Ground and site
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), M.ground);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const W = 132, D = 88; // site extent (x, z)
  const site = box(W + 6, 0.2, D + 6, M.site); site.position.y = 0.1; site.castShadow = false; scene.add(site);

  // Boundary outline (draws on first)
  const bPts = [[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, D / 2], [-W / 2, D / 2], [-W / 2, -D / 2]].map(p => new THREE.Vector3(p[0], 0.32, p[1]));
  const bGeo = new THREE.BufferGeometry().setFromPoints(bPts);
  const bLine = new THREE.Line(bGeo, new THREE.LineBasicMaterial({ color: C.outline, transparent: true, opacity: 0.9 }));
  bGeo.setDrawRange(0, 0);
  scene.add(add(bLine, 0, 0.14, 'draw', { count: bPts.length }));
  // corner survey stones
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((s, i) => {
    const st = box(1.4, 1.2, 1.4, M.gold); st.position.set(s[0] * W / 2, 0.6, s[1] * D / 2); scene.add(add(st, 0.02 + i * 0.02, 0.08, 'pop'));
  });

  // Roads: main avenue along x, two cross roads along z, perimeter road on the far side
  const roads = [
    { x: 0, z: 0, w: W + 22, d: 10, axis: 'x' },
    { x: -24, z: 0, w: 8, d: D, axis: 'z' },
    { x: 24, z: 0, w: 8, d: D, axis: 'z' },
    { x: 0, z: -D / 2 + 4, w: W, d: 8, axis: 'x' }
  ];
  roads.forEach((r, i) => {
    const g = new THREE.Group();
    const slab = box(r.w, 0.36, r.d, M.road); slab.castShadow = false; slab.position.y = 0.38; g.add(slab);
    if (r.axis === 'x' && r.d >= 10) { // centre dashes on the avenue
      for (let x = -r.w / 2 + 4; x < r.w / 2 - 2; x += 7) { const ds = box(3.2, 0.06, 0.45, M.dash); ds.castShadow = false; ds.position.set(x, 0.6, 0); g.add(ds); }
    }
    g.position.set(r.x, 0, r.z);
    scene.add(add(g, 0.12 + i * 0.05, 0.16, 'grow', { axis: r.axis }));
  });

  // Entrance gateway on the avenue
  const gate = new THREE.Group();
  [-7, 7].forEach(z => { const p = box(1.6, 9, 1.6, M.wall); p.position.set(0, 4.5, z); gate.add(p); });
  const beam = box(2.2, 1.3, 17.6, M.gold); beam.position.set(0, 9.4, 0); gate.add(beam);
  gate.position.set(-W / 2 - 3, 0, 0);
  scene.add(add(gate, 0.2, 0.12, 'rise'));

  // Blocks of plots
  const blocks = [
    { x0: -W / 2 + 2, x1: -28, z0: 5.6, z1: D / 2 - 2 },
    { x0: -20, x1: 20, z0: 5.6, z1: D / 2 - 2, park: true },
    { x0: 28, x1: W / 2 - 2, z0: 5.6, z1: D / 2 - 2 },
    { x0: -W / 2 + 2, x1: -28, z0: -D / 2 + 8.6, z1: -5.6 },
    { x0: -20, x1: 20, z0: -D / 2 + 8.6, z1: -5.6 },
    { x0: 28, x1: W / 2 - 2, z0: -D / 2 + 8.6, z1: -5.6 }
  ];
  const plots = [];
  const outlineMat = new THREE.LineBasicMaterial({ color: C.outline, transparent: true, opacity: 0 });
  blocks.forEach(b => {
    if (b.park) return;
    const bw = b.x1 - b.x0, bd = b.z1 - b.z0, cols = Math.round(bw / 9.6), rows = 2;
    const pw = bw / cols, pd = bd / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const cx = b.x0 + pw * (c + 0.5), cz = b.z0 + pd * (r + 0.5);
      plots.push({ cx, cz, pw: pw - 0.9, pd: pd - 0.9, facing: r === 0 ? -1 : 1, dist: Math.hypot(cx + W / 2, cz) });
    }
  });
  plots.sort((a, b) => a.dist - b.dist);
  const homeIdx = new Set();
  plots.forEach((p, i) => { if (rnd() < 0.36) homeIdx.add(i); });
  plots.forEach((p, i) => {
    const t0 = 0.34 + (i / plots.length) * 0.22;
    const pad = box(p.pw, 0.5, p.pd, M.pad); pad.castShadow = false; pad.position.set(p.cx, 0.45, p.cz);
    scene.add(add(pad, t0, 0.1, 'pop'));
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(p.pw, 0.01, p.pd)), outlineMat.clone());
    e.position.set(p.cx, 0.72, p.cz); scene.add(add(e, t0 + 0.02, 0.1, 'fade', { to: 0.85 }));
    if (homeIdx.has(i)) {
      const h = house(p, i);
      scene.add(add(h, 0.7 + (anim.filter(a => a.kind === 'house').length) * 0.014, 0.14, 'house'));
    }
  });

  function house(p, i) {
    const g = new THREE.Group();
    const two = rnd() < 0.5, w = Math.min(p.pw - 2.4, 7.2), d = Math.min(p.pd - 5, 9), h = two ? 6.4 : 3.6;
    const body = box(w, h, d, M.wall); body.position.y = h / 2 + 0.7; g.add(body);
    if (two && rnd() < 0.6) { // modern flat roof with an overhang slab
      const slab = box(w + 1.2, 0.45, d + 1.2, M.roof); slab.position.y = h + 0.95; g.add(slab);
    } else { // pitched roof
      const shape = new THREE.Shape(); shape.moveTo(-w / 2 - 0.5, 0); shape.lineTo(w / 2 + 0.5, 0); shape.lineTo(0, 2.6); shape.closePath();
      const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: d + 0.8, bevelEnabled: false }), M.roof);
      roof.castShadow = true; roof.position.set(0, h + 0.7, -(d + 0.8) / 2); g.add(roof);
    }
    if (two) { // ground-floor wing with a terrace
      const ww = w * 0.55, wd = d * 0.5, wing = box(ww, 3.2, wd, M.wall);
      wing.position.set(w / 2 - ww / 2 + 1.4, 2.3, d / 2 + wd / 2 - 1.2); g.add(wing);
      const rail = box(ww, 0.5, 0.18, M.gold); rail.castShadow = false; rail.position.set(wing.position.x, 4.15, d / 2 + wd - 1.25); g.add(rail);
    }
    const win = box(w * 0.55, h * 0.36, 0.2, M.glass); win.castShadow = false; win.position.set(0, h * 0.55 + 0.7, (d / 2 + 0.05)); g.add(win);
    const gateM = box(w * 0.3, 0.6, 0.25, M.gold); gateM.position.set(0, 0.95, p.pd / 2 - 0.6); g.add(gateM);
    g.position.set(p.cx, 0, p.cz + (p.facing < 0 ? -1 : 1) * 0.8);
    g.rotation.y = p.facing < 0 ? Math.PI : 0;
    return g;
  }

  // Park block: lawn, looped path, trees
  const pk = blocks[1];
  const lawn = box(pk.x1 - pk.x0 - 1, 0.5, pk.z1 - pk.z0 - 1, M.grass); lawn.castShadow = false;
  lawn.position.set((pk.x0 + pk.x1) / 2, 0.45, (pk.z0 + pk.z1) / 2); scene.add(add(lawn, 0.52, 0.1, 'pop'));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(9, 0.8, 6, 48), M.path); ring.rotation.x = Math.PI / 2; ring.scale.z = 0.12;
  ring.position.set((pk.x0 + pk.x1) / 2, 0.72, (pk.z0 + pk.z1) / 2); ring.receiveShadow = true; scene.add(add(ring, 0.56, 0.1, 'pop'));
  function tree(x, z, s) {
    const g = new THREE.Group();
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.25 * s, 0.35 * s, 2.4 * s, 6), M.trunk); t.position.y = 1.2 * s; t.castShadow = true; g.add(t);
    const l = new THREE.Mesh(new THREE.IcosahedronGeometry(1.9 * s, 0), leafM[Math.floor(rnd() * 3)]); l.position.y = 3.4 * s; l.castShadow = true; g.add(l);
    g.position.set(x, 0.6, z); g.rotation.y = rnd() * 6;
    return g;
  }
  let tc = 0;
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2, r = 13 + rnd() * 2.5;
    const x = (pk.x0 + pk.x1) / 2 + Math.cos(a) * r, z = (pk.z0 + pk.z1) / 2 + Math.sin(a) * r * 0.82;
    if (x < pk.x0 + 1.5 || x > pk.x1 - 1.5 || z < pk.z0 + 1.5 || z > pk.z1 - 1.5) continue;
    scene.add(add(tree(x, z, 0.9 + rnd() * 0.4), 0.58 + tc++ * 0.008, 0.1, 'tree'));
  }
  scene.add(add(tree((pk.x0 + pk.x1) / 2, (pk.z0 + pk.z1) / 2, 1.5), 0.6, 0.12, 'tree'));
  // Avenue trees
  for (let x = -W / 2 + 6; x < W / 2; x += 11) {
    if (Math.abs(x - 24) < 6 || Math.abs(x + 24) < 6) continue;
    [-1, 1].forEach(s => scene.add(add(tree(x, s * 6.2, 0.62), 0.6 + (x + W / 2) / W * 0.1, 0.1, 'tree')));
  }

  // Start every animated object hidden
  anim.forEach(a => { a.obj.userData.base = { sx: a.obj.scale.x, sy: a.obj.scale.y, sz: a.obj.scale.z, y: a.obj.position.y }; });

  function apply(s) {
    for (const a of anim) {
      const k = clamp((s - a.t0) / a.dur), o = a.obj, b = o.userData.base;
      o.visible = k > 0;
      if (!o.visible) continue;
      if (a.kind === 'draw') o.geometry.setDrawRange(0, Math.max(2, Math.ceil(a.count * ease(k) + 0.0001)));
      else if (a.kind === 'grow') { const e = ease(k); if (a.axis === 'x') o.scale.x = Math.max(0.001, e); else o.scale.z = Math.max(0.001, e); }
      else if (a.kind === 'pop') { o.scale.y = Math.max(0.001, ease(k)); }
      else if (a.kind === 'fade') { o.material.opacity = (a.to || 1) * k; }
      else if (a.kind === 'rise') { o.scale.y = Math.max(0.001, ease(k)); }
      else if (a.kind === 'tree') { const e = Math.max(0.001, easeBack(k)); o.scale.set(e, e, e); }
      else if (a.kind === 'house') { o.scale.y = Math.max(0.001, easeBack(k)); o.position.y = b.y; }
    }
  }

  // Camera path: plan view → three-quarter model view
  const target = new THREE.Vector3(2, 0, 4);
  let pointerX = 0, pointerY = 0, px = 0, py = 0;
  function placeCamera(s, t) {
    const e = ease(clamp(s * 1.15));
    const elev = lerp(78, 33, e) * Math.PI / 180;
    const az = (lerp(-8, 34, e) + Math.sin(t * 0.00012) * 2.5 + px * 4) * Math.PI / 180;
    const aspect = camera.aspect;
    const dist = lerp(205, 196, e) * (aspect < 1.1 ? 1.28 : aspect < 1.4 ? 1.15 : 1);
    camera.position.set(
      target.x + Math.sin(az) * Math.cos(elev) * dist,
      Math.sin(elev) * dist + py * 6,
      target.z + Math.cos(az) * Math.cos(elev) * dist
    );
    camera.lookAt(target);
    scene.fog.near = dist * 1.15; scene.fog.far = dist * 2.2;
  }

  // Sizing
  function size() {
    const r = stage.querySelector('.l3d-canvas').getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  size();

  // Progress from the section's position (no pinning, no wheel capture)
  const section = stage.closest('section') || stage;
  const stages = Array.from(section.querySelectorAll('[data-l3d-stage]'));
  const meter = section.querySelector('[data-l3d-meter]');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(pointer: fine)').matches;
  const still = () => reduce || document.documentElement.classList.contains('motion-off');
  function targetProgress() {
    const r = stage.getBoundingClientRect(), vh = window.innerHeight;
    return clamp((vh - r.top) / (vh * 0.55 + r.height * 0.55));
  }
  let cur = still() ? 1 : targetProgress() * 0.2, visible = false, raf = 0, last = 0, lastStage = -1;
  function updateUI(s) {
    const marks = [0.02, 0.14, 0.34, 0.52, 0.7];
    let k = 0; marks.forEach((m, i) => { if (s >= m) k = i; });
    if (k !== lastStage) {
      lastStage = k;
      stages.forEach((el, i) => { el.classList.toggle('on', i <= k); el.classList.toggle('now', i === k); });
    }
    if (meter) meter.style.transform = 'scaleX(' + clamp(s / 0.86).toFixed(3) + ')';
  }
  function frame(t) {
    raf = 0;
    const dt = Math.min(64, t - (last || t)); last = t;
    const goal = still() ? 1 : targetProgress();
    cur += (goal - cur) * (1 - Math.pow(0.0025, dt / 1000));
    if (Math.abs(goal - cur) < 0.0005) cur = goal;
    px += (pointerX - px) * 0.05; py += (pointerY - py) * 0.05;
    apply(cur); placeCamera(cur, still() ? 0 : t); updateUI(cur);
    renderer.render(scene, camera);
    stage.classList.add('ready');
    if (visible && !still() && (cur !== goal || fine)) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) kick(); }, { rootMargin: '120px 0px' }).observe(stage);
  window.addEventListener('resize', () => { size(); kick(); });
  window.addEventListener('scroll', () => { if (visible) kick(); }, { passive: true });
  window.addEventListener('sbe:motion', () => { if (still()) cur = 1; kick(); });
  if (fine) {
    stage.addEventListener('pointermove', e => {
      const r = stage.getBoundingClientRect();
      pointerX = (e.clientX - r.left) / r.width * 2 - 1; pointerY = (e.clientY - r.top) / r.height * 2 - 1; kick();
    });
    stage.addEventListener('pointerleave', () => { pointerX = pointerY = 0; kick(); });
  }
  if (document.fonts) document.fonts.ready.then(() => { size(); kick(); });
  kick();
  return { renderer, scene, camera, setProgress: v => { cur = v; apply(v); placeCamera(v, 0); updateUI(v); renderer.render(scene, camera); } };
}
