/* Sri Balaji Estates: illustrative plotted layout in 3D.
   A scale-model style scene that assembles as the section scrolls through
   the viewport: boundary → roads → plots → green space → homes.
   No scroll hijacking: progress is read from the section's position only.
   Drag (or the rotate buttons) turns the model; the layer buttons show the
   layout up to that layer. */
import * as THREE from './vendor/three.module.min.js';

const C = {
  bg: 0xf4efe4, ground: 0xebe3d2, site: 0xf1ead9, road: 0x2a3140, roadEdge: 0x3a4255,
  dash: 0xe2c48a, pad: 0xfbf8f1, outline: 0xa8823f, grass: 0xc7cfac, path: 0xe9dfc8,
  leaf: [0x7f9468, 0x8fa577, 0x6f8660], trunk: 0x8a6f52,
  wall: 0xfdfbf6, roof: 0x9b8660, glass: 0x243042, gold: 0xcfa862, door: 0x5b4631, low: 0xece3d1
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
    gold: mat(C.gold, { roughness: 0.35, metalness: 0.55 }), door: mat(C.door, { roughness: 0.6 }), low: mat(C.low)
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
  scene.add(add(bLine, 0, 0.08, 'draw', { count: bPts.length }));
  // corner survey stones
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((s, i) => {
    const st = box(1.6, 2.1, 1.6, M.gold); st.position.set(s[0] * W / 2, 1.05, s[1] * D / 2); scene.add(add(st, 0.01 + i * 0.015, 0.05, 'pop'));
  });
  // a low compound wall on the boundary, open only at the entrance
  const GAP = 8.6, WH = 1.3, WT = 0.7;
  const walls = [
    { x: 0, z: -D / 2, w: W, d: WT }, { x: 0, z: D / 2, w: W, d: WT }, { x: W / 2, z: 0, w: WT, d: D },
    { x: -W / 2, z: -(D / 2 + GAP) / 2, w: WT, d: D / 2 - GAP }, { x: -W / 2, z: (D / 2 + GAP) / 2, w: WT, d: D / 2 - GAP }
  ];
  walls.forEach((w, i) => {
    const m = box(w.w, WH, w.d, M.low); m.geometry.translate(0, WH / 2, 0); m.position.set(w.x, 0.2, w.z);
    scene.add(add(m, 0.05 + i * 0.012, 0.06, 'rise'));
  });

  // Roads: main avenue along x, two cross roads along z, perimeter road on the far side
  const roads = [
    { x: -9, z: 0, w: W + 18, d: 10, axis: 'x' },
    { x: -24, z: 0, w: 8, d: D, axis: 'z' },
    { x: 24, z: 0, w: 8, d: D, axis: 'z' },
    { x: 0, z: -D / 2 + 4, w: W, d: 8, axis: 'x' },
    { x: 0, z: D / 2 - 4, w: W, d: 8, axis: 'x' }
  ];
  roads.forEach((r, i) => {
    const g = new THREE.Group();
    const slab = box(r.w, 0.36, r.d, M.road); slab.castShadow = false; slab.position.y = 0.38; g.add(slab);
    if (r.axis === 'x' && r.d >= 10) { // centre dashes on the avenue
      for (let x = -r.w / 2 + 4; x < r.w / 2 - 2; x += 7) { const ds = box(3.2, 0.06, 0.45, M.dash); ds.castShadow = false; ds.position.set(x, 0.6, 0); g.add(ds); }
    }
    g.position.set(r.x, 0, r.z);
    scene.add(add(g, 0.14 + i * 0.024, 0.08, 'grow', { axis: r.axis }));
  });

  // Entrance arch on the boundary, across the avenue, carrying the name board (readable from both sides)
  const gate = new THREE.Group();
  const PH = 8.2, PZ = 7.4, BW = 2 * PZ + 2.2, BH = 2.6;
  [-PZ, PZ].forEach(z => {
    const plinth = box(3, 1, 3, M.low); plinth.position.set(0, 0.7, z); gate.add(plinth);
    const p = box(2.2, PH, 2.2, M.wall); p.position.set(0, 0.2 + PH / 2, z); gate.add(p);
    const band = box(2.34, 0.32, 2.34, M.gold); band.castShadow = false; band.position.set(0, 3.2, z); gate.add(band);
    const cap = box(2.9, 0.6, 2.9, M.gold); cap.position.set(0, PH + 0.5, z); gate.add(cap);
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.5, 4), M.gold); fin.position.set(0, PH + 1.55, z); fin.rotation.y = Math.PI / 4; fin.castShadow = true; gate.add(fin);
  });
  const nameCv = document.createElement('canvas'); nameCv.width = 2048; nameCv.height = Math.round(2048 * BH / BW);
  const nameTex = new THREE.CanvasTexture(nameCv);
  nameTex.colorSpace = THREE.SRGBColorSpace; nameTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  function drawName() {
    const x = nameCv.getContext('2d'), w = nameCv.width, h = nameCv.height;
    x.fillStyle = '#0e1320'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#cfa862'; x.lineWidth = 6; x.strokeRect(18, 18, w - 36, h - 36);
    x.fillStyle = '#e8cd95'; x.textAlign = 'center'; x.textBaseline = 'middle';
    let fs = Math.round(h * 0.52);
    const fit = () => { x.font = '600 ' + fs + 'px Fraunces, Georgia, serif'; if ('letterSpacing' in x) x.letterSpacing = Math.round(fs * 0.1) + 'px'; };
    fit(); while (fs > 40 && x.measureText('SRI BALAJI ESTATES').width > w * 0.86) { fs -= 4; fit(); }
    x.fillText('SRI BALAJI ESTATES', w / 2, h * 0.54);
    nameTex.needsUpdate = true;
  }
  drawName();
  if (document.fonts && document.fonts.load) document.fonts.load('600 80px Fraunces').then(() => { drawName(); kick && kick(); }).catch(() => {});
  const nameM = new THREE.MeshStandardMaterial({ map: nameTex, emissive: 0xffffff, emissiveMap: nameTex, emissiveIntensity: 0.28, roughness: 0.55 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.6, BH, BW), [nameM, nameM, M.wall, M.wall, M.wall, M.wall]);
  board.castShadow = true; board.position.set(0, PH + 0.2 - BH / 2, 0); gate.add(board);
  const archS = new THREE.Shape();
  archS.absellipse(0, 0, PZ + 0.55, 2.7, 0, Math.PI, false);
  archS.absellipse(0, 0, PZ - 0.55, 1.75, Math.PI, 0, true);
  const archG = new THREE.ExtrudeGeometry(archS, { depth: 0.9, bevelEnabled: false, curveSegments: 28 }); archG.translate(0, 0, -0.45);
  const archM = new THREE.Mesh(archG, M.wall); archM.rotation.y = Math.PI / 2; archM.position.y = PH + 0.2; archM.castShadow = true; gate.add(archM);
  const trim = box(2.72, 0.28, BW + 0.2, M.gold); trim.castShadow = false; trim.position.set(0, PH + 0.2 - BH - 0.08, 0); gate.add(trim);
  const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), M.gold); crown.position.set(0, PH + 0.2 + 2.7 + 0.6, 0); crown.castShadow = true; gate.add(crown);
  gate.position.set(-W / 2, 0, 0);
  scene.add(add(gate, 0.2, 0.1, 'rise'));

  // Blocks of plots
  const zi = 6.8, zo = D / 2 - 8.8; // a planted verge between the avenue and the first row
  const blocks = [
    { x0: -W / 2 + 2, x1: -28, z0: zi, z1: zo },
    { x0: -20, x1: 20, z0: zi, z1: zo, park: true },
    { x0: 28, x1: W / 2 - 2, z0: zi, z1: zo },
    { x0: -W / 2 + 2, x1: -28, z0: -zo, z1: -zi },
    { x0: -20, x1: 20, z0: -zo, z1: -zi },
    { x0: 28, x1: W / 2 - 2, z0: -zo, z1: -zi }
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
  const homeIdx = new Set(), homes = [];
  plots.forEach((p, i) => { if (rnd() < 0.36) homeIdx.add(i); });
  plots.forEach((p, i) => {
    const t0 = 0.34 + (i / plots.length) * 0.1;
    const pad = box(p.pw, 0.5, p.pd, M.pad); pad.castShadow = false; pad.position.set(p.cx, 0.45, p.cz);
    scene.add(add(pad, t0, 0.05, 'pop'));
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(p.pw, 0.01, p.pd)), outlineMat.clone());
    e.position.set(p.cx, 0.72, p.cz); scene.add(add(e, t0 + 0.01, 0.05, 'fade', { to: 0.85 }));
    if (homeIdx.has(i)) {
      const h = house(p);
      homes.push(h);
    }
  });

  // A modest home set back on its plot: front yard, low fence with a gate, driveway to the door
  function house(p) {
    const g = new THREE.Group(), base = 0.7;
    const two = rnd() < 0.45, w = Math.min(p.pw - 3, 6.2), d = Math.min(p.pd - 7, 6.8), h = two ? 5.2 : 3.3, back = 1.4;
    const body = box(w, h, d, M.wall); body.position.set(0, base + h / 2, -back); g.add(body);
    if (two && rnd() < 0.5) {
      const slab = box(w + 1, 0.4, d + 1, M.roof); slab.position.set(0, base + h + 0.2, -back); g.add(slab);
    } else {
      const shape = new THREE.Shape(); shape.moveTo(-w / 2 - 0.45, 0); shape.lineTo(w / 2 + 0.45, 0); shape.lineTo(0, two ? 2.1 : 1.9); shape.closePath();
      const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: d + 0.7, bevelEnabled: false }), M.roof);
      roof.castShadow = true; roof.position.set(0, base + h, -back - (d + 0.7) / 2); g.add(roof);
    }
    const front = -back + d / 2 + 0.07;
    const door = box(1.05, 2.05, 0.14, M.door); door.castShadow = false; door.position.set(-w / 4, base + 1.03, front); g.add(door);
    const win = (x, y) => { const m = box(1.3, 1.05, 0.12, M.glass); m.castShadow = false; m.position.set(x, y, front); g.add(m); };
    win(w / 4, base + 1.6); if (two) { win(-w / 4, base + h - 1.5); win(w / 4, base + h - 1.5); }
    const fz = p.pd / 2 - 0.45, gw = 2.2, gx = -w / 4;      // fence along the road edge, gap at the gate
    const l = gx - gw / 2 + p.pw / 2 - 0.5, r = p.pw / 2 - 0.5 - (gx + gw / 2);
    const f1 = box(l, 0.8, 0.25, M.low); f1.position.set(-p.pw / 2 + 0.5 + l / 2, base + 0.4, fz); g.add(f1);
    const f2 = box(r, 0.8, 0.25, M.low); f2.position.set(gx + gw / 2 + r / 2, base + 0.4, fz); g.add(f2);
    const leaf = box(gw * 0.9, 0.6, 0.12, M.gold); leaf.castShadow = false; leaf.position.set(gx, base + 0.35, fz); g.add(leaf);
    const dl = fz - front; const drive = box(1.6, 0.05, dl, M.path); drive.castShadow = false; drive.position.set(gx, base + 0.03, front + dl / 2); g.add(drive);
    g.position.set(p.cx, 0, p.cz);
    g.rotation.y = p.facing < 0 ? Math.PI : 0;
    return g;
  }

  // Park block: lawn, looped path, trees
  const pk = blocks[1];
  const lawn = box(pk.x1 - pk.x0 - 1, 0.5, pk.z1 - pk.z0 - 1, M.grass); lawn.castShadow = false;
  lawn.position.set((pk.x0 + pk.x1) / 2, 0.45, (pk.z0 + pk.z1) / 2); scene.add(add(lawn, 0.52, 0.05, 'pop'));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(9, 0.8, 6, 48), M.path); ring.rotation.x = Math.PI / 2; ring.scale.z = 0.12;
  ring.position.set((pk.x0 + pk.x1) / 2, 0.72, (pk.z0 + pk.z1) / 2); ring.receiveShadow = true; scene.add(add(ring, 0.535, 0.05, 'pop'));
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
    scene.add(add(tree(x, z, 0.9 + rnd() * 0.4), 0.55 + tc++ * 0.005, 0.05, 'tree'));
  }
  scene.add(add(tree((pk.x0 + pk.x1) / 2, (pk.z0 + pk.z1) / 2, 1.5), 0.56, 0.06, 'tree'));
  // Avenue trees
  for (let x = -W / 2 + 6; x < W / 2; x += 11) {
    if (Math.abs(x - 24) < 6 || Math.abs(x + 24) < 6) continue;
    [-1, 1].forEach(s => scene.add(add(tree(x, s * 5.95, 0.62), 0.55 + (x + W / 2) / W * 0.08, 0.05, 'tree')));
  }
  // Surroundings: trees outside the wall and along the approach road
  for (let x = -W / 2 + 4; x < W / 2; x += 12.5) {
    [-1, 1].forEach(s => scene.add(add(tree(x + rnd() * 4, s * (D / 2 + 5 + rnd() * 3), 0.8 + rnd() * 0.35), 0.56 + (x + W / 2) / W * 0.07, 0.05, 'tree')));
  }
  [-1, 1].forEach(s => { for (let x = -W / 2 - 16; x < -W / 2 - 2; x += 6) scene.add(add(tree(x, s * 9, 0.7), 0.56, 0.05, 'tree')); });
  [[1, -1], [1, 1]].forEach(([sx, sz]) => scene.add(add(tree(sx * (W / 2 + 7), sz * 20, 0.95), 0.58, 0.05, 'tree')));
  // Homes last, finished by 0.96
  homes.forEach((h, k) => scene.add(add(h, 0.7 + (k / Math.max(1, homes.length)) * 0.18, 0.08, 'house')));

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

  // Camera: plan view → three-quarter model view, plus the visitor's own rotation
  const target = new THREE.Vector3(0, 0, 0), focusGoal = new THREE.Vector3(0, 0, 0);
  let zoom = 1, zoomGoal = 1;
  let pointerX = 0, pointerY = 0, px = 0, py = 0;
  let userAz = 0, azGoal = 0, userEl = 0, elGoal = 0, lastTouch = -1e9, dragging = false;
  function placeCamera(s, t) {
    const e = ease(clamp(s * 1.15));
    const elev = clamp(lerp(78, 33, e) + userEl, 14, 86) * Math.PI / 180;
    const sway = dragging || t - lastTouch < 6000 ? 0 : Math.sin(t * 0.00012) * 2.5;
    const az = (lerp(-8, 34, e) + sway + px * 4 + userAz) * Math.PI / 180;
    const aspect = camera.aspect;
    const base = lerp(205, 196, e) * (aspect < 1.1 ? 1.42 : aspect < 1.4 ? 1.27 : 1.13), dist = base * zoom;
    camera.position.set(
      target.x + Math.sin(az) * Math.cos(elev) * dist,
      Math.sin(elev) * dist + py * 6,
      target.z + Math.cos(az) * Math.cos(elev) * dist
    );
    camera.lookAt(target);
    scene.fog.near = base * 1.15; scene.fog.far = base * 2.2;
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
  const note = section.querySelector('[data-l3d-note]');
  const meter = section.querySelector('[data-l3d-meter]');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(pointer: fine)').matches;
  const still = () => reduce || document.documentElement.classList.contains('motion-off');
  // each layer starts after the previous one has finished, so a layer shown on its own is complete
  const MARKS = [0, 0.14, 0.34, 0.52, 0.7], ENDS = [0.125, 0.335, 0.51, 0.69, 1];
  let override = null, overrideY = 0;
  function targetProgress() {
    const r = stage.getBoundingClientRect(), vh = window.innerHeight;
    return clamp((vh - r.top) / (vh * 0.55 + r.height * 0.55));
  }
  let cur = still() ? 1 : targetProgress() * 0.2, visible = false, raf = 0, last = 0, lastStage = -1;
  function updateUI(s) {
    let k = 0; MARKS.forEach((m, i) => { if (s >= m - 0.001) k = i; });
    if (k !== lastStage) {
      lastStage = k;
      stages.forEach((el, i) => {
        el.classList.toggle('on', i <= k); el.classList.toggle('now', i === k);
        el.setAttribute('aria-pressed', i === k ? 'true' : 'false');
      });
      if (note && stages[k]) note.textContent = stages[k].getAttribute('data-desc') || '';
    }
    if (meter) meter.style.transform = 'scaleX(' + clamp(s / 0.86).toFixed(3) + ')';
  }
  function frame(t) {
    raf = 0;
    const dt = Math.min(64, t - (last || t)); last = t;
    const goal = override != null ? override : still() ? 1 : targetProgress();
    if (still()) cur = goal; else cur += (goal - cur) * (1 - Math.pow(0.0025, dt / 1000));
    if (Math.abs(goal - cur) < 0.0005) cur = goal;
    // a slow turntable once the layout is complete, until the visitor takes over
    const turning = !still() && !dragging && cur > 0.985 && zoomGoal > 0.95 && t - lastTouch > 6000;
    if (turning) azGoal += dt * 0.004;
    if (still()) { userAz = azGoal; userEl = elGoal; zoom = zoomGoal; target.copy(focusGoal); }
    else {
      const k = dragging ? 1 : 1 - Math.pow(0.004, dt / 1000), kz = 1 - Math.pow(0.01, dt / 1000);
      userAz += (azGoal - userAz) * k; userEl += (elGoal - userEl) * k;
      zoom += (zoomGoal - zoom) * kz; target.lerp(focusGoal, kz);
    }
    px += (pointerX - px) * 0.05; py += (pointerY - py) * 0.05;
    apply(cur); placeCamera(cur, still() ? 0 : t); updateUI(cur);
    renderer.render(scene, camera);
    stage.classList.add('ready');
    const settling = Math.abs(azGoal - userAz) > 0.02 || Math.abs(elGoal - userEl) > 0.02 || Math.abs(zoomGoal - zoom) > 0.001 || target.distanceToSquared(focusGoal) > 0.01;
    if (visible && !still() && (cur !== goal || fine || turning || settling || dragging)) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) kick(); }, { rootMargin: '120px 0px' }).observe(stage);
  window.addEventListener('resize', () => { size(); kick(); });
  window.addEventListener('scroll', () => {
    if (override != null && Math.abs(window.pageYOffset - overrideY) > 80) override = null; // scrolling hands control back
    if (visible) kick();
  }, { passive: true });
  window.addEventListener('sbe:motion', () => { if (still()) cur = 1; kick(); });
  if (fine) {
    stage.addEventListener('pointermove', e => {
      if (dragging) return;
      const r = stage.getBoundingClientRect();
      pointerX = (e.clientX - r.left) / r.width * 2 - 1; pointerY = (e.clientY - r.top) / r.height * 2 - 1; kick();
    });
    stage.addEventListener('pointerleave', () => { pointerX = pointerY = 0; kick(); });
  }

  // Drag to rotate: sideways turns the model; with a mouse, up and down tilts it.
  // Touch keeps vertical swipes for page scrolling (touch-action: pan-y on the canvas).
  const touched = () => { lastTouch = performance.now(); stage.classList.add('touched'); };
  let sx = 0, sy = 0, az0 = 0, el0 = 0, pid = null;
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== undefined && e.button !== 0) return;
    pid = e.pointerId; dragging = true; sx = e.clientX; sy = e.clientY; az0 = azGoal; el0 = elGoal;
    try { canvas.setPointerCapture(pid); } catch (err) { /* ignore */ }
    stage.classList.add('dragging'); touched(); kick();
  });
  canvas.addEventListener('pointermove', e => {
    if (!dragging || e.pointerId !== pid) return;
    azGoal = az0 - (e.clientX - sx) * 0.4;
    if (e.pointerType === 'mouse') elGoal = clamp(el0 + (e.clientY - sy) * 0.25, -20, 48);
    lastTouch = performance.now(); kick();
  });
  const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.6), ndc = new THREE.Vector2(), hit = new THREE.Vector3();
  let lastTap = { t: -1e9, x: 0, y: 0 };
  function focusAt(cx, cy) {
    const r = canvas.getBoundingClientRect();
    ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    if (!ray.ray.intersectPlane(floor, hit)) return;
    focusGoal.set(clamp(hit.x, -W / 2 - 14, W / 2 + 6), 0, clamp(hit.z, -D / 2 - 6, D / 2 + 6));
    zoomGoal = zoomGoal > 0.5 ? 0.42 : Math.max(0.26, zoomGoal * 0.72);
    touched(); kick();
  }
  const end = e => {
    if (e.pointerId !== pid) return; dragging = false; pid = null; stage.classList.remove('dragging');
    if (e.type === 'pointerup' && Math.hypot(e.clientX - sx, e.clientY - sy) < 8) {
      const now = performance.now();
      if (now - lastTap.t < 360 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) { lastTap.t = -1e9; focusAt(e.clientX, e.clientY); }
      else lastTap = { t: now, x: e.clientX, y: e.clientY };
    }
    kick();
  };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);

  const setZoom = z => { zoomGoal = clamp(z, 0.26, 1); if (zoomGoal > 0.98) { zoomGoal = 1; focusGoal.set(0, 0, 0); } touched(); kick(); };
  section.querySelectorAll('[data-l3d-zoom]').forEach(b => b.addEventListener('click', () => {
    setZoom(b.getAttribute('data-l3d-zoom') === 'in' ? zoomGoal * 0.72 : zoomGoal / 0.72);
  }));
  const hint = stage.querySelector('.l3d-hint span');
  if (hint && fine) hint.textContent = 'Drag to rotate · double-click to zoom';
  section.querySelectorAll('[data-l3d-rot]').forEach(b => b.addEventListener('click', () => {
    azGoal += 45 * parseFloat(b.getAttribute('data-l3d-rot')); touched(); kick();
  }));
  const resetB = section.querySelector('[data-l3d-reset]');
  if (resetB) resetB.addEventListener('click', () => {
    azGoal = Math.round(userAz / 360) * 360; elGoal = 0; zoomGoal = 1; focusGoal.set(0, 0, 0); override = null; lastTouch = performance.now(); kick();
  });
  stages.forEach((b, i) => b.addEventListener('click', () => {
    override = ENDS[i]; overrideY = window.pageYOffset; touched(); kick();
  }));

  if (document.fonts) document.fonts.ready.then(() => { size(); kick(); });
  kick();
  return {
    renderer, scene, camera,
    setProgress: v => { cur = v; apply(v); placeCamera(v, 0); updateUI(v); renderer.render(scene, camera); },
    rotate: (az, el) => { azGoal = userAz = az; elGoal = userEl = el || 0; lastTouch = performance.now(); placeCamera(cur, 0); renderer.render(scene, camera); },
    view: (z, fx, fz) => { zoomGoal = zoom = z; focusGoal.set(fx || 0, 0, fz || 0); target.copy(focusGoal); lastTouch = performance.now(); placeCamera(cur, 0); renderer.render(scene, camera); }
  };
}
