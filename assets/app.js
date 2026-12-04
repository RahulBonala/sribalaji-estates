/* Sri Balaji Estates — site interactions */
(function () {
  'use strict';
  var doc = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* Toast ---------------------------------------------------------------- */
  var toastEl;
  window.SBEtoast = function (msg) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastEl._t); toastEl._t = setTimeout(function () { toastEl.classList.remove('show'); }, 2600);
  };

  /* Header, progress bar, floating concierge ----------------------------- */
  var header = $('.site-header'), bar = $('.progress'), fab = $('.fab');
  var lastY = window.scrollY, ticking = false;
  function onScroll() {
    var y = window.scrollY, max = doc.scrollHeight - window.innerHeight;
    if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0) + ')';
    if (header) {
      var sc = y > 40;
      if (sc !== header._sc) { header._sc = sc; header.classList.toggle('scrolled', sc); }
    }
    if (fab) fab.classList.toggle('show', y > 500);
    parallax(); rails(); steppers();
    lastY = y; ticking = false;
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener('resize', onScroll);

  /* Mobile drawer -------------------------------------------------------- */
  var burger = $('.burger'), drawer = $('.drawer');
  function setNav(open) {
    document.body.classList.toggle('nav-open', open);
    document.body.classList.toggle('locked', open);
    if (burger) { burger.setAttribute('aria-expanded', open); burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); }
    if (drawer) drawer.setAttribute('aria-hidden', !open);
  }
  if (burger) burger.addEventListener('click', function () { setNav(!document.body.classList.contains('nav-open')); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setNav(false); });
  $$('.drawer a').forEach(function (a) { a.addEventListener('click', function () { setNav(false); }); });
  window.addEventListener('resize', function () { if (window.innerWidth > 1024) setNav(false); });

  /* Split headline words ------------------------------------------------- */
  $$('.split-words').forEach(function (el) {
    var i = 0;
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            var w = document.createElement('span'); w.className = 'w';
            var inner = document.createElement('span'); inner.textContent = part; inner.style.setProperty('--i', i++);
            w.appendChild(inner); frag.appendChild(w);
          });
          n.parentNode.replaceChild(frag, n);
        } else if (n.nodeType === 1) walk(n);
      });
    })(el);
  });

  /* Reveal on scroll ----------------------------------------------------- */
  var revealEls = $$('[data-reveal], .split-words');
  $$('[data-stagger]').forEach(function (group) {
    $$('[data-reveal]', group).forEach(function (el, idx) { el.style.setProperty('--d', (idx * 0.09) + 's'); });
  });
  if (reduce || !('IntersectionObserver' in window)) {
    revealEls.forEach(function (el) { el.classList.add('in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.01 });
    revealEls.forEach(function (el) { io.observe(el); });
  }

  /* Parallax -------------------------------------------------------------- */
  var pEls = reduce ? [] : $$('[data-parallax]');
  function parallax() {
    var vh = window.innerHeight;
    pEls.forEach(function (el) {
      var r = el.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      var speed = parseFloat(el.getAttribute('data-parallax')) || 0.1;
      el.style.transform = 'translate3d(0,' + Math.round(-r.top * speed) + 'px,0)';
    });
  }

  /* Scroll-linked process rail ------------------------------------------ */
  var railGroups = $$('.steps');
  function rails() {
    var vh = window.innerHeight;
    railGroups.forEach(function (g) {
      var r = g.getBoundingClientRect();
      var p = Math.min(1, Math.max(0, (vh * 0.6 - r.top) / r.height));
      g.style.setProperty('--p', p.toFixed(3));
      $$('.step', g).forEach(function (s) { s.classList.toggle('on', s.getBoundingClientRect().top < vh * 0.6); });
    });
  }

  /* Filters --------------------------------------------------------------- */
  $$('[data-filter-group]').forEach(function (group) {
    var target = $(group.getAttribute('data-filter-group'));
    $$('.filter', group).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var f = btn.getAttribute('data-filter');
        $$('.filter', group).forEach(function (b) { b.setAttribute('aria-pressed', b === btn); });
        $$('[data-cat]', target).forEach(function (it) {
          var show = f === 'all' || it.getAttribute('data-cat').split(' ').indexOf(f) > -1;
          it.classList.toggle('is-hidden', !show);
          if (show) { it.classList.remove('in'); requestAnimationFrame(function () { requestAnimationFrame(function () { it.classList.add('in'); }); }); }
        });
      });
    });
  });

  /* Article table of contents -------------------------------------------- */
  var tocLinks = $$('.toc a[href^="#"]');
  if (tocLinks.length && 'IntersectionObserver' in window) {
    var tio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) tocLinks.forEach(function (a) { a.classList.toggle('active', a.getAttribute('href') === '#' + en.target.id); });
      });
    }, { rootMargin: '-20% 0px -70% 0px' });
    tocLinks.forEach(function (a) { var t = document.getElementById(a.getAttribute('href').slice(1)); if (t) tio.observe(t); });
  }

  /* Contact form ---------------------------------------------------------- */
  var form = $('#enquiry-form');
  if (form) {
    var params = new URLSearchParams(location.search);
    var pre = params.get('interest');
    if (pre && form.interest) { Array.prototype.forEach.call(form.interest.options, function (o) { if (o.value === pre) form.interest.value = pre; }); }
    try {
      var brief = JSON.parse(sessionStorage.getItem('sbe-brief') || 'null');
      if (brief && params.get('from') === 'concierge') {
        if (brief.name) form.name.value = brief.name;
        if (brief.phone) form.phone.value = brief.phone;
        if (brief.interest) form.interest.value = brief.interest;
        if (brief.message) form.message.value = brief.message;
        var note = $('#prefill-note'); if (note) note.hidden = false;
      }
    } catch (e) { /* storage unavailable */ }

    function check(field) {
      var wrap = field.closest('.field'), ok = true, v = field.value.trim();
      if (field.name === 'name') ok = v.length >= 2;
      if (field.name === 'phone') ok = /^[+]?[\d\s-]{10,15}$/.test(v) && v.replace(/\D/g, '').length >= 10;
      if (field.name === 'email') ok = !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
      if (wrap) wrap.classList.toggle('invalid', !ok);
      field.setAttribute('aria-invalid', !ok);
      return ok;
    }
    ['name', 'phone', 'email'].forEach(function (n) { form[n].addEventListener('blur', function () { check(form[n]); }); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = ['name', 'phone', 'email'].map(function (n) { return check(form[n]); }).every(Boolean);
      if (!ok) { var bad = $('.field.invalid input', form); if (bad) bad.focus(); return; }
      var d = new FormData(form);
      var body = 'Name: ' + d.get('name') + '\nPhone: ' + d.get('phone') + (d.get('email') ? '\nEmail: ' + d.get('email') : '') +
        '\nInterested in: ' + d.get('interest') + (d.get('contact') ? '\nPreferred contact: ' + d.get('contact') : '') + '\n\n' + (d.get('message') || '');
      var href = 'mailto:info@sribalajiestates.com?subject=' + encodeURIComponent('Property enquiry — ' + d.get('interest')) + '&body=' + encodeURIComponent(body);
      form.hidden = true;
      var s = $('#form-success'); s.classList.add('show'); $('#mail-link', s).href = href; s.focus();
      window.location.href = href;
    });
  }

  /* Copy buttons ---------------------------------------------------------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-copy]'); if (!b) return;
    var t = b.getAttribute('data-copy');
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { window.SBEtoast('Copied: ' + t); }, function () { window.SBEtoast(t); });
  });

  /* Scroll steppers ------------------------------------------------------
     Large screens: the section pins and each wheel/trackpad gesture advances
     exactly one step (scroll position stays in sync, so keyboard, scrollbar
     and back-scrolling all work). Small screens and reduced motion: normal
     scrolling, each item checks off as it reaches the middle of the screen. */
  var stepperEls = $$('[data-stepper]');
  var SM = [];
  stepperEls.forEach(function (sec) {
    var items = $$('.stepper-list > li', sec);
    SM.push({ sec: sec, track: $('.pin-track', sec), items: items, states: items.length + 1, cur: -1,
      num: $('[data-step-num]', sec), meter: $('.step-count .meter i', sec) });
  });
  var pinMode = false;
  function canPin() {
    return !reduce && window.innerWidth > 1024 && window.innerHeight >= 680 && window.matchMedia('(pointer: fine)').matches;
  }
  function stepLen() { return Math.round(window.innerHeight * 0.55); }
  function layoutSteppers() {
    pinMode = canPin();
    SM.forEach(function (m) {
      m.sec.classList.toggle('pinned', pinMode);
      m.track.style.height = pinMode ? (window.innerHeight + (m.states - 1) * stepLen()) + 'px' : '';
    });
  }
  function secTop(m) { return m.track.getBoundingClientRect().top + window.scrollY; }
  function setState(m, k) {
    if (k === m.cur) return;
    m.cur = k;
    m.items.forEach(function (li, i) {
      li.classList.toggle('done', i < k);
      li.classList.toggle('active', i === k);
      if (i === k) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
    var shown = Math.min(k + 1, m.items.length);
    if (m.num) m.num.textContent = (shown < 10 ? '0' : '') + shown;
    if (m.meter) m.meter.style.width = (shown / m.items.length * 100) + '%';
  }
  var wheelLock = false, quietT, minUntil = 0, lastWheel = 0, lastInside = false;
  function steppers() {
    if (wheelLock) return;
    var vh = window.innerHeight;
    SM.forEach(function (m) {
      if (pinMode) {
        var k = Math.round((window.scrollY - secTop(m)) / stepLen());
        setState(m, Math.max(0, Math.min(m.states - 1, k)));
      } else {
        // count items whose top has passed 62% of the viewport
        var n = 0, last = m.items[m.items.length - 1];
        m.items.forEach(function (li) { if (li.getBoundingClientRect().top < vh * 0.62) n++; });
        var k = Math.max(0, n - 1);
        if (last.getBoundingClientRect().bottom < vh * 0.45) k = m.states - 1; // all done once the list has passed
        setState(m, k);
      }
    });
  }
  function release() {
    clearTimeout(quietT);
    quietT = setTimeout(function () {
      var wait = minUntil - Date.now();
      if (wait > 0) quietT = setTimeout(function () { wheelLock = false; }, wait); else wheelLock = false;
    }, 180);
  }
  window.addEventListener('wheel', function (e) {
    if (!pinMode || !SM.length || e.ctrlKey) return;
    var y = window.scrollY, dir = e.deltaY > 0 ? 1 : e.deltaY < 0 ? -1 : 0;
    if (!dir) return;
    var now = Date.now(), sameGesture = now - lastWheel < 200;
    lastWheel = now;
    for (var i = 0; i < SM.length; i++) {
      var m = SM[i], top = secTop(m), end = top + (m.states - 1) * stepLen();
      if (y < top - 2 || y > end + 2) continue;
      var entering = sameGesture && !lastInside;
      lastInside = true;
      if (wheelLock) { e.preventDefault(); release(); return; }
      var pos = (y - top) / stepLen(), next;
      if (entering) next = dir > 0 ? 0 : m.states - 1; // a gesture that carries you in lands on the first (or last) step
      else next = Math.abs(pos - Math.round(pos)) < 0.02 ? Math.round(pos) + dir : (dir > 0 ? Math.ceil(pos) : Math.floor(pos));
      if (next < 0 || next > m.states - 1) return; // leave the section naturally
      e.preventDefault();
      wheelLock = true; minUntil = Date.now() + 650;
      setState(m, next);
      window.scrollTo({ top: top + next * stepLen(), behavior: 'smooth' });
      release();
      return;
    }
    lastInside = false;
  }, { passive: false });
  layoutSteppers();
  window.addEventListener('resize', function () { layoutSteppers(); steppers(); });
  $$('.stepper-list > li', document).forEach(function (li) {
    li.addEventListener('click', function () {
      var m = SM.filter(function (x) { return x.items.indexOf(li) > -1; })[0];
      if (!m) return;
      var k = m.items.indexOf(li);
      if (pinMode) window.scrollTo({ top: secTop(m) + k * stepLen(), behavior: 'smooth' }); else setState(m, k);
    });
  });

  /* Villa walkthrough reel ----------------------------------------------- */
  $$('[data-reel]').forEach(function (wrap) {
    var v = $('video', wrap), playB = $('[data-play]', wrap), muteB = $('[data-mute]', wrap), track = $('.track', wrap), fill = $('.track i', wrap);
    var chapters = $$('[data-seek]', wrap.closest('section') || document);
    var ICON = { play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>', pause: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>',
      off: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4zM23 9l-6 6M17 9l6 6"/></svg>', on: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>' };
    var loaded = false, userPaused = false;
    function load() { if (loaded) return; loaded = true; v.src = v.getAttribute('data-src'); v.load(); }
    function ui() {
      playB.innerHTML = v.paused ? ICON.play : ICON.pause; playB.setAttribute('aria-label', v.paused ? 'Play video' : 'Pause video');
      muteB.innerHTML = v.muted ? ICON.off : ICON.on; muteB.setAttribute('aria-label', v.muted ? 'Turn sound on' : 'Turn sound off');
    }
    playB.addEventListener('click', function () { load(); if (v.paused) { userPaused = false; v.play(); } else { userPaused = true; v.pause(); } });
    muteB.addEventListener('click', function () { load(); v.muted = !v.muted; if (!v.muted && v.paused) v.play(); ui(); });
    v.addEventListener('play', ui); v.addEventListener('pause', ui);
    v.addEventListener('timeupdate', function () {
      if (v.duration) fill.style.width = (v.currentTime / v.duration * 100) + '%';
      var t = v.currentTime, on = null;
      chapters.forEach(function (c) { if (t + 0.05 >= parseFloat(c.getAttribute('data-seek'))) on = c; });
      chapters.forEach(function (c) { c.classList.toggle('on', c === on); });
    });
    track.addEventListener('click', function (e) { load(); var r = track.getBoundingClientRect(); var go = function () { v.currentTime = (e.clientX - r.left) / r.width * v.duration; }; if (v.duration) go(); else v.addEventListener('loadedmetadata', go, { once: true }); });
    chapters.forEach(function (c) {
      c.addEventListener('click', function () {
        load(); var t = parseFloat(c.getAttribute('data-seek'));
        var go = function () { v.currentTime = t; userPaused = false; v.play(); };
        if (v.readyState >= 1) go(); else v.addEventListener('loadedmetadata', go, { once: true });
      });
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) {
        en.forEach(function (x) {
          if (x.isIntersecting) { load(); if (!reduce && !userPaused && !doc.classList.contains('motion-off')) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); } }
          else if (!v.paused) v.pause();
        });
      }, { threshold: 0.35, rootMargin: '200px 0px 0px 0px' }).observe(wrap);
    } else load();
    ui();
  });

  /* Pause motion (WCAG 2.2.2) ------------------------------------------- */
  function motionOff() { return doc.classList.contains('motion-off'); }
  function syncMotion() {
    $$('[data-motion-toggle]').forEach(function (b) {
      b.setAttribute('aria-pressed', motionOff());
      var l = $('.ml', b); if (l) l.textContent = motionOff() ? 'Play motion' : 'Pause motion';
    });
    if (motionOff()) $$('[data-reel] video').forEach(function (v) { if (!v.paused) v.pause(); });
  }
  $$('[data-motion-toggle]').forEach(function (b) {
    b.addEventListener('click', function () {
      doc.classList.toggle('motion-off');
      try { localStorage.setItem('sbe-motion', motionOff() ? 'off' : 'on'); } catch (e) { /* ignore */ }
      syncMotion();
      document.dispatchEvent(new CustomEvent('sbe:motion'));
      window.SBEtoast(motionOff() ? 'Motion paused across the site' : 'Motion resumed');
    });
  });
  syncMotion();

  $$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
  onScroll();
})();
