import { build } from "esbuild";
import { readFile, writeFile, mkdir, cp, rm, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = fileURLToPath(new URL(".", import.meta.url));
const DIST = join(ROOT, "dist");
const SITE_URL = "https://jordanloewencolon.com";
const CUSTOM_DOMAIN = "jordanloewencolon.com";

// tweaks-panel.jsx (the design-tool editor and its postMessage listeners) is
// loaded only by the unbuilt index.html; production gets this inert stub.
const TWEAKS_STUB = "tweaks-stub";
const SOURCE_FILES = ["content/routes.js", "content/text.js", "content/work.js", TWEAKS_STUB, "site-work.jsx", "site.jsx"];
const TWEAKS_STUB_SRC = `
function useTweaks(defaults) { return [defaults, () => {}]; }
const TweaksPanel = () => null, TweakSection = () => null, TweakRadio = () => null,
      TweakSelect = () => null, TweakToggle = () => null;
`;
const STATIC_COPY  = ["images", "robots.txt", ".well-known", "llms.txt", "bio-and-headshot-pack-jordan-loewen-colon.md"];

await import(pathToFileURL(join(ROOT, "content/routes.js")).href);
const ROUTES = globalThis.SITE_ROUTES;
if (!Array.isArray(ROUTES) || ROUTES.length === 0) {
  throw new Error("No routes loaded from content/routes.js");
}

// ── JSON-LD schemas ──────────────────────────────────────────────────────────
const PERSON_LD = {
  "@context": "https://schema.org",
  "@type": "Person",
  "name": "Jordan Loewen-Colón",
  "url": SITE_URL + "/",
  "image": SITE_URL + "/images/portrait-window.jpg",
  "jobTitle": "Responsible AI Strategist",
  "description": "Indigenous Taíno technologist and Responsible AI strategist working at the intersection of AI, culture, new media, and data justice.",
  "sameAs": [
    "https://www.linkedin.com/in/jordanloewencolon/",
    "https://github.com/jbloewencolon",
    "https://smith.queensu.ca/",
    "https://hbr.org/search?term=Jordan+Loewen-Col%C3%B3n"
  ],
  "affiliation": {
    "@type": "CollegeOrUniversity",
    "name": "Queen's University",
    "url": "https://smith.queensu.ca/"
  },
  "alumniOf": [
    { "@type": "CollegeOrUniversity", "name": "Syracuse University" },
    { "@type": "CollegeOrUniversity", "name": "Princeton Theological Seminary" }
  ],
  "knowsAbout": [
    "Artificial Intelligence", "Indigenous Data Sovereignty",
    "AI Ethics", "Technology Policy", "Responsible AI", "Data Justice"
  ]
};

const SERVICE_LD = {
  "@context": "https://schema.org",
  "@type": "Service",
  "name": "Keynotes, Workshops & Advisory — Jordan Loewen-Colón",
  "provider": { "@type": "Person", "name": "Jordan Loewen-Colón", "url": SITE_URL + "/" },
  "serviceType": "Speaking and Consulting",
  "areaServed": "Worldwide",
  "description": "Keynotes, workshops, advisory, and consulting on responsible AI, Indigenous data sovereignty, and AI ethics.",
  "offers": [
    { "@type": "Offer", "name": "Keynote",
      "priceSpecification": { "@type": "PriceSpecification", "minPrice": 5000, "maxPrice": 15000, "priceCurrency": "USD" } },
    { "@type": "Offer", "name": "Workshop (per day)",
      "priceSpecification": { "@type": "PriceSpecification", "minPrice": 4000, "maxPrice": 12000, "priceCurrency": "USD" } },
    { "@type": "Offer", "name": "Advisory Retainer",
      "description": "Quarterly retainer for teams building or governing AI systems." }
  ]
};

// ── Helpers ──────────────────────────────────────────────────────────────────
async function exists(p) {
  try { await stat(p); return true; } catch { return false; }
}

function hashName(prefix, ext, buffer) {
  const short = createHash("sha256").update(buffer).digest("hex").slice(0, 10);
  return {
    name: `${prefix}.${short}.${ext}`,
    sri:  `sha384-${createHash("sha384").update(buffer).digest("base64")}`,
  };
}

// ── Setup ────────────────────────────────────────────────────────────────────
await rm(DIST, { recursive: true, force: true });
await mkdir(DIST, { recursive: true });

const sources = await Promise.all(SOURCE_FILES.map((f) => f === TWEAKS_STUB ? TWEAKS_STUB_SRC : readFile(join(ROOT, f), "utf8")));

// ── Client JS bundle ─────────────────────────────────────────────────────────
const clientEntry = `
import * as React from "react";
import * as ReactDOMClient from "react-dom/client";
globalThis.React = React;
globalThis.ReactDOM = ReactDOMClient;
${sources.join("\n")}
`;

const jsBuild = await build({
  stdin: { contents: clientEntry, loader: "jsx", resolveDir: ROOT },
  bundle: true, minify: true, format: "iife", target: ["es2020"],
  write: false, legalComments: "none", jsx: "transform",
  define: { "process.env.NODE_ENV": '"production"' },
});
const jsBuffer = jsBuild.outputFiles[0].contents;
const js = hashName("app", "js", jsBuffer);
await writeFile(join(DIST, js.name), jsBuffer);

// ── CSS bundle ───────────────────────────────────────────────────────────────
const cssBuild = await build({
  entryPoints: [join(ROOT, "site.css")],
  bundle: true, minify: true, write: false,
  loader: { ".css": "css" },
});
const cssBuffer = cssBuild.outputFiles[0].contents;
const css = hashName("site", "css", cssBuffer);
await writeFile(join(DIST, css.name), cssBuffer);

// ── SSR bundle (Node.js, bundles React) ──────────────────────────────────────
const noop = "() => {}";
const ssrEntry = `
import React from "react";
import { renderToString } from "react-dom/server";

const noop = ${noop};

// Minimal browser-global shim for renderToString
if (typeof window === "undefined") {
  globalThis.window = {
    location: { pathname: "/" },
    matchMedia: () => ({ matches: false }),
    addEventListener: noop, removeEventListener: noop,
    scrollTo: noop, dispatchEvent: noop,
    __PRINT_MODE: true,
  };
  globalThis.document = {
    documentElement: { dataset: {}, style: {} },
    title: "",
    querySelector: () => null,
    getElementById: () => null,
    createElement: () => ({ style: {}, dataset: {}, textContent: "", appendChild: noop }),
    createTextNode: (t) => t,
    fonts: { ready: Promise.resolve() },
  };
  globalThis.localStorage = { getItem: () => null, setItem: noop };
  globalThis.ReactDOM     = { createRoot: () => ({ render: noop }), hydrateRoot: noop };
}

globalThis.React = React;
${sources.join("\n")}

export function renderPage(pageKey) {
  globalThis.window.location = { pathname: pageKey === "home" ? "/" : "/" + pageKey };
  globalThis.window.__INITIAL_PAGE__ = pageKey;
  return renderToString(React.createElement(App, {}));
}
`;

const ssrFile = join(ROOT, ".ssr-temp.mjs");
await build({
  stdin: { contents: ssrEntry, loader: "jsx", resolveDir: ROOT },
  bundle: true, platform: "node", format: "esm",
  write: true, outfile: ssrFile,
  jsx: "transform", legalComments: "none",
  define: { "process.env.NODE_ENV": '"production"' },
  // Keep react/react-dom as Node.js imports so their CJS internals
  // (which use dynamic require("stream") etc.) resolve at runtime.
  external: ["react", "react-dom"],
});

const { renderPage } = await import(pathToFileURL(ssrFile).href);

// ── Read HTML template ───────────────────────────────────────────────────────
const tpl = await readFile(join(ROOT, "index.html"), "utf8");
// Design defaults (TWEAK_DEFAULTS in site.jsx) become <html data-*> so the
// first paint already has the final theme, without waiting for JS.
const DESIGN_KEYS = ["mode", "palette", "stripe", "display", "namestyle", "jstyle", "uifont", "bodyfont", "navstyle"];
const designAttrs = DESIGN_KEYS.map((k) => ` data-${k}="${attr(globalThis.window.TWEAK_DEFAULTS[k])}"`).join("");

function attr(value) {
  return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// JSON inside <script> must not be able to close the tag.
function jsonForScript(value) {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}

// Every template edit must hit exactly once, so a changed index.html fails the build loudly.
function replaceOnce(html, pattern, value, label) {
  const hits = typeof pattern === "string" ? html.split(pattern).length - 1 : (html.match(new RegExp(pattern.source, pattern.flags + "g")) || []).length;
  if (hits !== 1) throw new Error(`index.html template: expected one ${label}, found ${hits}`);
  return html.replace(pattern, () => value);
}

function buildHTML(route, body) {
  const schemas = [PERSON_LD];
  if (route.key === "speaking") schemas.push(SERVICE_LD);
  const ldTags = schemas
    .map((s) => `<script type="application/ld+json">${jsonForScript(s)}</script>`)
    .join("\n");

  const portraitPreload = route.portrait
    ? `<link rel="preload" as="image" href="/images/portrait-window.webp" fetchpriority="high" />\n`
    : "";

  const canonical = SITE_URL + route.path;
  const title = attr(route.title);
  const desc = attr(route.desc);
  const edits = [
    [/<html lang="en">/, `<html lang="en"${designAttrs}>`, "<html> tag"],
    [/<!-- build:dev-start -->[\s\S]*?<!-- build:dev-end -->\n?/, "", "dev-script markers"],
    [/<link rel="stylesheet" href="site\.css" \/>/, `<link rel="stylesheet" href="/${css.name}" integrity="${css.sri}" crossorigin="anonymous" />`, "site.css link"],
    [/<!-- build:app-start -->[\s\S]*?<!-- build:app-end -->/, `<script src="/${js.name}" integrity="${js.sri}" crossorigin="anonymous" defer></script>`, "app-script markers"],
    [/<title>[^<]*<\/title>/, `<title>${title}</title>`, "<title>"],
    [/<meta name="description"[^>]*\/>/, `<meta name="description" content="${desc}" />`, "meta description"],
    [/<link rel="canonical"[^>]*\/>/, route.noindex ? `<meta name="robots" content="noindex" />` : `<link rel="canonical" href="${canonical}" />`, "canonical"],
    [/<meta property="og:title"[^>]*\/>/, `<meta property="og:title" content="${title}" />`, "og:title"],
    [/<meta property="og:description"[^>]*\/>/, `<meta property="og:description" content="${desc}" />`, "og:description"],
    [/<meta property="og:url"[^>]*\/>/, `<meta property="og:url" content="${canonical}" />`, "og:url"],
    [/<meta name="twitter:title"[^>]*\/>/, `<meta name="twitter:title" content="${title}" />`, "twitter:title"],
    [/<meta name="twitter:description"[^>]*\/>/, `<meta name="twitter:description" content="${desc}" />`, "twitter:description"],
    ["</head>", `${portraitPreload}${ldTags}\n</head>`, "</head>"],
    ['<div id="root"></div>', `<div id="root">${body}</div>`, "#root"],
  ];
  return edits.reduce((html, [pattern, value, label]) => replaceOnce(html, pattern, value, label), tpl);
}

// ── Prerender all routes ─────────────────────────────────────────────────────
for (const route of ROUTES) {
  const body = renderPage(route.key);
  const html = buildHTML(route, body);
  const outDir = route.key === "home" ? DIST : join(DIST, ...route.key.split("/"));
  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, "index.html"), html);
}

