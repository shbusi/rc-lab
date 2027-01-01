// Serves the site from files bundled into the Worker (see deploy.sh), and counts visits and clicks.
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
import prints from "./prints.html";
import counter from "./count.js.txt";
import pinionTray from "./pinion-tray.stl.bin";
import printsImg from "./prints.jpg.bin";
import printPinion from "./print-pinion.jpg.bin";
import printTeardown from "./print-teardown.jpg.bin";
import printDriver from "./print-driver.jpg.bin";
import printShock from "./print-shock.jpg.bin";
import printWheel from "./print-wheel.jpg.bin";
import printBattery from "./print-battery.jpg.bin";
import printStand from "./print-stand.jpg.bin";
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
  "/prints.html": [prints, HTML],
  "/count.js": [counter, JS],
  "/prints/pinion-tray.stl": [pinionTray, "model/stl"],
  "/img/prints.jpg": [printsImg, "image/jpeg"],
  "/img/print-pinion.jpg": [printPinion, "image/jpeg"],
  "/img/print-teardown.jpg": [printTeardown, "image/jpeg"],
  "/img/print-driver.jpg": [printDriver, "image/jpeg"],
  "/img/print-shock.jpg": [printShock, "image/jpeg"],
  "/img/print-wheel.jpg": [printWheel, "image/jpeg"],
  "/img/print-battery.jpg": [printBattery, "image/jpeg"],
  "/img/print-stand.jpg": [printStand, "image/jpeg"],
  "/gear.js": [gear, JS],
  "/img/hero.jpg": [hero, "image/jpeg"],
  "/img/heat.jpg": [heat, "image/jpeg"],
  "/img/bench.jpg": [bench, "image/jpeg"],
  "/img/icon-32.png": [i32, "image/png"],
  "/img/icon-180.png": [i180, "image/png"],
};
const PAGES = ["gearing", "batteries", "repairs", "decals", "prints"], STYLES = ["speed", "stencil", "burst"];
const STEPS = { visit: PAGES, shop: PAGES, design: STYLES, buy: STYLES, free: ["prints"], files: ["prints"], shipped: ["prints"] };
// One row per day, step and page or lettering style. Nothing about the visitor is stored.
export class Tally extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS tally (day TEXT, step TEXT, style TEXT, n INTEGER, PRIMARY KEY (day, step, style))");
  }
  add(day, step, style) {
    this.ctx.storage.sql.exec("INSERT INTO tally VALUES (?, ?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1", day, step, style);
  }
  all() { return this.ctx.storage.sql.exec("SELECT day, step, style AS what, n FROM tally ORDER BY day DESC, step, style").toArray(); }
}
const tally = (env) => env.TALLY.get(env.TALLY.idFromName("decals"));
const plain = (text, status) => new Response(text, { status, headers: { "cache-control": "no-store" } });

async function count(req, env, url) {
  if (req.headers.get("origin") !== url.origin || +(req.headers.get("content-length") || 0) > 200) return plain("Bad request", 400);
  const b = await req.json().catch(() => null);
  if (!b || !Object.hasOwn(STEPS, b.step) || !STEPS[b.step].includes(b.what)) return plain("Bad request", 400);
  await tally(env).add(new Date().toISOString().slice(0, 10), b.step, b.what);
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
