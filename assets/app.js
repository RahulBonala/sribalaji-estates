/* Sri Balaji Estates: site interactions */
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

  /* Header and floating concierge ----------------------------- */
  var header = $('.site-header'), fab = $('.fab');
  var lastY = window.scrollY, ticking = false;
  function onScroll() {
    var y = window.scrollY, max = doc.scrollHeight - window.innerHeight;
    if (header) {
      var sc = y > 40;
      if (sc !== header._sc) { header._sc = sc; header.classList.toggle('scrolled', sc); }
    }
    if (fab) fab.classList.toggle('show', y > 500);
    parallax(); rails(); rails2();
    lastY = y; ticking = false;
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener('resize', onScroll);
  window.addEventListener('sbe:motion', function () { requestAnimationFrame(onScroll); });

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
      var href = 'mailto:info@sribalajiestates.com?subject=' + encodeURIComponent('Property enquiry: ' + d.get('interest')) + '&body=' + encodeURIComponent(body);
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

  /* How-we-help path: a line runs from step to step and draws as the section scrolls past */
  var rail = $('[data-rail]'), railItems = rail ? $$('.hw > li', rail) : [];
  var railSvg = rail && $('.hw-path', rail), railTrack = rail && $('.hw-track', rail), railFill = rail && $('.hw-fill', rail), railPts = [];
  function railPath() {
    if (!railSvg || !railItems.length) return;
    var r = rail.getBoundingClientRect();
    railPts = railItems.map(function (li) { var n = $('.hw-node', li).getBoundingClientRect(); return [n.left + n.width / 2 - r.left, n.top + n.height / 2 - r.top]; });
    var d = 'M' + railPts[0][0].toFixed(1) + ' ' + railPts[0][1].toFixed(1);
    for (var i = 1; i < railPts.length; i++) {
      var a0 = railPts[i - 1], b0 = railPts[i];
      if (Math.abs(b0[0] - a0[0]) < 4) d += ' L' + b0[0].toFixed(1) + ' ' + b0[1].toFixed(1);
      else { var cx = b0[0] - 70; d += ' C' + cx.toFixed(1) + ' ' + a0[1].toFixed(1) + ' ' + cx.toFixed(1) + ' ' + b0[1].toFixed(1) + ' ' + b0[0].toFixed(1) + ' ' + b0[1].toFixed(1); }
    }
    railSvg.setAttribute('viewBox', '0 0 ' + r.width.toFixed(1) + ' ' + r.height.toFixed(1));
    railTrack.setAttribute('d', d); railFill.setAttribute('d', d);
  }
  function rails2() {
    if (!rail || !railPts.length) return;
    var r = rail.getBoundingClientRect(), vh = window.innerHeight, n = railItems.length, p;
    if (window.innerWidth <= 860) {
      // one column: the line follows a reading line about two thirds down the screen
      p = (vh * 0.66 - r.top - railPts[0][1]) / Math.max(1, railPts[n - 1][1] - railPts[0][1]);
    } else p = (vh * 0.86 - r.top) / Math.max(300, r.height * 0.75);
    p = Math.max(0, Math.min(1, p));
    if (reduce || doc.classList.contains('motion-off')) p = r.top < vh ? 1 : 0;
    railFill.style.strokeDashoffset = (1 - p).toFixed(4);
    railItems.forEach(function (li, i) { li.classList.toggle('lit', p > 0.001 && p >= i / (n - 1) - 0.002); });
  }
  if (rail) {
    railPath();
    window.addEventListener('resize', function () { railPath(); rails2(); });
    window.addEventListener('load', function () { railPath(); rails2(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { railPath(); rails2(); });
  }

  /* Concierge steps: the cards stack with CSS sticky; this tracks the active step,
     dims the covered cards and makes the side list jump to a card */
  $$('[data-stack]').forEach(function (st) {
    var cards = $$('.stk-card', st), links = $$('.stk-nav a', st), nav = $('.stk-nav ol', st), tops = [], adv = [], peek = 0, ticking = false;
    function measure() {
      tops = cards.map(function (c) { return parseFloat(getComputedStyle(c).top) || 0; });
      peek = cards.length > 1 ? tops[1] - tops[0] : 0;
      // equal card bodies keep the stack tidy; on phones the tallest card sets the height
      st.style.removeProperty('--body-h');
      if (window.innerWidth <= 760) st.style.setProperty('--body-h', Math.max.apply(null, cards.map(function (c) { return $('.stk-body', c).offsetHeight; })) + 'px');
      // distance from one card's natural top to the next one's
      adv = cards.map(function (c, i) { var nx = cards[i + 1]; return c.offsetHeight + (nx ? parseFloat(getComputedStyle(nx).marginTop) || 0 : 0); });
    }
    function update() {
      ticking = false;
      var active = 0, rs = cards.map(function (c) { return c.getBoundingClientRect(); });
      cards.forEach(function (c, i) {
        if (rs[i].top <= tops[i] + 2) active = i;
        var cover = 0;
        if (i < cards.length - 1) {
          cover = Math.min(1, Math.max(0, (rs[i].top + adv[i] - rs[i + 1].top) / Math.max(1, adv[i] - peek)));
        }
        c.style.setProperty('--cover', cover.toFixed(3));
      });
      links.forEach(function (a, i) {
        a.classList.toggle('on', i === active);
        a.parentNode.classList.toggle('cur', i === active);
        a.parentNode.classList.toggle('done', i < active);
        if (i === active) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
      });
      // the rail beside the steps fills as the cards stack
      if (nav && cards.length > 1) {
        var part = active < cards.length - 1 ? parseFloat(cards[active].style.getPropertyValue('--cover')) || 0 : 0;
        nav.style.setProperty('--sp', Math.min(1, (active + part) / (cards.length - 1)).toFixed(3));
      }
    }
    function req() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
    links.forEach(function (a, i) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        // natural (un-stuck) position of card i = list top + heights of the cards before it
        var y = cards[0].parentNode.getBoundingClientRect().top + window.pageYOffset;
        for (var k = 0; k < i; k++) y += adv[k];
        window.scrollTo({ top: y - tops[i] + 1, behavior: reduce ? 'auto' : 'smooth' });
      });
    });
    measure(); update();
    window.addEventListener('scroll', req, { passive: true });
    window.addEventListener('resize', function () { measure(); req(); });
  });

  /* 3D line logo: landing intro and footer (falls back to the 2D brand mark) */
  var b3ds = $$('[data-brand3d]');
  var hasGL = (function () { try { var c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } })();
  var fail3d = function (el) { el.classList.add('b3d-fail'); };
  if (b3ds.length && !reduce && hasGL && 'IntersectionObserver' in window) {
    var appSrc2 = ($('script[src*="assets/app.js"]') || {}).src || location.href;
    window.SBEB3DS = [];
    b3ds.forEach(function (host) {
      var iob = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        iob.disconnect();
        import(new URL('brand3d.js', appSrc2).href).then(function (m) {
          var api = m.mount(host);
          if (!api) return fail3d(host);
          window.SBEB3DS.push(api); window.SBEB3D = window.SBEB3D || api;
        }).catch(function (e) { fail3d(host); console.warn('3D logo unavailable', e); });
      }, { rootMargin: '500px 0px' });
      iob.observe(host);
    });
    // never leave the intro empty: show the 2D mark if the 3D has not started after a few seconds
    setTimeout(function () { b3ds.forEach(function (h) { if (!h.classList.contains('b3d-on')) fail3d(h); }); }, 4000);
  } else b3ds.forEach(fail3d);

  /* Landing intro: the animation is the brand moment, so the header logo waits until you scroll */
  var intro = $('[data-intro3d]');
  if (intro && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { document.documentElement.classList.toggle('at-intro', es[0].intersectionRatio > 0.55); }, { threshold: [0, 0.55, 1] }).observe(intro);
  }

  /* 3D layout: load Three.js only when the section gets close ------------- */
  var l3d = $('[data-l3d]');
  if (l3d && 'IntersectionObserver' in window) {
    var gl = (function () { try { var c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } })();
    if (gl) {
      var appSrc = ($('script[src*="assets/app.js"]') || {}).src || location.href;
      var io3 = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        io3.disconnect();
        import(new URL('layout3d.js', appSrc).href).then(function (m) { window.SBE3D = m.mount(l3d); }).catch(function (e) { console.warn('3D layout unavailable', e); });
      }, { rootMargin: '600px 0px' });
      io3.observe(l3d);
    }
  }

  /* Hero: a 3D street of villas and open plots (the poster image stays if WebGL is missing) */
  var h3d = $('[data-hero3d]');
  if (h3d && 'IntersectionObserver' in window && hasGL) {
    var appSrc3 = ($('script[src*="assets/app.js"]') || {}).src || location.href;
    var ioh = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return;
      ioh.disconnect();
      import(new URL('hero3d.js', appSrc3).href).then(function (m) { window.SBEH3D = m.mount(h3d, $('[data-h3d-spots]')); }).catch(function (e) { console.warn('3D hero unavailable', e); });
    }, { rootMargin: '400px 0px' });
    ioh.observe(h3d);
  }

  /* Villa walkthrough player: a villa in the hero (or the button) plays the full video */
  var vdlg = $('#villa-film');
  if (vdlg) {
    var vv = $('video', vdlg);
    var openVilla = function () {
      if (!vv.getAttribute('src')) vv.src = vv.getAttribute('data-src');
      $$('[data-reel] video').forEach(function (x) { if (!x.paused) x.pause(); });
      if (vdlg.showModal) { if (!vdlg.open) vdlg.showModal(); } else vdlg.setAttribute('open', '');
      try { vv.currentTime = 0; } catch (e) { /* not loaded yet */ }
      vv.muted = false;
      var pr = vv.play();
      if (pr && pr.catch) pr.catch(function () { vv.muted = true; vv.play().catch(function () {}); });
    };
    var closeVilla = function () { vv.pause(); if (vdlg.open && vdlg.close) vdlg.close(); else vdlg.removeAttribute('open'); };
    vdlg.addEventListener('close', function () { vv.pause(); });
    vdlg.addEventListener('click', function (e) { if (e.target === vdlg) closeVilla(); });
    $$('[data-vm-close]', vdlg).forEach(function (b) { b.addEventListener('click', closeVilla); });
    document.addEventListener('sbe:villa', openVilla);
    $$('[data-villa-open]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); openVilla(); }); });
  }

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
      document.dispatchEvent(new CustomEvent('sbe:motion', { bubbles: true }));
      window.SBEtoast(motionOff() ? 'Motion paused across the site' : 'Motion resumed');
    });
  });
  syncMotion();

  $$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
  onScroll();
})();