// GitHub Pages serves /404.html for any unknown path (with a 404 status).
await writeFile(join(DIST, "404.html"), buildHTML(
  { key: "notfound", path: "/404.html", title: "Page not found — Jordan Loewen-Colón", desc: "This page could not be found.", noindex: true },
  renderPage("notfound"),
));

// ── Sitemap ──────────────────────────────────────────────────────────────────
const today = new Date().toISOString().split("T")[0];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${ROUTES.map((r) => {
  const prio = r.key === "home" ? "1.0"
             : r.key === "speaking" || r.key === "about" ? "0.9"
             : "0.8";
  const freq = r.key === "home" || r.key === "work/publications" ? "monthly" : "yearly";
  return `  <url>\n    <loc>${SITE_URL}${r.path}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${freq}</changefreq>\n    <priority>${prio}</priority>\n  </url>`;
}).join("\n")}
</urlset>`;
await writeFile(join(DIST, "sitemap.xml"), sitemap);
await writeFile(join(DIST, ".nojekyll"), "");
await writeFile(join(DIST, "CNAME"), CUSTOM_DOMAIN + "\n");

// ── Static assets ────────────────────────────────────────────────────────────
for (const item of STATIC_COPY) {
  const src = join(ROOT, item);
  // Images: ship web formats only (no raw png/jpg sources, Bios.txt, manifest) — except the og:image jpg.
  const filter = item === "images" ? (f) => /(\.(webp|avif|svg)|portrait-window\.jpg|\/images)$/.test(f) : undefined;
  if (await exists(src)) await cp(src, join(DIST, item), { recursive: true, filter });
}

// Clean up SSR temp file
await rm(ssrFile, { force: true });

console.log(`Built: ${js.name} (${jsBuffer.length} B), ${css.name} (${cssBuffer.length} B)`);
console.log(`Prerendered: ${ROUTES.length} routes · sitemap.xml · JSON-LD on all pages`);
