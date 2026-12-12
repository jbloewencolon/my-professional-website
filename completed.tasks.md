# Completed Tasks

## Round 1: Core Fixes & Fundamentals

- [x] **Proofread all copy** — Fixed 8 typos across site.jsx (convesations, Repitition, Developong, Tech Polic, garbled Reality Technologies sentence)
- [x] **Remove all "Pending" badges** — Deleted 5 `<span className="pending">` elements from Work pages
- [x] **Replace stale flyer** — Swapped "Upcoming · April 22" with Berlin 2025 talk photo
- [x] **Add accessibility stack** — Implemented `:focus-visible`, skip link (`#main-content`), and `prefers-reduced-motion` guard on epigraph animation
- [x] **Add SEO metadata** — Full OG/Twitter cards, canonical, favicon SVG (`#1A2A38` ink-blue with clay `#D26545` "J")
- [x] **Reconcile date inconsistencies & remove dead code** — Deleted `WORK` array, `Work` component, `WorkFlat`, `HomeRecentlyBuilt`, `HomeInConversation`, and homerecent ternary branch
- [x] **Switch to pathname routing with per-page titles** — Removed hash routing, added `popstate` listener, implemented `PAGE_TITLES` map, updated all hrefs from `#page` to `/page`, added `document.title` updates per page
- [x] **Update build metadata** — Added `netlify.toml` SPA fallback redirect (`/* → /index.html`)

## Round 2: SEO, Mobile, AISEO & Build-Time Prerendering

- [x] **Build-time SSR prerendering** — Implemented full pipeline using `react-dom/server` and `renderToString`; generated 8 prerendered `dist/*/index.html` files with injected per-route content; fixed dynamic require error by using `external: ["react", "react-dom"]` in esbuild config
- [x] **JSON-LD structured data** — Added Person schema (all pages) and Service schema (speaking page); proper organization, affiliation, and expertise descriptions
- [x] **sitemap.xml generation** — Auto-generated with all 8 routes, proper priorities (1.0 for home, 0.9 for speaking/about, 0.8 for others), change frequencies
- [x] **Mobile hamburger nav** — Added `.nav-toggle` button with `.bar` elements; collapsible nav with `aria-expanded` and `aria-label`; nav closes on navigation
- [x] **Tap target enlargement** — Ensured all interactive elements ≥44px height on mobile (nav links, footer links, contact links, back links)
- [x] **robots.txt bot policy** — Allow search-time AI crawlers (OAI-SearchBot, PerplexityBot, YouBot); block training crawlers (GPTBot, CCBot, anthropic-ai, Claude-Web, Google-Extended, Bytespider, Diffbot, omgili)
- [x] **llms.txt AISEO file** — Created `/llms.txt` for LLM discoverability with Jordan's identity, expertise, services, affiliations, and links
- [x] **Per-route metadata injection** — Title, description, canonical, OG, Twitter cards, JSON-LD, and portrait preload (home/about only)
- [x] **SRI bundle hashing** — Hashed JS/CSS with SHA-256 (10-char slug), SHA-384 for integrity attributes
- [x] **SSR-safe state initialization** — Updated `useState` to detect `window.__INITIAL_PAGE__` or `window.location.pathname` to ensure correct page renders on both SSR and client hydration

### Verification
All 8 routes verified:
- Root `<div class="site">` renders with full content
- JSON-LD schemas injected correctly
- Portrait preload only on home/about
- Sitemap has 8 entries
- Service LD only on speaking page

## Round 3: Events & Photos

- [x] Talk photos live on the talk entries in `content/work.js`; Home, Work, Publications and Speaking margins (and the mobile inline photo) render the newest 3 from one component
- [x] Fixed photo 404s on nested routes (relative `images/` paths -> root-absolute) and wrong flyer dimensions
- [x] Added `upcoming` events (Home, Speaking, Publications; auto-expire after their date)
- [x] Talk/publication counts in the Publications margin are computed
- [x] `npm run check` validates photo alt text/files and upcoming-event shape
- [x] Removed dead `img` field; banner served as webp; build no longer publishes raw jpg/png, Bios.txt, manifest.json


