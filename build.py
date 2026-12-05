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
import base64
import hashlib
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


def cover(kicker, num, title, tags):
    t = "".join(f"<span>{x}</span>" for x in tags)
    return (f'<div class="cover" aria-hidden="true"><div class="row"><span class="k">{kicker}</span><span class="n">{num}</span></div>'
            f'<div><p class="t">{title}</p><div class="tags" style="margin-top:14px">{t}</div></div></div>')


COVERS = {
    "plots": cover("Core focus", "DTCP", "Approved plotted layouts in and around Khammam", ["Layout & plot details", "Road width", "Approvals"]),
    "guide1": cover("Buyer guide", "01", "Evaluating DTCP-approved open plots", ["Approvals", "Access", "Total cost", "Site visit"]),
    "guide2": cover("Property strategy", "02", "Choosing the right property for your goal", ["Purpose", "Budget", "Location", "Timeline"]),
}

HEAD = '''<!doctype html>
<html lang="en-IN"{htmlcls}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#0e1320">
<link rel="canonical" href="{url}">
<meta property="og:type" content="{ogtype}">
<meta property="og:site_name" content="Sri Balaji Estates">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{site}/assets/images/og-image.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="A modern villa at dusk, Sri Balaji Estates, Khammam">
<meta property="og:locale" content="en_IN">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{title}">
<meta name="twitter:description" content="{desc}">
<meta name="twitter:image" content="{site}/assets/images/og-image.jpg">
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght,SOFT,WONK@0,9..144,300..600,0..100,0..1;1,9..144,300..600,0..100,0..1&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/styles.css">
<script>document.documentElement.classList.add('js');try{{if(localStorage.getItem('sbe-motion')==='off')document.documentElement.classList.add('motion-off')}}catch(e){{}}</script>
<script type="application/ld+json">{ld}</script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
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
    <a class="brand" href="index.html">{LOGO_MARK}<span><b>SRI BALAJI</b> <small>ESTATES</small><span class="sr-only">, home</span></span></a>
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
    fab = "" if active == "concierge" else f'''<a class="fab" href="concierge.html" aria-label="Plan with the Property Concierge">{ICONS["spark"]}<span class="tip" aria-hidden="true">Plan with the Concierge</span></a>'''
    return f'''<footer class="site-footer">
  <div class="wrap">
    <div class="foot-top">
      <div class="foot-intro">
        <p class="foot-lead">Plots, homes and commercial property in Khammam, with a local team beside you.</p>
        <a class="btn dark" href="contact.html">Talk to our team <span class="arr">→</span></a>
      </div>
      <nav class="foot-cols" aria-label="Footer">
        <div><h2 class="foot-h">Explore</h2><ul><li><a href="properties.html">Properties</a></li><li><a href="properties.html#plots">Open plots</a></li><li><a href="services.html">Services</a></li><li><a href="explore.html">Explore menu</a></li></ul></div>
        <div><h2 class="foot-h">Company</h2><ul><li><a href="about.html">About</a></li><li><a href="insights.html">Insights</a></li><li><a href="index.html#villa">Villa walkthrough</a></li><li><a href="concierge.html">Property Concierge</a></li></ul></div>
        <div><h2 class="foot-h">Get in touch</h2><ul><li><a href="contact.html">Send an enquiry</a></li><li><a href="contact.html?interest=Site%20visit">Book a site visit</a></li><li><a href="tel:+918247665909">Call the team</a></li></ul></div>
        <div><h2 class="foot-h">Buyer guides</h2><ul><li><a href="guide-dtcp-open-plots.html">DTCP open plots guide</a></li><li><a href="guide-choosing-property-khammam.html">Choosing property in Khammam</a></li><li><a href="insights.html">All insights</a></li></ul></div>
      </nav>
    </div>
    {"" if active == "home" else '<div class="foot-mark" data-brand3d data-brandmark="loop" data-tone="light"></div>'}
    <div class="foot-info">
      <div>
        <p class="foot-name">Sri Balaji Estates</p>
        <p>Khammam, Telangana, India</p>
        <p><span class="ci">Phone: <a class="u" href="tel:+918247665909">+91 82476 65909</a></span><span class="sep" aria-hidden="true">·</span><span class="ci">Email: <a class="u" href="mailto:info@sribalajiestates.com">info@sribalajiestates.com</a></span></p>
      </div>
      <ul class="foot-tags" aria-label="What we focus on"><li>DTCP-approved open plots</li><li>Residential property</li><li>Commercial property</li><li>Site-visit coordination</li></ul>
    </div>
    <div class="foot-legal">
      <ul><li><a class="u" href="index.html">Home</a></li><li><a class="u" href="properties.html">Properties</a></li><li><a class="u" href="services.html">Services</a></li><li><a class="u" href="insights.html">Insights</a></li><li><a class="u" href="contact.html">Contact</a></li></ul>
      <p>© <span data-year>2026</span> Sri Balaji Estates. All rights reserved.</p>
    </div>
  </div>
  <div class="foot-band">
    <div class="wrap">
      <p>Property availability changes. Information on this website is general guidance, not legal, tax or financial advice. Buyers should independently verify approvals, title and transaction documents with qualified professionals before committing funds.</p>
      <button class="motion-toggle" type="button" data-motion-toggle aria-pressed="false"><span class="mi" aria-hidden="true"></span><span class="ml">Pause motion</span></button>
    </div>
  </div>
</footer>
{fab}
<nav class="mbar" aria-label="Quick actions">
  <a href="tel:+918247665909">{ICONS["phone"]}Call</a>
  <a{' class="primary" aria-current="page"' if active == "concierge" else ""} href="concierge.html">{ICONS["spark"]}Concierge</a>
  <a{"" if active == "concierge" else ' class="primary"'}{' aria-current="page"' if active == "contact" else ""} href="contact.html">{ICONS["chat"]}Enquire</a>
