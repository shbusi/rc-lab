// Serves the site from files bundled into the Worker (see deploy.sh), and counts visits and clicks.
import { DurableObject } from "cloudflare:workers";
import F from "./files.js"; // path -> [contents, type], written by deploy.sh
const PAGES = ["gearing", "batteries", "repairs", "decals", "prints", "build"], STYLES = ["speed", "stencil", "burst"];
const STEPS = { visit: PAGES, shop: PAGES, design: STYLES, buy: STYLES, free: ["prints"], files: ["prints"], shipped: ["prints"], built: ["build"], race: ["build"], link: ["build"], drive: ["build"], made: ["build"], found: ["build"], card: ["build"] };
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
    // Cloudflare compresses text by itself, but not 3D models.
    const zip = p.endsWith(".glb") && /\bgzip\b/.test(req.headers.get("accept-encoding") || "");
    const body = req.method === "HEAD" ? null : zip ? new Response(f[0]).body.pipeThrough(new CompressionStream("gzip")) : f[0];
    return new Response(body, { ...(zip && { encodeBody: "manual" }), headers: {
      ...(zip && { "content-encoding": "gzip", vary: "accept-encoding" }),
      "content-type": f[1], "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin",
      "cache-control": /^\/(img|fonts|models|sounds)\//.test(p) ? "public, max-age=86400" : "public, max-age=300" } });
  },
};
