#!/usr/bin/env python3
"""Builds the static site: wraps each page in src/pages/ with the shared
layout (head, header, mobile drawer, footer) and writes it to the project root.

Each page file starts with metadata comments:
    <!--title: Page title-->
    <!--desc: Meta description-->
    <!--nav: key of the active nav item-->
    <!--out: output filename-->
    <!--solid: 1   (optional: solid header from the top)-->
    <!--scripts: concierge.js   (optional extra scripts)-->
"""
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).parent
SRC = ROOT / "src" / "pages"
SITE = "https://sribalajiestates.com"

NAV = [
    ("home", "Home", "index.html"),
    ("about", "About", "about.html"),
    ("properties", "Properties", "properties.html"),
    ("services", "Services", "services.html"),
    ("explore", "Explore", "explore.html"),
    ("insights", "Insights", "insights.html"),
    ("concierge", "Concierge", "concierge.html"),
    ("contact", "Contact", "contact.html"),
]

ICONS = {
    "phone": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>',
    "mail": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>',
    "pin": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/></svg>',
    "spark": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/></svg>',
    "chat": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    "home": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/></svg>',
    "check": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
    "route": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/></svg>',
    "grid": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>',
    "building": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="2" width="16" height="20" rx="1"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/></svg>',
    "search": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>',
    "doc": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/></svg>',
    "compass": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m16.2 7.8-2.1 6.3-6.3 2.1 2.1-6.3z"/></svg>',
    "trend": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/></svg>',
    "book": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2zM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
    "info": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>',
    "arrow": '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 5l7 7-7 7"/></svg>',
}

LOGO_MARK = ('<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M10 31 32 12l22 19M17 28v25h30V28M25 53V37h14v16" '
             'fill="none" stroke="#cfa862" stroke-width="3.5"/><circle cx="32" cy="30" r="3" fill="#cfa862"/></svg>')

# Open-plot layout illustration (no photo of land exists on the original site).
PLOT_ART = '''<svg viewBox="0 0 400 300" role="img" aria-label="Illustration of a plotted layout with roads and plots" preserveAspectRatio="xMidYMid slice">
<rect width="400" height="300" fill="#151c2b"/>
<g stroke="#cfa862" stroke-opacity=".18" stroke-width="1">{grid}</g>
<rect x="0" y="132" width="400" height="36" fill="#1f2839"/><rect x="186" y="0" width="28" height="300" fill="#1f2839"/>
<line x1="0" y1="150" x2="400" y2="150" stroke="#cfa862" stroke-opacity=".5" stroke-dasharray="8 8"/>
<line x1="200" y1="0" x2="200" y2="300" stroke="#cfa862" stroke-opacity=".5" stroke-dasharray="8 8"/>
<g fill="none" stroke="#cfa862" stroke-opacity=".7" stroke-width="1.5">{plots}</g>
<rect x="232" y="186" width="56" height="44" fill="#cfa862" fill-opacity=".9"/>
<circle cx="260" cy="208" r="5" fill="#151c2b"/>
</svg>'''


def plot_art():
    grid = "".join(f'<line x1="{x}" y1="0" x2="{x}" y2="300"/>' for x in range(0, 401, 20))
    grid += "".join(f'<line x1="0" y1="{y}" x2="400" y2="{y}"/>' for y in range(0, 301, 20))
    plots = []
    for x0 in (18, 76, 128, 232, 290, 342):
        for y0 in (26, 76, 186, 236):
            plots.append(f'<rect x="{x0}" y="{y0}" width="48" height="40"/>')
    return PLOT_ART.format(grid=grid, plots="".join(plots))


HEAD = '''<!doctype html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#0e1320">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Sri Balaji Estates">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{site}/assets/images/hero-property.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300..600;1,9..144,300..600&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/styles.css">
<script>document.documentElement.classList.add('js')</script>
<script type="application/ld+json">{ld}</script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<div class="progress" aria-hidden="true"></div>
'''


def header(active, solid):
    items = "".join(
        f'<li><a href="{href}"{" aria-current=page" if key == active else ""}>{label}</a></li>'
        for key, label, href in NAV if key != "home"
    )
    drawer = "".join(
        f'<li style="--i:{i}"><a href="{href}"{" aria-current=page" if key == active else ""}>{label}<span aria-hidden="true">→</span></a></li>'
        for i, (key, label, href) in enumerate(NAV)
    )
    return f'''<header class="site-header{' solid' if solid else ''}">
  <div class="wrap nav">
    <a class="brand" href="index.html" aria-label="Sri Balaji Estates — home">{LOGO_MARK}<span><b>SRI BALAJI</b><small>ESTATES</small></span></a>
    <nav aria-label="Main"><ul class="menu">{items}</ul></nav>
    <div class="nav-cta">
      <a class="tel" href="tel:+918247665909">{ICONS["phone"]}+91 82476 65909</a>
      <a class="btn sm" href="contact.html">Enquire now</a>
      <button class="burger" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="drawer"><span></span><span></span><span></span></button>
    </div>
  </div>
</header>
<div class="drawer" id="drawer" aria-hidden="true">
  <nav aria-label="Mobile"><ul>{drawer}</ul></nav>
  <div class="drawer-foot">
    <a class="btn" href="concierge.html">Plan with the Concierge <span class="arr">→</span></a>
    <a href="tel:+918247665909">+91 82476 65909</a>
    <a href="mailto:info@sribalajiestates.com">info@sribalajiestates.com</a>
    <span>Khammam, Telangana, India</span>
  </div>
</div>
'''


