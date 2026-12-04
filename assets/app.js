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
      header.classList.toggle('scrolled', y > 40);
      var open = document.body.classList.contains('nav-open');
      header.classList.toggle('hidden', !open && y > 400 && y > lastY + 4);
      if (y < lastY - 4) header.classList.remove('hidden');
    }
    if (fab) fab.classList.toggle('show', y > 500);
    parallax(); rails();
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
    if (open && header) header.classList.remove('hidden');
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
      var r = el.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) return;
      var speed = parseFloat(el.getAttribute('data-parallax')) || 0.1;
      var off = (r.top + r.height / 2 - vh / 2) * -speed;
      el.style.transform = 'translate3d(0,' + off.toFixed(1) + 'px,0)' + (el.tagName === 'IMG' ? ' scale(1.12)' : '');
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

  /* Home: animated agent-run preview ----------------------------------- */
  var demo = $('#agent-demo');
  if (demo) {
    var items = $$('.agent-log li', demo), k = 0, started = false;
    var tick = function () {
      items.forEach(function (li, i) { li.classList.toggle('done', i < k); li.classList.toggle('run', i === k); });
      k = (k + 1) % (items.length + 2);
      setTimeout(tick, k === 0 ? 400 : 900);
    };
    if (reduce || !('IntersectionObserver' in window)) items.forEach(function (li) { li.classList.add('done'); });
    else new IntersectionObserver(function (en, obs) { if (en[0].isIntersecting && !started) { started = true; obs.disconnect(); tick(); } }, { threshold: 0.3 }).observe(demo);
  }

  $$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
  onScroll();
})();
