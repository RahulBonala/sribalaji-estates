/* Sri Balaji Estates — animated brand mark
   One continuous timeline that combines the two reference animations:
     name → gold lines → house emblem → full lockup (house + name)
     → back to emblem → lines → name, and around again.
   Usage:  <div data-brandmark="loop|intro" data-tone="light|dark"></div>
     loop  : runs continuously while on screen (honours the Pause motion control)
     intro : plays once when first seen and settles on the full lockup
   Reduced motion / paused: renders the finished lockup, no movement. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var TONES = {
    light: { text: '#0e1320', line: '#9a7533' },
    dark: { text: '#f5f1e8', line: '#cfa862' }
  };
  // House emblem (centred on x = 320) — from the reference animation
  var HOUSE = {
    roofL: [275, 114, 320, 76], roofR: [320, 76, 365, 114], spire: [320, 62, 320, 76],
    wallL: [286, 105, 286, 150], wallR: [354, 105, 354, 150], base: [286, 150, 354, 150],
    doorT: [303, 120, 337, 120], doorL: [303, 120, 303, 150], doorR: [337, 120, 337, 150]
  };
  // Lines that sit over the words (x is re-mapped to the measured name width)
  var WORDS = {
    roofL: [176, 74, 316, 74], roofR: [324, 74, 464, 74], spire: [320, 74, 320, 90],
    wallL: [196, 76, 196, 108], wallR: [444, 76, 444, 108], base: [176, 110, 464, 110],
    doorT: [236, 124, 404, 124], doorL: [236, 124, 236, 142], doorR: [404, 124, 404, 142]
  };
  // Foundation and walls first, the spire crowns last
  var STAGGER = { base: 0, wallL: .07, wallR: .07, roofL: .16, roofR: .16, doorT: .25, doorL: .28, doorR: .28, spire: .38 };
  var KEYS = Object.keys(HOUSE);

  // Timeline (ms)
  var T = { hold0: 900, fold: 1000, build: 1500, settle: 450, glide: 1150, hold1: 2600, back: 1000, unfold: 1300, hold2: 500 };
  var marks = [], acc = 0, P = {};
  ['hold0', 'fold', 'build', 'settle', 'glide', 'hold1', 'back', 'unfold', 'hold2'].forEach(function (k) { P[k] = [acc, acc + T[k]]; acc += T[k]; });
  var CYCLE = acc, INTRO_END = P.glide[1];

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, f) { return a + (b - a) * f; }
  function ease(x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function easeOut(x) { return 1 - Math.pow(1 - x, 3); }
  function prog(t, ph) { return clamp((t - P[ph][0]) / (P[ph][1] - P[ph][0]), 0, 1); }
  function mid(c) { var mx = (c[0] + c[2]) / 2, my = (c[1] + c[3]) / 2; return [mx, my, mx, my]; }
  function mix(a, b, f) { return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f), lerp(a[3], b[3], f)]; }
  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(e);
    return e;
  }

  function build(host) {
    var tone = TONES[host.getAttribute('data-tone')] || TONES.dark;
    var uid = 'bm' + Math.random().toString(36).slice(2, 8);
    var svg = el('svg', { viewBox: '0 0 640 220', role: 'img', 'aria-label': 'Sri Balaji Estates', focusable: 'false' });
    var defs = el('defs', {}, svg);
    var clip = el('clipPath', { id: uid }, defs);
    var clipRect = el('rect', { x: 0, y: 40, width: 0, height: 140 }, clip);

    var name = el('g', {}, svg);
    var n1 = el('text', { x: 320, y: 104, 'text-anchor': 'middle', fill: tone.text, 'font-family': 'Fraunces, Georgia, serif', 'font-size': 40, 'font-weight': 500, 'letter-spacing': 2.5 }, name);
    var n2 = el('text', { x: 320, y: 138, 'text-anchor': 'middle', fill: tone.text, 'font-family': 'Inter, system-ui, sans-serif', 'font-size': 15, 'font-weight': 600, 'letter-spacing': 10 }, name);
    n1.textContent = 'SRI BALAJI'; n2.textContent = 'ESTATES';

    var lockWrap = el('g', { 'clip-path': 'url(#' + uid + ')' }, svg);
    var lock = el('g', {}, lockWrap);
    var l1 = el('text', { x: 0, y: 103, fill: tone.text, 'font-family': 'Fraunces, Georgia, serif', 'font-size': 37, 'font-weight': 500, 'letter-spacing': 2 }, lock);
    var l2 = el('text', { x: 0, y: 134, fill: tone.text, 'font-family': 'Inter, system-ui, sans-serif', 'font-size': 14, 'font-weight': 600, 'letter-spacing': 9.2 }, lock);
    l1.textContent = 'SRI BALAJI'; l2.textContent = 'ESTATES';

    var beams = el('g', {}, svg), lines = {};
    KEYS.forEach(function (k) { lines[k] = el('line', { stroke: tone.line, 'stroke-width': 5, 'stroke-linecap': 'square', fill: 'none' }, beams); });
    var dot = el('circle', { cx: 320, cy: 106, r: 0, fill: tone.line }, beams);
    host.appendChild(svg);

    var m = { host: host, mode: host.getAttribute('data-brandmark') || 'loop', svg: svg, name: name, lock: lock, clipRect: clipRect, beams: beams, lines: lines, dot: dot, words: WORDS, t: 0, running: false, done: false };

    function measure() {
      // Re-map the word lines to the real name width and centre the final lockup
      var w = Math.max(n1.getComputedTextLength(), n2.getComputedTextLength() - 10);
      var a = 320 - w / 2, b = 320 + w / 2, words = {};
      KEYS.forEach(function (k) {
        var c = WORDS[k];
        var fx = function (x) { return a + (x - 176) / 288 * (b - a); };
        words[k] = [fx(c[0]), c[1], fx(c[2]), c[3]];
      });
      m.words = words;
      var tw = Math.max(l1.getComputedTextLength(), l2.getComputedTextLength() - 9);
      var gap = 34, total = 90 + gap + tw, left = 320 - total / 2;
      m.shift = (left + 45) - 320;
      m.textX = left + 90 + gap;
      l1.setAttribute('x', m.textX); l2.setAttribute('x', m.textX + 1);
      clipRect.setAttribute('x', m.textX - 6);
      m.clipW = tw + 24;
    }
    measure();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measure(); render(m, m.t); });
    return m;
  }

  function setLine(m, k, c, op, sw) {
    var e = m.lines[k];
    e.setAttribute('x1', c[0].toFixed(2)); e.setAttribute('y1', c[1].toFixed(2));
    e.setAttribute('x2', c[2].toFixed(2)); e.setAttribute('y2', c[3].toFixed(2));
    e.setAttribute('opacity', op.toFixed(3)); e.setAttribute('stroke-width', sw.toFixed(2));
  }
  function setName(m, op, sy) {
    m.name.setAttribute('opacity', op.toFixed(3));
    m.name.setAttribute('transform', 'translate(0,' + (110 * (1 - sy)).toFixed(2) + ') scale(1,' + sy.toFixed(4) + ')');
  }
  function setLock(m, reveal, house) {
    m.clipRect.setAttribute('width', (m.clipW * reveal).toFixed(2));
    m.lock.setAttribute('transform', 'translate(' + (-26 * (1 - reveal)).toFixed(2) + ',0)');
    m.beams.setAttribute('transform', 'translate(' + (m.shift * house).toFixed(2) + ',0)');
  }

  function render(m, t) {
    var W = m.words;
    if (t < P.fold[0]) {                                   // hold: the name
      setName(m, 1, 1); setLock(m, 0, 0);
      KEYS.forEach(function (k) { setLine(m, k, mid(W[k]), 0, 2); });
      m.dot.setAttribute('r', 0);
    } else if (t < P.build[0]) {                           // fold: name compresses into drawn lines
      var p = ease(prog(t, 'fold'));
      setName(m, clamp(1 - p * 1.5, 0, 1), lerp(1, .2, p)); setLock(m, 0, 0);
      var draw = easeOut(clamp((p - .1) / .8, 0, 1));
      KEYS.forEach(function (k) { setLine(m, k, mix(mid(W[k]), W[k], draw), clamp((p - .05) / .5, 0, 1), lerp(2, 4.5, p)); });
      m.dot.setAttribute('cy', 132); m.dot.setAttribute('r', (p * 3.5).toFixed(2)); m.dot.setAttribute('opacity', clamp(p * 2 - .4, 0, 1));
    } else if (t < P.glide[0]) {                           // build + settle: lines assemble the house
      setName(m, 0, .2); setLock(m, 0, 0);
      var raw = prog(t, 'build');
      KEYS.forEach(function (k) {
        var s = STAGGER[k], f = ease(clamp((raw - s) / (1 - s), 0, 1));
        setLine(m, k, mix(W[k], HOUSE[k], f), 1, lerp(4.5, 5, f));
      });
      var dp = easeOut(clamp((raw - .4) / .6, 0, 1)), pulse = Math.sin(prog(t, 'settle') * Math.PI);
      m.dot.setAttribute('cy', lerp(132, 106, dp).toFixed(2)); m.dot.setAttribute('r', (lerp(3.5, 5.5, dp) + pulse * .9).toFixed(2)); m.dot.setAttribute('opacity', 1);
    } else if (t < P.back[0]) {                            // glide: house moves aside, name wipes in → lockup
      setName(m, 0, .2);
      var g = prog(t, 'glide');
      setLock(m, ease(clamp((g - .22) / .78, 0, 1)), ease(clamp(g / .8, 0, 1)));
      KEYS.forEach(function (k) { setLine(m, k, HOUSE[k], 1, 5); });
      m.dot.setAttribute('cy', 106); m.dot.setAttribute('r', 5.5); m.dot.setAttribute('opacity', 1);
    } else if (t < P.unfold[0]) {                          // back: name wipes into the house, house returns to centre
      setName(m, 0, .2);
      var bk = prog(t, 'back');
      setLock(m, 1 - ease(clamp(bk / .75, 0, 1)), 1 - ease(clamp((bk - .2) / .8, 0, 1)));
      KEYS.forEach(function (k) { setLine(m, k, HOUSE[k], 1, 5); });
      m.dot.setAttribute('cy', 106); m.dot.setAttribute('r', 5.5); m.dot.setAttribute('opacity', 1);
    } else {                                               // unfold: house → lines → the name returns
      setLock(m, 0, 0);
      var u = prog(t, 'unfold');
      var spread = ease(clamp(u / .55, 0, 1)), shrink = ease(clamp((u - .5) / .5, 0, 1));
      KEYS.forEach(function (k) {
        var c = mix(HOUSE[k], W[k], spread);
        setLine(m, k, mix(c, mid(W[k]), shrink), 1 - shrink, lerp(5, 2.2, spread));
      });
      m.dot.setAttribute('cy', lerp(106, 132, spread).toFixed(2)); m.dot.setAttribute('r', lerp(5.5, 0, spread).toFixed(2)); m.dot.setAttribute('opacity', 1 - shrink);
      var rv = easeOut(clamp((u - .42) / .58, 0, 1));
      setName(m, rv, lerp(.25, 1, rv));
    }
  }

  function staticEnd(m) { m.t = INTRO_END; render(m, INTRO_END); }
  function paused() { return reduce || document.documentElement.classList.contains('motion-off'); }

  var last = null;
  function frame(now) {
    var dt = last === null ? 0 : Math.min(64, now - last); last = now;
    var any = false;
    marks.forEach(function (m) {
      if (!m.running || m.done) return;
      if (paused()) { if (m.mode === 'intro') { staticEnd(m); m.done = true; } return; }
      any = true;
      m.t += dt;
      if (m.mode === 'intro' && m.t >= INTRO_END) { m.t = INTRO_END; m.done = true; }
      if (m.mode === 'loop') m.t %= CYCLE;
      render(m, m.t);
    });
    if (any) requestAnimationFrame(frame); else last = null, loopOn = false;
  }
  var loopOn = false;
  function kick() { if (!loopOn) { loopOn = true; last = null; requestAnimationFrame(frame); } }

  function init() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-brandmark]'), function (host) {
      var m = build(host);
      marks.push(m);
      if (paused()) staticEnd(m); else render(m, 0);
      var replay = host.parentElement && host.parentElement.querySelector('[data-brandmark-replay]');
      if (replay) replay.addEventListener('click', function () { m.t = 0; m.done = false; m.running = true; if (!paused()) kick(); else staticEnd(m); });
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (en) {
          en.forEach(function (x) { m.running = x.isIntersecting; if (m.running) kick(); });
        }, { threshold: .35 }).observe(host);
      } else { m.running = true; kick(); }
    });
  }
  // Pause motion toggle (global): freeze loops in place, resume where they left off
  document.addEventListener('sbe:motion', function () {
    marks.forEach(function (m) { if (paused() && m.mode === 'intro' && !m.done) { staticEnd(m); m.done = true; } });
    if (!paused()) kick();
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