- [x] Added Aspen Policy Academy Demo Day (Nov 10, 2026) COMPASS talk: margin photo + wide photo under the Publications row, photographer credit, Home "Recently" entry; talk titles can now link (`href`) and carry a `wide` photo

## Round 4: Audit 2026-12-12 — Sections 01 (Engineering & security) and 02 (Risk & accessibility)

- [x] Removed the superseded July positioning audit (`positioning-audit.md`)
- [x] Plain links instead of client-side navigation: each route is its own prerendered document (fixes trailing-slash URLs falling back to Home, stale canonical after navigation, broken Cmd/Ctrl-click, focus left on body)
- [x] One path parser `SITE_PAGE_FROM_PATH` in `content/routes.js` (`/x`, `/x/`, `/x/index.html`; unknown → 404 page); `dist/404.html` is prerendered and `noindex`
- [x] Root-absolute image paths; `check-dist` fails on any relative `src`/`href`
- [x] `hydrateRoot` over the prerendered markup (unbuilt dev page still uses `createRoot`); no hydration errors on any route
- [x] Build: template markers in `index.html`, every template edit asserted to match exactly once; JSON-LD `<`/`>`/`&` escaped; title/description attribute-encoded
- [x] Email and Calendly URL defined once in `content/text.js`
- [x] Design editor (`tweaks-panel.jsx`, its `postMessage` listeners) excluded from production; design defaults baked into `<html data-*>`; `check-dist` asserts editor strings are absent
- [x] CI: checks and browser smoke test run on every PR with read-only permissions; Pages/OIDC write only on the deploy job; actions pinned to commit SHAs
- [x] `scripts/smoke.mjs`: GitHub-Pages-like server + Chromium; every route in all URL forms, 404, header nav + Back, press download, mobile menu (Escape + focus return). Fails on the previous code, passes now
- [x] sharp 0.34.5 → 0.35.6 (`npm audit`: 0 vulnerabilities); image script output identical on disposable copies (names, dimensions, bytes, pixels)
- [x] Contrast: `--clay-text` #E0764F → #E88560 (4.09 → 4.74:1); Press/Projects sub-nav ink .75 → .85 alpha (3.9 → 4.78:1)
- [x] JLC wordmark accessible name starts with "JLC"; Work pages use sequential headings (computed styles unchanged)
- [x] Escape closes the mobile menu and returns focus to its button
- [x] axe (WCAG 2 A/AA + best practice) on all 8 pages at 375 and 1440 px: 10 violations before, 0 after

## Round 5: Self-hosted fonts, archived themes

- [x] Fonts self-hosted in `fonts/` (Fraunces, Source Serif 4, JetBrains Mono; latin + latin-ext; OFL licences included; provenance in `fonts/README.md`)
- [x] Weight axes narrowed to the weights used (400–600; mono 400–500): 15–35% smaller files
- [x] Measured on Home, About, Speaking: font transfer 556 KB → 424 KB, third-party font hosts 2 → 0, layout shift unchanged (0.010 / 0.003 / 0.005); screenshots of 4 pages show identical text rendering
- [x] Theme variants (paper mode, cool palette, alternative faces, name/J treatments, stripe off) moved verbatim to `archive/theme-variants.css`; `site.css` −6.5 KB
- [x] Design editor (`tweaks-panel.jsx`), its defaults and controls, "surfaced" al colibrí notes and flat-nav labels moved to `archive/`
- [x] `check-dist` fails if Google Fonts returns, a font file is missing, or archived variants reappear in the CSS
- [x] `npm run check`, smoke test and axe (8 pages × 2 widths, 0 violations) pass