def footer(active):
    fab = "" if active == "concierge" else f'''<a class="fab" href="concierge.html"><span class="orb">{ICONS["spark"]}</span>Plan with the Concierge</a>'''
    return f'''<footer class="site-footer">
  <div class="wrap">
    <p class="big" data-reveal>Let’s find the <a href="contact.html">right ground</a> for you.</p>
    <div class="foot-grid">
      <div>
        <a class="brand" href="index.html" aria-label="Sri Balaji Estates — home">{LOGO_MARK}<span><b>SRI BALAJI</b><small>ESTATES</small></span></a>
        <p>Professional real estate guidance for buyers, investors and families exploring property opportunities in Khammam, Telangana.</p>
      </div>
      <div><h4>Explore</h4><ul><li><a href="properties.html">Properties</a></li><li><a href="services.html">Services</a></li><li><a href="explore.html">Explore menu</a></li><li><a href="concierge.html">Property Concierge</a></li></ul></div>
      <div><h4>Company</h4><ul><li><a href="about.html">About</a></li><li><a href="insights.html">Insights</a></li><li><a href="contact.html">Contact</a></li></ul></div>
      <div><h4>Contact</h4><ul><li><a href="tel:+918247665909">+91 82476 65909</a></li><li><a href="mailto:info@sribalajiestates.com">info@sribalajiestates.com</a></li><li>Khammam, Telangana, India</li></ul></div>
    </div>
    <p class="disclaimer">Property availability changes. Information on this website is general guidance, not legal, tax or financial advice. Buyers should independently verify approvals, title and transaction documents with qualified professionals before committing funds.</p>
    <div class="foot-base"><span>© <span data-year>2026</span> Sri Balaji Estates. All rights reserved.</span><span>Khammam · Telangana</span></div>
  </div>
</footer>
{fab}
<nav class="mbar" aria-label="Quick actions">
  <a href="tel:+918247665909">{ICONS["phone"]}Call</a>
  <a href="concierge.html">{ICONS["spark"]}Concierge</a>
  <a class="primary" href="contact.html">{ICONS["chat"]}Enquire</a>
</nav>
'''


def ld_json(title, desc, url):
    return json.dumps({
        "@context": "https://schema.org",
        "@graph": [
            {"@type": "RealEstateAgent", "@id": SITE + "/#org", "name": "Sri Balaji Estates", "url": SITE + "/",
             "telephone": "+91 82476 65909", "email": "info@sribalajiestates.com",
             "logo": SITE + "/assets/logo.svg", "image": SITE + "/assets/images/hero-property.jpg",
             "address": {"@type": "PostalAddress", "addressLocality": "Khammam", "addressRegion": "Telangana", "addressCountry": "IN"},
             "areaServed": "Khammam, Telangana"},
            {"@type": "WebPage", "name": title, "description": desc, "url": url, "publisher": {"@id": SITE + "/#org"}},
        ],
    }, ensure_ascii=False)


def build():
    count = 0
    for src in sorted(SRC.glob("*.html")):
        raw = src.read_text(encoding="utf-8")
        meta = dict(re.findall(r"<!--(\w+):\s*(.*?)-->", raw))
        body = re.sub(r"<!--\w+:.*?-->\n?", "", raw)
        for k, v in ICONS.items():
            body = body.replace("{{icon:%s}}" % k, v)
        body = body.replace("{{plot_art}}", plot_art())
        out = meta["out"]
        url = SITE + "/" + ("" if out == "index.html" else out)
        scripts = '<script src="assets/app.js" defer></script>\n'
        for s in filter(None, meta.get("scripts", "").split()):
            scripts += f'<script src="assets/{s}" defer></script>\n'
        html = (HEAD.format(title=meta["title"], desc=meta["desc"], url=url, site=SITE, ld=ld_json(meta["title"], meta["desc"], url))
                + header(meta.get("nav", ""), meta.get("solid") == "1")
                + '<main id="main">\n' + body.strip() + "\n</main>\n"
                + footer(meta.get("nav", "")) + scripts + "</body>\n</html>\n")
        (ROOT / out).write_text(html, encoding="utf-8")
        count += 1
    print(f"Built {count} pages")


if __name__ == "__main__":
    build()
