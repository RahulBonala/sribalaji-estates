/* Sri Balaji Estates: landing hero in 3D.
   A street at dusk: finished villas with lit windows on one side, open plots
   marked out with gold pegs on the other. Tap or click a villa (or its play
   marker) and the page opens the full villa walkthrough. */
import * as THREE from './vendor/three.module.min.js';

const C = {
  asphalt: 0x1a202d, kerb: 0x323a4c, dash: 0xa78a55, plot: 0x283143, lawn: 0x2f4130,
  wall: 0xf1ece2, wall2: 0xd6cdbd, slab: 0x262a33, wood: 0x8b5b3b, gold: 0xcfa862, door: 0x4a3626,
  glassBody: 0x3a2f22, glow: 0xffc27a, water: 0x2f9dbd, pave: 0x4c515d, trunk: 0x4d3b2a,
  leaf: [0x3b5536, 0x46633f, 0x334b33], pole: 0x2a303c, lamp: 0xffe0aa
};
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => 1 - Math.pow(1 - t, 3);
const easeBack = t => { const c = 1.5; t -= 1; return t * t * ((c + 1) * t + c) + 1; };
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,222,170,1)'); g.addColorStop(0.25, 'rgba(255,196,120,.45)'); g.addColorStop(1, 'rgba(255,180,100,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function groundTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d'), g = x.createRadialGradient(256, 256, 0, 256, 256, 256);
  g.addColorStop(0, 'rgba(36,45,63,1)'); g.addColorStop(0.5, 'rgba(32,40,57,1)'); g.addColorStop(0.82, 'rgba(24,31,46,.55)'); g.addColorStop(1, 'rgba(18,24,37,0)');
  x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function mount(host, spotsLayer) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { return null; }
  host.appendChild(canvas);
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 1, 900);
  scene.add(new THREE.HemisphereLight(0x8ea4cf, 0x161c29, 1.35));
  const moon = new THREE.DirectionalLight(0xc4d2ff, 1.25);
  moon.position.set(-70, 120, 60); moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -110, right: 110, top: 70, bottom: -70, near: 10, far: 340 });
  moon.shadow.bias = -0.0005; moon.shadow.radius = 3;
  scene.add(moon);

  const mat = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85, metalness: 0 }, o));
  const M = {
    asphalt: mat(C.asphalt, { roughness: 0.7 }), kerb: mat(C.kerb), dash: mat(C.dash, { emissive: C.dash, emissiveIntensity: 0.25 }),
    plot: mat(C.plot), lawn: mat(C.lawn), wall: mat(C.wall, { roughness: 0.7 }), wall2: mat(C.wall2), slab: mat(C.slab, { roughness: 0.6 }),
    wood: mat(C.wood, { roughness: 0.6 }), gold: mat(C.gold, { roughness: 0.35, metalness: 0.6, emissive: C.gold, emissiveIntensity: 0.12 }),
    door: mat(C.door, { roughness: 0.5 }), pave: mat(C.pave), trunk: mat(C.trunk), pole: mat(C.pole, { roughness: 0.5, metalness: 0.3 }),
    peg: mat(C.gold, { emissive: C.gold, emissiveIntensity: 0.55, roughness: 0.4 }),
    lamp: new THREE.MeshBasicMaterial({ color: C.lamp }),
    water: mat(C.water, { emissive: 0x1d7fa3, emissiveIntensity: 0.55, roughness: 0.15, metalness: 0.1 }),
    rail: new THREE.MeshStandardMaterial({ color: 0xbfd6e6, transparent: true, opacity: 0.28, roughness: 0.1 })
  };
  const leafM = C.leaf.map(c => mat(c, { flatShading: true }));
  const box = (w, h, d, m, shadow = true) => { const g = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); g.castShadow = shadow; g.receiveShadow = true; return g; };
  const anim = [];
  const add = (obj, t0, dur, kind, extra) => { anim.push(Object.assign({ obj, t0, dur, kind }, extra || {})); return obj; };

  // Ground that fades into the sky, so the street floats in the evening light
  const ground = new THREE.Mesh(new THREE.CircleGeometry(190, 64), new THREE.MeshStandardMaterial({ map: groundTexture(), transparent: true, depthWrite: false, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(10, 0, -6); ground.receiveShadow = true; ground.renderOrder = -1; scene.add(ground);

  // The street: asphalt, kerbs and a dashed centre line
  const road = box(230, 0.3, 9, M.asphalt, false); road.position.set(0, 0.15, 0); scene.add(road);
  [-5.4, 5.4].forEach(z => { const k = box(230, 0.42, 1.8, M.kerb, false); k.position.set(0, 0.21, z); scene.add(k); });
  for (let x = -112; x < 112; x += 7.5) { const d = box(3.4, 0.05, 0.35, M.dash, false); d.position.set(x, 0.33, 0); scene.add(d); }

  // Open plots: pads with a gold outline and corner pegs
  const lineM = new THREE.LineBasicMaterial({ color: C.gold, transparent: true, opacity: 0 });
  function plot(cx, cz, w, d, t0) {
    const g = new THREE.Group();
    const pad = box(w - 0.9, 0.22, d - 0.9, M.plot, false); pad.position.y = 0.11; g.add(pad);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w - 0.9, 0.01, d - 0.9)), lineM.clone());
    e.position.y = 0.25; g.add(e);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(s => { const p = box(0.42, 1, 0.42, M.peg, false); p.position.set(s[0] * (w - 0.9) / 2, 0.5, s[1] * (d - 0.9) / 2); g.add(p); });
    g.position.set(cx, 0, cz); scene.add(g);
    add(e, t0, 0.3, 'fade', { to: 0.75 });
    g.children.slice(2).forEach((p, i) => add(p, t0 + 0.04 * i, 0.22, 'pop'));
  }
  for (let i = 0; i < 13; i++) plot(-74 + i * 12 + 6, 14.2, 12, 15.5, 0.05 + i * 0.03);          // south side, facing the villas
  for (let i = 0; i < 5; i++) plot(-68 + i * 11.6 + 5.8, -16.2, 11.6, 19.5, 0.12 + i * 0.035);  // north side, beside the villas
  for (let i = 0; i < 2; i++) plot(57 + i * 12 + 6, -16.2, 12, 19.5, 0.3 + i * 0.04);

  function tree(x, z, s) {
    const g = new THREE.Group();
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.32 * s, 2.4 * s, 6), M.trunk); t.position.y = 1.2 * s; t.castShadow = true; g.add(t);
    const l = new THREE.Mesh(new THREE.IcosahedronGeometry(1.9 * s, 0), leafM[Math.floor(rnd() * 3)]); l.position.y = 3.4 * s; l.castShadow = true; l.receiveShadow = true; g.add(l);
    g.position.set(x, 0.3, z); g.rotation.y = rnd() * 6;
    return g;
  }

  // Villas: two floors, terrace, lit glass, a pool and a gated front yard
  const villas = [];
  function villa(x, t0) {
    const g = new THREE.Group(), glow = mat(C.glassBody, { emissive: C.glow, emissiveIntensity: 1.05, roughness: 0.3 });
    const lawn = box(16, 0.3, 19.4, M.lawn, false); lawn.position.set(0, 0.15, -9.7); g.add(lawn);
    const drive = box(4, 0.08, 8.4, M.pave, false); drive.position.set(-3.6, 0.34, -4.2); g.add(drive);
    // compound wall with a gold gate
    [[-8, -5.7], [-1.5, 8]].forEach(([a, b]) => { const w = box(b - a, 1.15, 0.4, M.wall2); w.position.set((a + b) / 2, 0.88, -0.4); g.add(w); });
    [-8, 8].forEach(sx => { const w = box(0.4, 0.95, 19, M.wall2); w.position.set(sx, 0.78, -9.9); g.add(w); });
    const gate = box(4.2, 0.95, 0.12, M.gold, false); gate.position.set(-3.6, 0.78, -0.4); g.add(gate);
    // ground floor
    const gf = box(13, 3.6, 9, M.wall); gf.position.set(-0.5, 0.3 + 1.8, -12.6); g.add(gf);
    const gl = box(6.8, 2.6, 0.14, glow, false); gl.position.set(1.9, 0.3 + 1.6, -8.05); g.add(gl);
    const dr = box(1.2, 2.5, 0.14, M.door, false); dr.position.set(-4.4, 0.3 + 1.25, -8.05); g.add(dr);
    const s1 = box(14.2, 0.42, 10.6, M.slab); s1.position.set(-0.5, 0.3 + 3.6 + 0.21, -12.3); g.add(s1);
    const f1 = box(14.2, 0.16, 0.1, M.gold, false); f1.position.set(-0.5, 0.3 + 3.6 + 0.08, -7.0); g.add(f1);
    // first floor, set back to leave a terrace
    const ff = box(9.4, 3.3, 7.2, M.wall); ff.position.set(1.3, 4.32 + 1.65, -13.6); g.add(ff);
    const ug = box(4.8, 2.2, 0.14, glow, false); ug.position.set(3, 4.32 + 1.55, -9.95); g.add(ug);
    for (let k = 0; k < 9; k++) { const sl = box(0.22, 3.1, 0.22, M.wood, false); sl.position.set(-3.1 + k * 0.42, 4.32 + 1.6, -9.9); g.add(sl); }
    const s2 = box(10.8, 0.46, 8.8, M.slab); s2.position.set(1.3, 4.32 + 3.3 + 0.23, -13.3); g.add(s2);
    const f2 = box(10.8, 0.18, 0.1, M.gold, false); f2.position.set(1.3, 4.32 + 3.3 + 0.1, -8.88); g.add(f2);
    const rl = box(13.6, 0.95, 0.08, M.rail, false); rl.position.set(-0.5, 4.32 + 0.48, -7.3); g.add(rl);
    const sideW = box(0.8, 3.3, 7.2, glow, false); sideW.position.set(6.02, 4.32 + 1.65, -13.6); sideW.scale.set(0.12, 0.66, 0.6); g.add(sideW);
    // pool in the front yard
    const coping = box(5.2, 0.34, 6.4, M.wall2, false); coping.position.set(4.3, 0.36, -4.1); g.add(coping);
    const water = box(4.4, 0.1, 5.6, M.water, false); water.position.set(4.3, 0.56, -4.1); g.add(water);
    const t = tree(-6, -18, 0.95); g.add(t);
    // warm spill from the windows onto the yard
    const spill = new THREE.PointLight(0xffb36b, 60, 22, 2); spill.position.set(1.8, 2.6, -5.5); g.add(spill);
    // an invisible box that catches taps and clicks anywhere on the villa plot
    const hit = new THREE.Mesh(new THREE.BoxGeometry(16, 10, 19.4), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(0, 5, -9.7); g.add(hit);
    // a soft gold halo under the plot when it is pointed at
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(22, 25), new THREE.MeshBasicMaterial({ map: glowT, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.rotation.x = -Math.PI / 2; halo.position.set(0, 0.4, -9.7); g.add(halo);
    g.position.set(x, 0, -6.4); scene.add(g);
    const v = { g, glow, hit, halo, top: new THREE.Vector3(x + 1.3, 10.6, -6.4 - 13.3), hot: 0, i: villas.length };
    hit.userData.villa = v; villas.push(v);
    add(g, t0, 0.42, 'rise');
    return v;
  }
  const glowT = glowTexture();
  [10, 28, 46].forEach((x, i) => villa(x, 0.3 + i * 0.12));

  // Street lamps with a warm halo, and trees along both kerbs
  const lamps = [];
  for (let x = -66; x <= 66; x += 22) {
    const g = new THREE.Group();
    const pole = box(0.28, 6.4, 0.28, M.pole); pole.position.y = 3.2; g.add(pole);
    const arm = box(0.2, 0.2, 1.8, M.pole); arm.position.set(0, 6.3, 0.8); g.add(arm);
    const bulb = box(0.7, 0.3, 0.9, M.lamp, false); bulb.position.set(0, 6.1, 1.5); g.add(bulb);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    sp.scale.set(7, 7, 1); sp.position.set(0, 6, 1.5); g.add(sp);
    g.position.set(x + 1, 0, -6.6); scene.add(g); lamps.push(sp);
    add(sp, 0.75 + (x + 66) / 132 * 0.15, 0.25, 'fadeS', { to: 0.85 });
  }
  [-40, 22].forEach(x => { const l = new THREE.PointLight(0xffc88a, 70, 26, 2); l.position.set(x + 1, 5.6, -5); scene.add(l); });
  for (let x = -70; x <= 70; x += 11) {
    if (x > 0 && x < 56) continue; // the villa frontage keeps its own planting
    scene.add(add(tree(x + 4 + rnd() * 2, 7.4, 0.62 + rnd() * 0.2), 0.45 + (x + 70) / 140 * 0.3, 0.3, 'tree'));
  }
  for (let x = -66; x <= 74; x += 13) scene.add(add(tree(x + rnd() * 3, -28.5 - rnd() * 3, 0.8 + rnd() * 0.3), 0.5 + (x + 66) / 140 * 0.3, 0.3, 'tree'));

  anim.forEach(a => { a.obj.userData.base = a.obj.scale.clone(); });
  function apply(s) {
    for (const a of anim) {
      const k = clamp((s - a.t0) / a.dur), o = a.obj, b = o.userData.base;
      o.visible = k > 0;
      if (!o.visible) continue;
      if (a.kind === 'fade') o.material.opacity = (a.to || 1) * k;
      else if (a.kind === 'fadeS') o.material.opacity = (a.to || 1) * k;
      else if (a.kind === 'pop') o.scale.y = b.y * Math.max(0.001, ease(k));
      else if (a.kind === 'rise') o.scale.y = Math.max(0.001, easeBack(k));
      else if (a.kind === 'tree') { const e = Math.max(0.001, easeBack(k)); o.scale.set(e, e, e); }
    }
  }

  // Camera: a three-quarter view of the villas; on wide screens the street sits right of the headline
  const target = new THREE.Vector3(24, 3, -12);
  let px = 0, py = 0, pX = 0, pY = 0;
  function place(t) {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1, aspect = w / h;
    const sway = Math.sin(t * 0.00011) * 2.2, portrait = aspect < 0.9;
    // on tall screens the camera swings round so the row of villas runs into the picture
    const az = ((portrait ? 50 : 28) + sway + px * 3) * Math.PI / 180, el = ((portrait ? 27 : 24) - py * 2) * Math.PI / 180;
    const dist = portrait ? 205 : aspect < 1.35 ? 150 : 128;
    camera.position.set(target.x + Math.sin(az) * Math.cos(el) * dist, target.y + Math.sin(el) * dist, target.z + Math.cos(az) * Math.cos(el) * dist);
    camera.lookAt(target);
    // shift the picture right (wide) or up (portrait) so the villas clear the copy
    const dx = portrait ? -0.02 * w : aspect < 1.35 ? 0.06 * w : 0.19 * w, dy = portrait ? 0.25 * h : aspect < 1.35 ? 0.16 * h : 0.06 * h;
    camera.setViewOffset(w, h, -dx, dy, w, h);
  }

  function size() {
    const r = host.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  size();

  // Play markers above each villa (real buttons; the first one is the keyboard stop)
  const spots = villas.map((v, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'h3d-spot' + (i === 1 ? ' lead' : '');
    b.innerHTML = '<span class="h3d-play" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l10.5-6.5z"/></svg></span><span class="h3d-lbl">Watch the villa</span>';
    if (i === 1) b.setAttribute('aria-label', 'Watch the villa walkthrough video');
    else { b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); }
    b.addEventListener('click', () => open(v));
    b.addEventListener('pointerenter', () => setHot(v)); b.addEventListener('pointerleave', () => setHot(null));
    b.addEventListener('focus', () => setHot(v)); b.addEventListener('blur', () => setHot(null));
    if (spotsLayer) spotsLayer.appendChild(b);
    return b;
  });
  const pv = new THREE.Vector3();
  function placeSpots() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    villas.forEach((v, i) => {
      pv.copy(v.top).project(camera);
      const x = (pv.x + 1) / 2 * w, y = (1 - pv.y) / 2 * h;
      const flip = x > w - 210; // keep the label on screen near the right edge
      spots[i].classList.toggle('flip', flip);
      spots[i].style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)' + (flip ? ' translateX(-100%)' : '');
    });
  }

  let hot = null;
  function setHot(v) {
    if (hot === v) return;
    hot = v; villas.forEach((u, i) => spots[i].classList.toggle('hot', u === v));
    canvas.style.cursor = v ? 'pointer' : '';
    kick();
  }
  function open(v) { host.dispatchEvent(new CustomEvent('sbe:villa', { bubbles: true, detail: { villa: v ? v.i : 0 } })); }

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hits = villas.map(v => v.hit);
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects(hits, false)[0];
    return h ? h.object.userData.villa : null;
  }
  const fine = window.matchMedia('(pointer: fine)').matches;
  let downAt = null;
  canvas.addEventListener('pointerdown', e => { downAt = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', e => {
    if (!downAt) return;
    const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y), quick = performance.now() - downAt.t < 600;
    downAt = null;
    if (moved < 10 && quick) { const v = pick(e); if (v) open(v); }
  });
  if (fine) {
    host.parentNode.addEventListener('pointermove', e => {
      const r = host.getBoundingClientRect();
      pX = (e.clientX - r.left) / r.width * 2 - 1; pY = (e.clientY - r.top) / r.height * 2 - 1;
      if (e.target === canvas) setHot(pick(e)); else if (!e.target.closest('.h3d-spot')) setHot(null);
      kick();
    });
    host.parentNode.addEventListener('pointerleave', () => { pX = pY = 0; setHot(null); kick(); });
  }

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const still = () => reduce || document.documentElement.classList.contains('motion-off');
  let build = still() ? 1 : 0, visible = false, raf = 0, last = 0, startT = 0;
  function frame(t) {
    raf = 0;
    const dt = Math.min(64, t - (last || t)); last = t;
    if (!startT) startT = t;
    build = still() ? 1 : clamp((t - startT) / 2400); // by the clock, so slow devices still finish on time
    px += (pX - px) * 0.05; py += (pY - py) * 0.05;
    villas.forEach(v => {
      const goal = v === hot ? 1 : 0;
      v.hot += (goal - v.hot) * (still() ? 1 : 0.15);
      v.glow.emissiveIntensity = 1.05 + v.hot * 0.9;
      v.halo.material.opacity = v.hot * 0.55;
    });
    apply(build);
    place(still() ? 0 : t);
    renderer.render(scene, camera);
    placeSpots();
    host.classList.add('ready');
    if (spotsLayer && build > 0.85) spotsLayer.classList.add('on');
    const busy = villas.some(v => Math.abs((v === hot ? 1 : 0) - v.hot) > 0.01);
    if (visible && (!still() || busy)) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) kick(); }, { rootMargin: '80px 0px' }).observe(host);
  window.addEventListener('resize', () => { size(); kick(); });
  window.addEventListener('sbe:motion', () => kick());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
  kick();
  return {
    renderer, scene, camera, villas,
    render: () => { apply(1); build = 1; place(0); renderer.render(scene, camera); placeSpots(); }
  };
}
