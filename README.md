# Sri Balaji Estates — redesigned website

A static, responsive site (HTML, CSS and vanilla JS). There is no framework and no build step is needed to host it.

## Run locally
    python3 -m http.server 8000   # then open http://localhost:8000

## Edit content
Page bodies live in `src/pages/*.html`. The shared header, mobile menu, footer and SEO tags are in `build.py`.
After editing, run `python3 build.py` to regenerate the root `*.html` files.

## Pages
Home · About · Properties · Services · Explore (old "Menu") · Insights (old "Blog") + 2 guides · Contact · **Property Concierge** (new)

## Property Concierge (new agentic flow)
`assets/concierge.js` runs a visible six-step agent workflow:
understand goal → shape brief → match pathway → due-diligence checklist → site-visit plan → hand-off.
It is rule-based and runs in the browser, using the company's own buyer-guide content.
It never invents listings, prices or availability.
Hand-off options: prefilled email, prefilled contact form, call, copy, or save as PDF.

## Before going live
- The contact form opens the visitor's email app (mailto) because the original site had no backend.
  To store leads automatically, connect it to a form service or CRM.
- `_redirects` maps the old URLs (/about/, /blog/…, /menu/) to the new pages (Netlify / Cloudflare Pages format).
- The contact form offers "WhatsApp" as a contact preference. Confirm that +91 82476 65909 is on WhatsApp, or remove that option.
