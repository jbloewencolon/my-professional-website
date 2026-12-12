import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const DIST = join(ROOT, "dist");
const SITE = "https://jordanloewencolon.com";

await import(pathToFileURL(join(ROOT, "content/routes.js")).href);
const routes = globalThis.SITE_ROUTES.map((route) => route.path);
const keyFor = Object.fromEntries(globalThis.SITE_ROUTES.map((route) => [route.path, route.key]));

// The one path parser the client uses for every URL form.
const pageFromPath = globalThis.SITE_PAGE_FROM_PATH;
for (const [path, key] of [["/", "home"], ["/index.html", "home"], ["/speaking", "speaking"], ["/speaking/", "speaking"],
  ["/speaking/index.html", "speaking"], ["/work/press/", "work/press"], ["/nope", "notfound"], ["/work/nope/", "notfound"]]) {
  if (pageFromPath(path) !== key) throw new Error(`SITE_PAGE_FROM_PATH("${path}") = "${pageFromPath(path)}", expected "${key}"`);
}

function pageFile(route) {
  return route === "/"
    ? join(DIST, "index.html")
    : join(DIST, ...route.slice(1).split("/"), "index.html");
}

function fail(message) {
  throw new Error(message);
}

await stat(DIST);

const sitemap = await readFile(join(DIST, "sitemap.xml"), "utf8");

for (const route of routes) {
  const file = pageFile(route);
  const html = await readFile(file, "utf8");
  const canonical = SITE + route;

  if (/unpkg\.com|text\/babel|react\.development|babel\.min\.js|window\.__INITIAL_PAGE__/.test(html)) {
    fail(`${route}: dev-only script leaked into dist`);
  }
  if (!html.includes(`<link rel="canonical" href="${canonical}" />`)) {
    fail(`${route}: missing canonical`);
  }
  if (!sitemap.includes(`<loc>${canonical}</loc>`)) {
    fail(`${route}: missing sitemap entry`);
  }
  if ((html.match(/<h1\b/g) || []).length !== 1) {
    fail(`${route}: expected one h1`);
  }
  if (!html.includes(`data-subpage="${keyFor[route]}"`)) {
    fail(`${route}: prerendered page is not "${keyFor[route]}"`);
  }
  if (/\s(src|href|srcset)="(?!\/|https?:|mailto:|#|data:)/i.test(html)) {
    fail(`${route}: relative asset or link path (breaks on nested URLs)`);
  }
  for (const [, json] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    if (/[<>]/.test(json)) fail(`${route}: unescaped < or > in JSON-LD`);
    JSON.parse(json);
  }
}

// Talk photos: file must be published and must carry alt text.
await import(pathToFileURL(join(ROOT, "content/work.js")).href);
for (const t of globalThis.SITE_WORK_CONTENT.talks) {
  const p = t.photo;
  if (!p) continue;
  if (!p.alt || !p.w || !p.h || !p.tag || !p.short) fail(`talk photo "${p.src}": needs alt, w, h, tag, short`);
  for (const f of [p.src, p.avif].filter(Boolean)) await stat(join(DIST, f)).catch(() => fail(`talk photo missing from dist: ${f}`));
}
for (const e of globalThis.SITE_WORK_CONTENT.upcoming) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date) || !e.title || !e.venue) fail(`upcoming event needs ISO date, title, venue: ${JSON.stringify(e)}`);
}

const notFound = await readFile(join(DIST, "404.html"), "utf8");
if (!notFound.includes('data-subpage="notfound"') || !notFound.includes('content="noindex"')) fail("404.html missing or indexable");

const home = await readFile(join(DIST, "index.html"), "utf8");
if (!/href="\/site\.[a-f0-9]{10}\.css" integrity="sha384-[^"]+"/.test(home)) {
  fail("missing hashed CSS with SRI");
}
if (!/src="\/app\.[a-f0-9]{10}\.js" integrity="sha384-[^"]+"/.test(home)) {
  fail("missing hashed JS with SRI");
}

// The design-tool editor (tweaks-panel.jsx) must not ship.
const appJs = await readFile(join(DIST, home.match(/src="\/(app\.[a-f0-9]{10}\.js)"/)[1]), "utf8");
if (/__edit_mode|__deck_rail_visible/.test(appJs)) fail("design editor code leaked into the production bundle");
// Fonts are self-hosted: no third-party font requests, every url() in the CSS is published.
if (/fonts\.(googleapis|gstatic)\.com/.test(home)) fail("page still loads Google Fonts");
const cssFile = home.match(/href="\/(site\.[a-f0-9]{10}\.css)"/)[1];
const fontUrls = [...(await readFile(join(DIST, cssFile), "utf8")).matchAll(/url\(([^)]+)\)/g)].map((m) => m[1].replace(/["']/g, ""));
if (!fontUrls.length) fail("no @font-face sources in the CSS");
for (const u of fontUrls) await stat(join(DIST, u)).catch(() => fail(`CSS references a missing file: ${u}`));
if (/\[data-mode="paper"\]|data-palette=/.test(await readFile(join(DIST, cssFile), "utf8"))) fail("archived theme variants leaked back into the CSS");

console.log(`Checked ${routes.length} prerendered routes.`);
