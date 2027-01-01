// Serves the site from files bundled into the Worker (see deploy.sh), and counts steps on the decal page.
import { DurableObject } from "cloudflare:workers";
import html from "./index.html";
import repair from "./repair-costs.html";
import parts from "./parts.js.txt";
import crash from "./crash.jpg.bin";
import battery from "./battery-finder.html";
import batteries from "./batteries.js.txt";
import batteryImg from "./battery.jpg.bin";
import decalPage from "./decals.html";
import decals from "./decals.js.txt";
import glyphs from "./glyphs.js.txt";
import fontLicenses from "./FONT-LICENSES.txt";
import side from "./side.jpg.bin";
import gear from "./gear.js.txt";
import hero from "./hero.jpg.bin";
import heat from "./heat.jpg.bin";
import bench from "./bench.jpg.bin";
import i32 from "./icon-32.png.bin";
import i180 from "./icon-180.png.bin";
const HTML = "text/html; charset=utf-8", JS = "text/javascript; charset=utf-8";
const F = {
  "/": [html, HTML],
  "/repair-costs.html": [repair, HTML],
  "/parts.js": [parts, JS],
  "/img/crash.jpg": [crash, "image/jpeg"],
  "/battery-finder.html": [battery, HTML],
  "/batteries.js": [batteries, JS],
  "/img/battery.jpg": [batteryImg, "image/jpeg"],
  "/decals.html": [decalPage, HTML],
  "/decals.js": [decals, JS],
  "/glyphs.js": [glyphs, JS],
  "/FONT-LICENSES.txt": [fontLicenses, "text/plain; charset=utf-8"],
  "/img/side.jpg": [side, "image/jpeg"],
  "/gear.js": [gear, JS],
  "/img/hero.jpg": [hero, "image/jpeg"],
  "/img/heat.jpg": [heat, "image/jpeg"],
  "/img/bench.jpg": [bench, "image/jpeg"],
  "/img/icon-32.png": [i32, "image/png"],
  "/img/icon-180.png": [i180, "image/png"],
};
const STEPS = ["visit", "design", "buy"], STYLES = ["speed", "stencil", "burst"];
// One row per day, step and style. Nothing about the visitor is stored.
export class Tally extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS tally (day TEXT, step TEXT, style TEXT, n INTEGER, PRIMARY KEY (day, step, style))");
  }
  add(day, step, style) {
    this.ctx.storage.sql.exec("INSERT INTO tally VALUES (?, ?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1", day, step, style);
  }
  all() { return this.ctx.storage.sql.exec("SELECT day, step, style, n FROM tally ORDER BY day DESC, step, style").toArray(); }
}
const tally = (env) => env.TALLY.get(env.TALLY.idFromName("decals"));
const plain = (text, status) => new Response(text, { status, headers: { "cache-control": "no-store" } });

async function count(req, env, url) {
  if (req.headers.get("origin") !== url.origin || +(req.headers.get("content-length") || 0) > 200) return plain("Bad request", 400);
  const b = await req.json().catch(() => null);
  if (!b || !STEPS.includes(b.step) || !STYLES.includes(b.style)) return plain("Bad request", 400);
  await tally(env).add(new Date().toISOString().slice(0, 10), b.step, b.style);
  return new Response(null, { status: 204 });
}
export default {
  async fetch(req, env) {
    const u = new URL(req.url), p = u.pathname;
    if (u.hostname.endsWith(".workers.dev")) return Response.redirect("https://rc.trovanc.com" + p + u.search, 301);
    if (p === "/count" && req.method === "POST") return count(req, env, u);
    if (req.method !== "GET" && req.method !== "HEAD") return plain("Method not allowed", 405);
    // Owner only: /stats?key=STATS_KEY
    if (p === "/stats" && env.STATS_KEY && u.searchParams.get("key") === env.STATS_KEY)
      return Response.json(await tally(env).all(), { headers: { "cache-control": "no-store", "referrer-policy": "no-referrer", "x-robots-tag": "noindex" } });
    const f = F[p === "/index.html" ? "/" : p] || F[p + ".html"];
    if (!f) return plain("Not found", 404);
    return new Response(req.method === "HEAD" ? null : f[0], { headers: {
      "content-type": f[1], "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin",
      "cache-control": p.startsWith("/img/") ? "public, max-age=86400" : "public, max-age=300" } });
  },
};
