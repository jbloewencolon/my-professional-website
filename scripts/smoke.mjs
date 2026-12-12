// Browser smoke test for the built site (run after `npm run build`).
// Serves dist/ the way GitHub Pages does (directory URLs redirect to a
// trailing slash, unknown paths get 404.html) and checks, in Chromium, that
// every route still shows the right page after JavaScript has run.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const DIST = join(ROOT, "dist");
const SITE = "https://jordanloewencolon.com";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".md": "text/markdown; charset=utf-8",
  ".webp": "image/webp", ".avif": "image/avif", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".xml": "application/xml", ".txt": "text/plain" };

await import(pathToFileURL(join(ROOT, "content/routes.js")).href);
const ROUTES = globalThis.SITE_ROUTES;

// ponytail: mimics only the GitHub Pages behaviours the site depends on.
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let file = normalize(join(DIST, path));
  if (!file.startsWith(DIST)) { res.writeHead(400).end(); return; }
  try {
    if ((await stat(file)).isDirectory()) {
      if (!path.endsWith("/")) { res.writeHead(301, { Location: path + "/" }).end(); return; }
      file = join(file, "index.html");
    }
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": TYPES[extname(file)] || "application/octet-stream" }).end(body);
  } catch {
    res.writeHead(404, { "Content-Type": TYPES[".html"] }).end(await readFile(join(DIST, "404.html")));
  }
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;

const failures = [];
const fail = (msg) => failures.push(msg);
const browser = await chromium.launch();
// A step that throws (e.g. a missing element) is recorded, not fatal.
const step = (name, fn) => fn().catch((e) => fail(`${name}: ${e.message.split("\n")[0]}`));

async function open(viewport) {
  const page = await browser.newPage({ viewport });
  page.setDefaultTimeout(5000);
  page.problems = [];
  // Offline-safe: third-party requests (fonts, etc.) are blocked and ignored.
  await page.route("**/*", (r) => (r.request().url().startsWith(ORIGIN) ? r.continue() : r.abort()));
  page.on("pageerror", (e) => page.problems.push("pageerror: " + e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && (m.location().url || "").startsWith(ORIGIN)) page.problems.push("console: " + m.text());
  });
  page.on("response", (r) => {
    if (r.url().startsWith(ORIGIN) && r.status() >= 400 && !r.request().isNavigationRequest()) page.problems.push(`${r.status()} ${r.url()}`);
  });
  return page;
}

async function state(page) {
  return page.evaluate(() => ({
    path: location.pathname,
    subpage: document.querySelector(".site")?.dataset.subpage,
    h1: document.querySelector("h1")?.textContent.trim(),
    canonical: document.querySelector('link[rel="canonical"]')?.href,
  }));
}

const desktop = await open({ width: 1440, height: 900 });

// Every route, in both URL forms.
for (const route of ROUTES) {
  const forms = route.path === "/" ? ["/", "/index.html"] : [route.path, route.path + "/", route.path + "/index.html"];
  for (const url of forms) {
    desktop.problems.length = 0;
    await desktop.goto(ORIGIN + url, { waitUntil: "networkidle" });
    await desktop.waitForTimeout(300);
    const s = await state(desktop);
    if (s.subpage !== route.key) fail(`${url}: shows "${s.subpage}", expected "${route.key}"`);
    if (route.key !== "home" && (s.path === "/" || s.path === "")) fail(`${url}: URL was rewritten to Home`);
    if (!s.h1) fail(`${url}: no h1`);
    if (s.canonical !== SITE + route.path) fail(`${url}: canonical ${s.canonical}`);
    desktop.problems.forEach((p) => fail(`${url}: ${p}`));
  }
}

// Unknown path → 404 page with a 404 status.
await step("404", async () => {
  const res = await desktop.goto(ORIGIN + "/no/such/page", { waitUntil: "networkidle" });
  const s = await state(desktop);
  if (res.status() !== 404 || s.subpage !== "notfound") fail(`/no/such/page: status ${res.status()}, page "${s.subpage}"`);
});

// Header link → new document; Back returns to the previous page.
await step("header navigation", async () => {
  await desktop.goto(ORIGIN + "/work/projects/", { waitUntil: "networkidle" });
  await desktop.click('.site-nav a[href="/speaking"]');
  await desktop.waitForLoadState("networkidle");
  let s = await state(desktop);
  if (s.subpage !== "speaking" || s.canonical !== SITE + "/speaking") fail(`nav to Speaking: ${JSON.stringify(s)}`);
  await desktop.goBack({ waitUntil: "networkidle" });
  s = await state(desktop);
  if (s.subpage !== "work/projects") fail(`Back after nav: shows "${s.subpage}"`);
});

// Press download is published.
await step("press download", async () => {
  await desktop.goto(ORIGIN + "/contact/", { waitUntil: "networkidle" });
  const href = await desktop.getAttribute('a[href$=".md"]', "href");
  const res = await desktop.request.get(ORIGIN + href);
  if (res.status() !== 200) fail(`press download ${href}: ${res.status()}`);
});

// Mobile menu: opens, Escape closes and returns focus, a link navigates.
const mobile = await open({ width: 375, height: 812 });
await step("mobile menu", async () => {
  await mobile.goto(ORIGIN + "/", { waitUntil: "networkidle" });
  const toggle = mobile.locator(".nav-toggle");
  await toggle.click();
  if ((await toggle.getAttribute("aria-expanded")) !== "true") fail("mobile menu did not open");
  await mobile.keyboard.press("Escape");
  if ((await toggle.getAttribute("aria-expanded")) !== "false") fail("Escape did not close the mobile menu");
  if (!(await toggle.evaluate((el) => el === document.activeElement))) fail("focus did not return to the menu button");
  if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click();
  await mobile.click('.site-nav a[href="/contact"]');
  await mobile.waitForLoadState("networkidle");
  const s = await state(mobile);
  if (s.subpage !== "contact") fail(`mobile nav to Contact: shows "${s.subpage}"`);
});
mobile.problems.forEach((p) => fail(`mobile: ${p}`));

await browser.close();
server.close();

if (failures.length) {
  console.error(failures.map((f) => "✗ " + f).join("\n"));
  process.exit(1);
}
console.log(`Smoke test passed: ${ROUTES.length} routes × URL forms, 404, navigation, press download, mobile menu.`);
