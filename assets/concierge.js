/* Sri Balaji Estates — Property Concierge
   A guided, rule-based agent workflow that runs entirely in the browser.
   It never invents listings, prices or availability: it turns the buyer's
   answers into a brief, a due-diligence plan drawn from the company's own
   buyer guides, a site-visit plan and a ready-to-send enquiry. */
(function () {
  'use strict';
  var root = document.getElementById('concierge');
  if (!root) return;

  var PHONE = '+918247665909', PHONE_LABEL = '+91 82476 65909', EMAIL = 'info@sribalajiestates.com';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var log = root.querySelector('.chat-log'), input = root.querySelector('.chat-input');
  var stepEls = Array.prototype.slice.call(root.querySelectorAll('.run-steps li'));
  var meter = root.querySelector('.run-meter i');

  /* Question flow -------------------------------------------------------- */
  var Q = [
    { id: 'purpose', step: 0, kind: 'single', label: 'Choose one',
      ask: ['Hello! I\'m the Sri Balaji Estates Property Concierge.', 'I\'ll ask a few quick questions, then build you a personal property brief, a due-diligence checklist and a site-visit plan. Nothing is sent anywhere until you choose to.', 'First — what do you want this property to do for you?'],
      opts: [['home', 'Build or buy a home to live in'], ['invest', 'Long-term land investment'], ['commercial', 'Commercial or business use'], ['unsure', 'Still exploring']] },
    { id: 'timeline', step: 0, kind: 'single', label: 'Choose one',
      ask: ['Helpful. What\'s your timeline?'],
      opts: [['soon', 'Within 12 months'], ['mid', '1–3 years'], ['long', '3+ years / long hold'], ['open', 'No fixed timeline']] },
    { id: 'type', step: 1, kind: 'single', label: 'Choose one',
      ask: ['Which property category are you leaning towards?'],
      opts: [['plots', 'DTCP-approved open plot'], ['residential', 'Residential property'], ['commercial', 'Commercial property'], ['decide', 'Help me decide']] },
    { id: 'budget', step: 1, kind: 'text', label: 'Type a range, or skip', placeholder: 'e.g. ₹20–30 lakh', skip: 'Prefer to discuss',
      ask: ['What budget range are you working with? A range works better than a single number — and remember to keep room for registration, taxes and verification costs.'] },
    { id: 'priorities', step: 1, kind: 'multi', label: 'Pick any that matter, then continue',
      ask: ['What matters most about the location? Pick as many as apply.'],
      opts: [['schools', 'Schools, healthcare & daily needs'], ['commute', 'Commute to work'], ['mainroad', 'Main-road access'], ['growth', 'Growth corridor potential'], ['quiet', 'Quiet neighbourhood'], ['frontage', 'Frontage & visibility'], ['resale', 'Easy to resell later']] },
    { id: 'area', step: 1, kind: 'text', label: 'Type an area, or skip', placeholder: 'e.g. within 10 km of Khammam town', skip: 'Anywhere around Khammam',
      ask: ['Any preferred area or travel radius in and around Khammam?'] }
  ];
  var CONTACT = { id: 'contact', step: 5 };

  var L = {
    purpose: { home: 'Home to live in', invest: 'Long-term investment', commercial: 'Commercial use', unsure: 'Still exploring' },
    timeline: { soon: 'Within 12 months', mid: '1–3 years', long: '3+ years', open: 'Flexible' },
    type: { plots: 'DTCP-approved open plot', residential: 'Residential property', commercial: 'Commercial property', decide: 'Undecided' },
    priorities: { schools: 'Schools, healthcare & daily needs', commute: 'Commute to work', mainroad: 'Main-road access', growth: 'Growth corridor potential', quiet: 'Quiet neighbourhood', frontage: 'Frontage & visibility', resale: 'Easy to resell later' }
  };
  var PATH = {
    plots: { title: 'DTCP-Approved Open Plots', interest: 'DTCP-approved open plots', link: 'properties.html#plots',
      blurb: 'For buyers prioritising plotted development, documentation clarity and long-term flexibility.' },
    residential: { title: 'Residential Property', interest: 'Residential property', link: 'properties.html#residential',
      blurb: 'Housing-led opportunities suited to families, end users and long-term ownership goals.' },
    commercial: { title: 'Commercial Opportunities', interest: 'Commercial property', link: 'properties.html#commercial',
      blurb: 'Talk through location, access, intended use and investment objectives before shortlisting.' }
  };

  var state, qi, busy, interacted = false;

  /* Helpers -------------------------------------------------------------- */
  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'text') el.textContent = attrs[k];
      else if (k === 'on') Object.keys(attrs.on).forEach(function (ev) { el.addEventListener(ev, attrs.on[ev]); });
      else el.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c != null) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return el;
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, reduce ? Math.min(ms, 60) : ms); }); }
  function keepInView() {
    if (!interacted) return;
    var r = input.getBoundingClientRect();
    if (r.bottom > window.innerHeight - 20 || r.top < 0) input.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'end' });
  }
  function add(node) { log.appendChild(node); keepInView(); return node; }
  function botSay(lines) {
    return lines.reduce(function (p, line) {
      return p.then(function () {
        var t = add(h('div', { 'class': 'msg bot typing', 'aria-hidden': 'true' }, [h('i'), h('i'), h('i')]));
        return wait(Math.min(1100, 350 + line.length * 9)).then(function () { t.remove(); add(h('div', { 'class': 'msg bot', text: line })); });
      });
    }, Promise.resolve());
  }
  function userSay(text) { add(h('div', { 'class': 'msg user', text: text })); }
  function setStep(n, working) {
    stepEls.forEach(function (li, i) {
      li.classList.toggle('done', i < n);
      li.classList.toggle('active', i === n);
      li.classList.toggle('working', i === n && !!working);
      if (i === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
    if (meter) meter.style.width = Math.round((n / stepEls.length) * 100) + '%';
  }
  function clearInput() { input.innerHTML = ''; }

  /* Rendering a question ------------------------------------------------- */
  function ask() {
    var q = Q[qi];
    setStep(q.step);
    busy = true; clearInput();
    botSay(q.ask).then(function () { busy = false; renderControls(q); });
  }
  function renderControls(q) {
    clearInput();
    input.appendChild(h('div', { 'class': 'q-label', id: 'q-label', text: q.label }));
    if (q.kind === 'single') {
      var g = h('div', { 'class': 'opts', role: 'group', 'aria-labelledby': 'q-label' });
      q.opts.forEach(function (o) { g.appendChild(h('button', { type: 'button', 'class': 'opt', text: o[1], on: { click: function () { answer(q, o[0], o[1]); } } })); });
      input.appendChild(g);
      g.firstChild.focus({ preventScroll: true });
    } else if (q.kind === 'multi') {
      var picked = [];
      var g2 = h('div', { 'class': 'opts', role: 'group', 'aria-labelledby': 'q-label' });
      var cont = h('button', { type: 'button', 'class': 'btn sm dark', text: 'Continue →', on: { click: function () {
        answer(q, picked.slice(), picked.length ? picked.map(function (v) { return L.priorities[v]; }).join(', ') : 'No strong preference');
      } } });
      q.opts.forEach(function (o) {
        var b = h('button', { type: 'button', 'class': 'opt', 'aria-pressed': 'false', text: o[1], on: { click: function () {
          var i = picked.indexOf(o[0]);
          if (i > -1) picked.splice(i, 1); else picked.push(o[0]);
          b.setAttribute('aria-pressed', i === -1);
          cont.textContent = picked.length ? 'Continue with ' + picked.length + ' →' : 'Continue →';
        } } });
        g2.appendChild(b);
      });
      input.appendChild(g2);
      input.appendChild(h('div', { 'class': 'opt-row' }, [cont]));
    } else {
      var inp = h('input', { type: 'text', placeholder: q.placeholder, 'aria-labelledby': 'q-label', maxlength: '80', autocomplete: 'off' });
      var send = h('button', { type: 'submit', 'class': 'btn sm dark', text: 'Send' });
      var f = h('form', { 'class': 'text-row', on: { submit: function (e) {
        e.preventDefault(); var v = inp.value.trim();
        if (v) answer(q, v, v); else inp.focus();
      } } }, [inp, send]);
      input.appendChild(f);
      input.appendChild(h('div', { 'class': 'opt-row' }, [h('button', { type: 'button', 'class': 'opt', text: q.skip, on: { click: function () { answer(q, '', q.skip); } } })]));
      inp.focus({ preventScroll: true });
    }
    keepInView();
  }
  function answer(q, value, label) {
    if (busy) return;
    interacted = true;
    state[q.id] = value; userSay(label); clearInput();
    qi++;
    if (qi < Q.length) ask(); else runAgent();
  }

  /* The autonomous part -------------------------------------------------- */
  function pathway() {
    if (state.type && state.type !== 'decide') return state.type;
    if (state.purpose === 'commercial') return 'commercial';
    if (state.purpose === 'home') return state.timeline === 'soon' ? 'residential' : 'plots';
    return 'plots';
  }
  function reasons(p) {
    var r = [];
    if (state.type && state.type !== 'decide') r.push('You chose ' + L.type[state.type].toLowerCase() + ' as your category.');
    if (p === 'plots') {
      if (state.purpose === 'invest') r.push('Open plots suit a long-term hold and keep future options open — construction, family use or resale.');
      if (state.purpose === 'home') r.push('With a ' + L.timeline[state.timeline].toLowerCase() + ' horizon, a plot lets you plan construction at your own pace.');
      if (state.purpose === 'unsure') r.push('DTCP-approved open plots are Sri Balaji Estates\' core focus and offer the most flexibility while you decide.');
      r.push('A plot is flexible, which means it needs a disciplined evaluation — your checklist below covers that.');
    }
    if (p === 'residential') r.push('A home you plan to live in soon depends most on approach roads, neighbourhood maturity and access to daily needs.');
    if (p === 'commercial') r.push('Commercial buyers weigh traffic flow, frontage, accessibility and customer movement differently from home buyers.');
    return r;
  }
  function checklist(p) {
    var c = [];
    if (p === 'plots') {
      c.push('Ask for the project name, layout details, plot number, dimensions, facing, road width and the plot\'s position within the layout.');
      c.push('Request the DTCP approval information for that specific layout and confirm your plot falls within the approved plan — don\'t rely on a banner or verbal statement.');
    }
    if (p === 'residential') c.push('Check approach roads, neighbourhood development, utilities and the applicable development rules for the property.');
    if (p === 'commercial') c.push('Evaluate traffic flow, frontage, accessibility, intended customer movement and the development rules that apply to your intended use.');
    c.push('Get a written breakdown of what the quoted price includes, plus registration-related costs, taxes, professional fees and any development or maintenance charges.');
    if (state.purpose === 'home') c.push('Budget for the whole project — the land or property purchase is only one stage of building and moving in.');
    if (state.purpose === 'invest' || (state.priorities || []).indexOf('growth') > -1) c.push('Treat road expansions, new projects and "growth" claims as items to verify, not promises of appreciation.');
    if ((state.priorities || []).indexOf('resale') > -1 || state.purpose === 'invest') c.push('Ask what kind of future buyer would want this property — clear access, usable dimensions and clean documents make resale easier.');
    c.push('Confirm current availability — plot and project inventory changes.');
    c.push('Before paying a booking amount, have the title, approvals and transaction documents independently verified by qualified legal and financial professionals.');
    return c;
  }
  function visitPlan() {
    var v = ['Visit in daylight and walk the layout — don\'t view it only from a vehicle.',
      'Follow the approach route from a recognisable main road and note the width and condition of internal roads.',
      'Check the level of the site relative to the road, drainage patterns and any nearby low-lying areas.',
      'Compare the actual plot or property position with the layout information shared with you.'];
    var pr = state.priorities || [];
    if (pr.indexOf('schools') > -1) v.push('Time the drive to schools, healthcare and daily shopping you will actually use.');
    if (pr.indexOf('commute') > -1) v.push('Drive the route to work at your real commute time, not just mid-day.');
    if (pr.indexOf('mainroad') > -1) v.push('Note how the property connects to the wider road network from a major junction.');
    if (pr.indexOf('growth') > -1) v.push('Look at surrounding development, nearby open land and the general activity around the area.');
    if (pr.indexOf('quiet') > -1) v.push('Observe surrounding land use and activity — ideally at two different times of day.');
    if (pr.indexOf('frontage') > -1) v.push('Watch traffic flow and visibility at the frontage during busy hours.');
    v.push('Take your own notes and photos, and revisit at a different time or after rain if you can.');
    return v;
  }
  function draft(p) {
    var lines = ['Hello Sri Balaji Estates,', '', 'I\'m looking for ' + (p === 'plots' ? 'a DTCP-approved open plot' : p === 'residential' ? 'a residential property' : 'a commercial property') + ' in and around Khammam.', '',
      'Purpose: ' + L.purpose[state.purpose],
      'Timeline: ' + L.timeline[state.timeline],
      'Budget range: ' + (state.budget || 'Prefer to discuss'),
      'Preferred area: ' + (state.area || 'Anywhere around Khammam'),
      'Priorities: ' + ((state.priorities || []).length ? state.priorities.map(function (x) { return L.priorities[x]; }).join(', ') : 'No strong preference'), '',
      'Please share current availability, the approval information for relevant projects, layout and plot details, and a written price breakdown. I\'d also like to arrange a site visit.'];
    if (state.name || state.phone) lines.push('', 'Thank you,', [state.name, state.phone].filter(Boolean).join(' · '));
    return lines.join('\n');
  }

  function runAgent() {
    busy = true;
    var p = pathway();
    var tasks = [
      [2, 'Analysing your goal, timeline and budget…', 'Brief compiled'],
      [2, 'Matching against Sri Balaji Estates property pathways…', 'Best-fit pathway: ' + PATH[p].title],
      [3, 'Drafting a due-diligence checklist from our buyer guides…', 'Checklist ready — ' + checklist(p).length + ' items'],
      [4, 'Planning what to inspect on your site visit…', 'Site-visit plan ready']
    ];
    botSay(['Thanks — I have what I need. Working on your plan now.']).then(function () {
      var wl = h('ul', { 'class': 'work-log', 'aria-live': 'polite' });
      add(h('div', { 'class': 'msg bot' }, [wl]));
      return tasks.reduce(function (pr, t) {
        return pr.then(function () {
          setStep(t[0], true);
          var li = wl.appendChild(h('li', { text: t[1] })); keepInView();
          return wait(1000).then(function () { li.className = 'ok'; li.textContent = t[2]; });
        });
      }, Promise.resolve());
    }).then(function () {
      setStep(5);
      renderReport(p);
      return botSay(['Your plan is ready above. Last step: add your name and phone so the enquiry I prepare is ready to send. Both are optional and stay on this device until you send.']);
    }).then(function () { busy = false; renderContact(p); });
  }

  function block(title, kids, cls) { return h('div', { 'class': 'report-block ' + (cls || '') }, [h('h4', { text: title })].concat(kids)); }
  function list(items) { return h('ul', { 'class': 'checks' }, items.map(function (t) { return h('li', { text: t }); })); }

  function renderReport(p) {
    var P = PATH[p];
    var brief = h('div', { 'class': 'brief-grid' }, [
      ['Purpose', L.purpose[state.purpose]], ['Timeline', L.timeline[state.timeline]], ['Budget', state.budget || 'To discuss'], ['Area', state.area || 'Around Khammam']
    ].map(function (b) { return h('div', null, [h('small', { text: b[0] }), h('b', { text: b[1] })]); }));
    var rep = h('div', { 'class': 'report', id: 'report' }, [
      h('div', { 'class': 'report-block report-hero' }, [
        h('span', { 'class': 'eyebrow', text: 'Recommended pathway' }),
        h('h3', { text: P.title }),
        h('p', { text: P.blurb }),
        list(reasons(p)),
        h('p', { style: 'margin-top:14px' }, [h('a', { 'class': 'link', href: P.link, text: 'View this category →', style: 'color:#e2c48a' })])
      ]),
      block('Your brief', [brief, (state.priorities || []).length ? h('p', { 'class': 'small muted', style: 'margin:12px 0 0', text: 'Priorities: ' + state.priorities.map(function (x) { return L.priorities[x]; }).join(' · ') }) : null]),
      block('Due-diligence checklist', [list(checklist(p))]),
      block('Site-visit plan', [list(visitPlan())]),
      block('Compare three options side by side', [h('p', { 'class': 'small muted', text: 'Looking at one property alone hides the trade-offs. Score each shortlisted option on the same criteria:' }),
        list(['Total estimated cost (not just the quoted price)', 'Plot size and usable dimensions', 'Approval and document status', 'Road access and distance to key locations', 'Surrounding development', 'Fit with your purpose and ' + L.timeline[state.timeline].toLowerCase() + ' horizon'])]),
      h('p', { 'class': 'small muted', text: 'This plan is general guidance generated from your answers and Sri Balaji Estates\' buyer guides. It is not legal, tax or financial advice, and it does not confirm availability or pricing — the team will share current, project-specific information.' })
    ]);
    add(h('div', { 'class': 'msg bot', style: 'max-width:100%;width:100%;background:none;padding:0' }, [rep]));
  }

  function renderContact(p) {
    clearInput();
    input.appendChild(h('div', { 'class': 'q-label', id: 'q-label', text: 'Your details (optional)' }));
    var name = h('input', { type: 'text', placeholder: 'Your name', 'aria-label': 'Your name', autocomplete: 'name', maxlength: '60' });
    var phone = h('input', { type: 'tel', placeholder: 'Phone number', 'aria-label': 'Phone number', autocomplete: 'tel', maxlength: '16' });
    var f = h('form', { 'class': 'text-row', style: 'flex-wrap:wrap', on: { submit: function (e) {
      e.preventDefault();
      var ph = phone.value.trim();
      if (ph && ph.replace(/\D/g, '').length < 10) { phone.setCustomValidity('Please enter a 10-digit phone number'); phone.reportValidity(); return; }
      state.name = name.value.trim(); state.phone = ph;
      userSay(state.name || state.phone ? [state.name, state.phone].filter(Boolean).join(' · ') : 'Skip for now');
      finish(p);
    } } }, [name, phone, h('button', { type: 'submit', 'class': 'btn sm dark', text: 'Prepare enquiry' })]);
    phone.addEventListener('input', function () { phone.setCustomValidity(''); });
    input.appendChild(f);
    name.focus({ preventScroll: true });
    keepInView();
  }

  function finish(p) {
    busy = true; clearInput();
    var text = draft(p);
    try { sessionStorage.setItem('sbe-brief', JSON.stringify({ name: state.name, phone: state.phone, interest: PATH[p].interest, message: text })); } catch (e) { /* ignore */ }
    botSay(['Here\'s your enquiry, ready to go. Choose how you\'d like to send it — or save the whole plan as a PDF.']).then(function () {
      setStep(6);
      var mail = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent('Property enquiry — ' + PATH[p].title) + '&body=' + encodeURIComponent(text);
      add(h('div', { 'class': 'msg bot', style: 'max-width:100%;width:100%;background:none;padding:0' }, [
        block('Prepared enquiry', [
          h('pre', { 'class': 'draft', text: text }),
          h('div', { 'class': 'actions' }, [
            h('a', { 'class': 'btn sm', href: mail }, ['Email the team ', h('span', { 'class': 'arr', text: '→' })]),
            h('a', { 'class': 'btn sm dark', href: 'contact.html?from=concierge' }, ['Use enquiry form']),
            h('a', { 'class': 'btn sm line', href: 'tel:' + PHONE, text: 'Call ' + PHONE_LABEL }),
            h('button', { type: 'button', 'class': 'btn sm line', text: 'Copy text', on: { click: function () {
              (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(function () { window.SBEtoast && window.SBEtoast('Enquiry copied'); }, function () { window.SBEtoast && window.SBEtoast('Copy not available — select the text instead'); });
            } } }),
            h('button', { type: 'button', 'class': 'btn sm line no-print', text: 'Save plan as PDF', on: { click: function () { window.print(); } } })
          ])
        ], 'no-print-border')
      ]));
      clearInput();
      input.appendChild(h('div', { 'class': 'opt-row', style: 'margin:0' }, [h('button', { type: 'button', 'class': 'opt', text: '↺ Start a new plan', on: { click: function () { interacted = false; start(); } } })]));
      busy = false;
    });
  }

  function start() {
    state = {}; qi = 0; busy = false;
    log.innerHTML = ''; clearInput();
    log.appendChild(h('div', { 'class': 'msg sys', text: 'Concierge session started · runs privately in your browser' }));
    ask();
  }
  var reset = root.querySelector('.reset');
  if (reset) reset.addEventListener('click', function () { if (!busy) { interacted = false; start(); } });
  start();
})();