</nav>
'''


def ld_json(title, desc, url, crumb=None, article=None):
    graph = [
        {"@type": "RealEstateAgent", "@id": SITE + "/#org", "name": "Sri Balaji Estates", "url": SITE + "/",
         "telephone": "+91 82476 65909", "email": "info@sribalajiestates.com",
         "logo": SITE + "/assets/logo.svg", "image": SITE + "/assets/images/og-image.jpg",
         "address": {"@type": "PostalAddress", "addressLocality": "Khammam", "addressRegion": "Telangana", "addressCountry": "IN"},
         "areaServed": "Khammam, Telangana"},
        {"@type": "WebSite", "@id": SITE + "/#site", "name": "Sri Balaji Estates", "url": SITE + "/", "inLanguage": "en-IN",
         "publisher": {"@id": SITE + "/#org"}},
        {"@type": "WebPage", "@id": url + "#page", "name": title, "description": desc, "url": url, "inLanguage": "en-IN",
         "isPartOf": {"@id": SITE + "/#site"}, "publisher": {"@id": SITE + "/#org"}},
    ]
    if crumb:
        items = [{"@type": "ListItem", "position": 1, "name": "Home", "item": SITE + "/"}]
        if article:
            items.append({"@type": "ListItem", "position": 2, "name": "Insights", "item": SITE + "/insights"})
        items.append({"@type": "ListItem", "position": len(items) + 1, "name": crumb, "item": url})
        graph.append({"@type": "BreadcrumbList", "itemListElement": items})
    if article:
        graph.append({"@type": "Article", "headline": article, "description": desc, "url": url, "inLanguage": "en-IN",
                      "mainEntityOfPage": {"@id": url + "#page"}, "image": SITE + "/assets/images/og-image.jpg",
                      "author": {"@id": SITE + "/#org"}, "publisher": {"@id": SITE + "/#org"}})
    return json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False)


PAGES = ["index", "about", "properties", "services", "explore", "insights", "concierge", "contact",
         "guide-dtcp-open-plots", "guide-choosing-property-khammam"]


def clean_links(html):
    """Point internal links at the clean URLs Vercel serves (cleanUrls), so no click goes through a redirect."""
    def fix(m):
        name, rest = m.group(1), m.group(2) or ""
        if name not in PAGES:
            return m.group(0)
        return 'href="' + ("/" if name == "index" else "/" + name) + rest + '"'
    return re.sub(r'href="([a-z0-9-]+)\.html([?#][^"]*)?"', fix, html)


def build():
    count = 0
    for src in sorted(SRC.glob("*.html")):
        raw = src.read_text(encoding="utf-8")
        meta = dict(re.findall(r"<!--(\w+):\s*(.*?)-->", raw))
        body = re.sub(r"<!--\w+:.*?-->\n?", "", raw)
        for k, v in ICONS.items():
            body = body.replace("{{icon:%s}}" % k, v)
        for k, v in COVERS.items():
            body = body.replace("{{cover:%s}}" % k, v)
        assert "{{" not in body, f"unreplaced placeholder in {src.name}"
        out = meta["out"]
        url = SITE + "/" + ("" if out == "index.html" else out[:-5])
        scripts = '<script src="assets/app.js" defer></script>\n<script src="assets/brandmark.js" defer></script>\n'
        for s in filter(None, meta.get("scripts", "").split()):
            scripts += f'<script src="assets/{s}" defer></script>\n'
        crumb = meta.get("crumb")
        article = meta.get("article")
        html = (HEAD.format(htmlcls=' class="at-intro"' if "data-intro3d" in body else "", title=meta["title"], desc=meta["desc"], url=url, site=SITE, ogtype="article" if article else "website",
                            ld=ld_json(meta["title"], meta["desc"], url, crumb, article))
                + header(meta.get("nav", ""), meta.get("out") != "index.html")
                + '<main id="main">\n' + body.strip() + "\n</main>\n"
                + footer(meta.get("nav", "")) + scripts + "</body>\n</html>\n")
        html = clean_links(html)
        (ROOT / out).write_text(html, encoding="utf-8")
        count += 1
    write_headers()
    print(f"Built {count} pages")


def write_headers():
    """Security headers for Vercel. The CSP pins every inline script by hash, so it is recomputed on each build."""
    hashes = set()
    for page in ROOT.glob("*.html"):
        for code in re.findall(r"<script>(.*?)</script>", page.read_text(encoding="utf-8"), re.S):
            hashes.add("'sha256-" + base64.b64encode(hashlib.sha256(code.encode()).digest()).decode() + "'")
    csp = "; ".join([
        "default-src 'self'",
        "script-src 'self' " + " ".join(sorted(hashes)),
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com",
        "img-src 'self' data:",
        "media-src 'self'",
        "connect-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self' mailto:",
        "frame-ancestors 'none'",
        "upgrade-insecure-requests",
    ])
    cfg_path = ROOT / "vercel.json"
    cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
    cfg["headers"] = [
        {"source": "/(.*)", "headers": [
            {"key": "Content-Security-Policy", "value": csp},
            {"key": "X-Content-Type-Options", "value": "nosniff"},
            {"key": "X-Frame-Options", "value": "DENY"},
            {"key": "Referrer-Policy", "value": "strict-origin-when-cross-origin"},
            {"key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()"},
            {"key": "Cross-Origin-Opener-Policy", "value": "same-origin"},
        ]},
    ]
    cfg_path.write_text(json.dumps(cfg, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    build()
