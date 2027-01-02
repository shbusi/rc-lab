// Serves the site from files bundled into the Worker (see deploy.sh), counts visits and clicks, and keeps the weekly board of the build game.
import { DurableObject } from "cloudflare:workers";
import F from "./files.js"; // path -> [contents, type], written by deploy.sh
import B from "./rules.js"; // build.js, wrapped by deploy.sh
import { makeBoard } from "./board.js";
const PAGES = ["gearing", "batteries", "repairs", "decals", "prints", "build", "fuels"], STYLES = ["speed", "stencil", "burst"];
const STEPS = { visit: PAGES, shop: PAGES, design: STYLES, buy: STYLES, free: ["prints"], files: ["prints"], shipped: ["prints"], built: ["build"], race: ["build"], link: ["build"], drive: ["build"], made: ["build"], found: ["build"], card: ["build"], join: ["build"] };
// One row per day, step and page or lettering style. Nothing about the visitor is stored.
export class Tally extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS tally (day TEXT, step TEXT, style TEXT, n INTEGER, PRIMARY KEY (day, step, style))");
    this.board = makeBoard((q, ...a) => ctx.storage.sql.exec(q, ...a).toArray(), B); this.busy = new Map();
  }
  add(day, step, style) {
    this.ctx.storage.sql.exec("INSERT INTO tally VALUES (?, ?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1", day, step, style);
  }
  // The board lives in its own copy of this class. Addresses are only held in memory, for ten minutes, to stop floods.
  view(who, owner) { return this.board.view(who, Date.now(), owner); }
  leave(who) { this.board.leave(who); }
  hide(who) { this.board.hide(who); }
  enter(who, build, run, from) {
    const now = Date.now(); for (const [k, v] of this.busy) if (now - v.t > 6e5) this.busy.delete(k);
    const v = this.busy.get(from) || { t: now, n: 0 }; this.busy.set(from, v); if (++v.n > 60) return { error: "slow" };
    return this.board.add(who, build, run, now);
  }
  all() { return this.ctx.storage.sql.exec("SELECT day, step, style AS what, n FROM tally ORDER BY day DESC, step, style").toArray(); }
}
const tally = (env) => env.TALLY.get(env.TALLY.idFromName("decals"));
const week = (env) => env.TALLY.get(env.TALLY.idFromName("board"));
const plain = (text, status) => new Response(text, { status, headers: { "cache-control": "no-store" } });

async function count(req, env, url) {
  if (req.headers.get("origin") !== url.origin || +(req.headers.get("content-length") || 0) > 200) return plain("Bad request", 400);
  const b = await req.json().catch(() => null);
  if (!b || !Object.hasOwn(STEPS, b.step) || !STEPS[b.step].includes(b.what)) return plain("Bad request", 400);
  await tally(env).add(new Date().toISOString().slice(0, 10), b.step, b.what);
  return new Response(null, { status: 204 });
}
// GET reads the board, POST adds a drive, DELETE takes a player off. The player's key stays in their browser: only a hash of it is kept.
async function board(req, env, url) {
  const answer = (o, status = 200) => Response.json(o, { status, headers: { "cache-control": "no-store", "referrer-policy": "no-referrer" } });
  const owner = !!env.STATS_KEY && url.searchParams.get("key") === env.STATS_KEY, hex = /^[0-9a-f]{32}$/;
  if (owner && req.method === "DELETE" && hex.test(url.searchParams.get("who"))) { await week(env).hide(url.searchParams.get("who")); return answer({ hidden: true }); }
  if (req.method !== "GET" && (req.headers.get("origin") !== url.origin || +(req.headers.get("content-length") || 0) > 600)) return answer({ error: "bad" }, 400);
  const id = req.headers.get("x-player") || "", known = /^[0-9a-f-]{36}$/.test(id);
  const who = known ? [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(id)))].slice(0, 16).map((x) => x.toString(16).padStart(2, "0")).join("") : null;
  if (req.method === "GET") return answer(await week(env).view(who, owner));
  if (!who) return answer({ error: "bad" }, 400);
  if (req.method === "DELETE") { await week(env).leave(who); return answer({ left: true }); }
  const b = await req.json().catch(() => null); if (!b || typeof b.build !== "string") return answer({ error: "bad" }, 400);
  const out = await week(env).enter(who, b.build, b.run || [b.got], req.headers.get("cf-connecting-ip") || "");
  return answer(out, out.error ? { name: 422, slow: 429, full: 503 }[out.error] || 400 : 200);
}
export default {
  async fetch(req, env) {
    const u = new URL(req.url), p = u.pathname;
    if (u.hostname.endsWith(".workers.dev")) return Response.redirect("https://rc.trovanc.com" + p + u.search, 301);
    if (p === "/count" && req.method === "POST") return count(req, env, u);
    if (p === "/board" && ["GET", "POST", "DELETE"].includes(req.method)) return board(req, env, u);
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
