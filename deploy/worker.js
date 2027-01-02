// Serves the site from files bundled into the Worker (see deploy.sh), counts visits and clicks, and keeps the weekly board of the build game and the owners' answers with their timestamps.
import { DurableObject } from "cloudflare:workers";
import F from "./files.js"; // path -> [contents, type], written by deploy.sh
import B from "./rules.js"; // build.js, wrapped by deploy.sh
import R from "./packs.js"; // batteries.js, wrapped by deploy.sh
import { makeBoard } from "./board.js";
import S from "./shapes.js"; // bodies.js, wrapped by deploy.sh
import { makeRecords } from "./records.js";
import { makeDesigns } from "./designs.js";
import P from "./bumper.js"; // the shared drawing and the simulations, wrapped by deploy.sh
import M from "./sims.js";
import { makeWork } from "./work.js";
const PAGES = ["gearing", "batteries", "repairs", "decals", "prints", "build", "fuels", "records", "factory", "bodies", "drawing", "sims", "swipe"], STYLES = ["speed", "stencil", "burst"];
const STEPS = { visit: PAGES, shop: PAGES, design: STYLES, buy: STYLES, free: ["prints"], files: ["prints"], shipped: ["prints"], built: ["build"], race: ["build"], link: ["build"], drive: ["build"], made: ["build"], found: ["build"], card: ["build"], join: ["build"], shift: ["factory"], publish: ["bodies"], vote: ["bodies"], wear: ["bodies"], measure: ["drawing"], version: ["drawing"], test: ["drawing"], check: ["sims"], crate: ["swipe"], job: ["swipe"], all: ["swipe"] };
// One row per day, step and page or lettering style. Nothing about the visitor is stored.
export class Tally extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS tally (day TEXT, step TEXT, style TEXT, n INTEGER, PRIMARY KEY (day, step, style))");
    const sql = (q, ...a) => ctx.storage.sql.exec(q, ...a).toArray();
    this.board = makeBoard(sql, B); this.records = makeRecords(sql, R); this.designs = makeDesigns(sql, S, this.records); this.work = makeWork(sql, P, M, this.records); this.busy = new Map();
  }
  add(day, step, style) {
    this.ctx.storage.sql.exec("INSERT INTO tally VALUES (?, ?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1", day, step, style);
  }
  // The board lives in its own copy of this class. Addresses are only held in memory, for ten minutes, to stop floods.
  view(who, owner) { return this.board.view(who, Date.now(), owner); }
  leave(who) { this.board.leave(who); }
  hide(who) { this.board.hide(who); }
  flood(from) {
    const now = Date.now(); for (const [k, v] of this.busy) if (now - v.t > 6e5) this.busy.delete(k);
    const v = this.busy.get(from) || { t: now, n: 0 }; this.busy.set(from, v); return ++v.n > 60;
  }
  enter(who, build, run, from) { return this.flood(from) ? { error: "slow" } : this.board.add(who, build, run, Date.now()); }
  // Owners' answers live in their own copy too. Its alarm files each day after midnight UTC and follows the timestamp into Bitcoin.
  fits(who) { return this.records.view(who); }
  async answer(who, truck, pack, fits, from) {
    if (this.flood(from)) return { error: "slow" };
    const out = await this.records.add(who, truck, pack, fits, Date.now()); await this.wake(); return out;
  }
  // Body designs share that copy, its daily files and its alarm.
  async bodies(who, ask, owner) { await this.designs.settle(Date.now()); return this.designs.view(who, ask, owner); }
  async vote(who, hash, from) {
    if (this.flood(from)) return { error: "slow" };
    await this.designs.settle(Date.now()); const out = await this.designs.vote(who, hash, from, Date.now()); await this.wake(); return out;
  }
  unvote(who, hash) { return this.designs.unvote(who, hash, Date.now()); }
  async publish(who, design, from) {
    if (this.flood(from)) return { error: "slow" };
    const out = await this.designs.add(who, design, Date.now()); await this.wake(); return out;
  }
  unpublish(who, hash) { return this.designs.drop(who, hash); }
  hideBody(hash) { this.designs.hide(hash); }
  // So does shared work: the drawing and the checks of our simulations.
  seeWork(who, ask, owner) { return this.work.view(who, ask, owner); }
  async addWork(who, o, from) { if (this.flood(from)) return { error: "slow" }; const out = await this.work.add(who, o, Date.now()); await this.wake(); return out; }
  dropWork(who, hash) { return this.work.drop(who, hash); }
  hideWork(hash) { this.work.hide(hash); }
  helped(who) { return this.records.helped(who); }
  takeBack(who, truck, pack) { return this.records.drop(who, truck, pack); }
  answers() { return this.records.all(); }
  block(who) { this.records.block(who); }
  days() { return this.records.days(); }
  file(day) { return this.records.file(day); }
  async wake() { // the alarm moves forward when something is due sooner, such as a day to file before the week is counted
    const due = [this.records.next(Date.now()), this.designs.next(Date.now())].filter(Boolean); if (!due.length) return;
    const next = Math.min(...due), set = await this.ctx.storage.getAlarm(); if (set === null || set > next) await this.ctx.storage.setAlarm(next);
  }
  async alarm() { try { await this.designs.settle(Date.now()); await this.records.work(Date.now()); } finally { await this.wake(); } }
  all() { return this.ctx.storage.sql.exec("SELECT day, step, style AS what, n FROM tally ORDER BY day DESC, step, style").toArray(); }
}
const tally = (env) => env.TALLY.get(env.TALLY.idFromName("decals"));
const week = (env) => env.TALLY.get(env.TALLY.idFromName("board"));
const book = (env) => env.TALLY.get(env.TALLY.idFromName("records"));
const plain = (text, status) => new Response(text, { status, headers: { "cache-control": "no-store" } });

async function count(req, env, url) {
  if (req.headers.get("origin") !== url.origin || +(req.headers.get("content-length") || 0) > 200) return plain("Bad request", 400);
  const b = await req.json().catch(() => null);
  if (!b || !Object.hasOwn(STEPS, b.step) || !STEPS[b.step].includes(b.what)) return plain("Bad request", 400);
  await tally(env).add(new Date().toISOString().slice(0, 10), b.step, b.what);
  return new Response(null, { status: 204 });
}
const answer = (o, status = 200) => Response.json(o, { status, headers: { "cache-control": "no-store", "referrer-policy": "no-referrer" } });
const isOwner = (env, url) => !!env.STATS_KEY && url.searchParams.get("key") === env.STATS_KEY, HEX = /^[0-9a-f]{32}$/;
const foreign = (req, url) => req.headers.get("origin") !== url.origin || +(req.headers.get("content-length") || 0) > 600;
// A visitor's key stays in their browser: only this hash of it is kept.
async function visitor(req, name = "x-player") {
  const id = req.headers.get(name) || "";
  return /^[0-9a-f-]{36}$/.test(id) ? [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(id)))].slice(0, 16).map((x) => x.toString(16).padStart(2, "0")).join("") : null;
}
// GET reads the board, POST adds a drive, DELETE takes a player off.
async function board(req, env, url) {
  const owner = isOwner(env, url);
  if (owner && req.method === "DELETE" && HEX.test(url.searchParams.get("who"))) { await week(env).hide(url.searchParams.get("who")); return answer({ hidden: true }); }
  if (req.method !== "GET" && foreign(req, url)) return answer({ error: "bad" }, 400);
  const who = await visitor(req);
  if (req.method === "GET") return answer(await week(env).view(who, owner));
  if (!who) return answer({ error: "bad" }, 400);
  if (req.method === "DELETE") { await week(env).leave(who); return answer({ left: true }); }
  const b = await req.json().catch(() => null); if (!b || typeof b.build !== "string") return answer({ error: "bad" }, 400);
  // The toppers for helping owners are checked: the owner's key comes along, is looked up, and is not kept.
  const t = B.decode(b.build), gift = B.GIFTS.find((g) => g.id === t?.topper);
  if (gift) { const o = await visitor(req, "x-owner"); if (!o || (await book(env).helped(o)) < gift.need) b.build = B.encode({ ...t, topper: 0 }); }
  const out = await week(env).enter(who, b.build, b.run || [b.got], req.headers.get("cf-connecting-ip") || "");
  return answer(out, out.error ? { name: 422, slow: 429, full: 503 }[out.error] || 400 : 200);
}
// Owners' answers: GET reads the counts and your own, POST adds one, DELETE takes one back.
async function fits(req, env, url) {
  if (isOwner(env, url)) { const who = url.searchParams.get("who"); if (req.method === "GET") return answer(await book(env).answers()); if (req.method === "DELETE" && HEX.test(who)) { await book(env).block(who); return answer({ blocked: true }); } }
  const who = await visitor(req); if (req.method === "GET") return answer(await book(env).fits(who));
  const b = who && !foreign(req, url) ? await req.json().catch(() => null) : null;
  if (!b || typeof b.truck !== "string" || typeof b.pack !== "string") return answer({ error: "bad" }, 400);
  if (req.method === "DELETE") return answer(await book(env).takeBack(who, b.truck, b.pack));
  const out = await book(env).answer(who, b.truck, b.pack, b.fits, req.headers.get("cf-connecting-ip") || "");
  return answer(out, out.error ? { slow: 429, full: 503, blocked: 403, many: 422 }[out.error] || 400 : 200);
}
// Body designs: GET lists them (?mine=1, ?top=1, ?before=id, ?hash=, ?week=), POST publishes one, DELETE takes one back.
async function designs(req, env, url) {
  const q = url.searchParams, owner = isOwner(env, url), hash = q.get("hash") || "";
  if (owner && req.method === "DELETE" && /^[0-9a-f]{64}$/.test(hash)) { await book(env).hideBody(hash); return answer({ hidden: true }); }
  const who = await visitor(req); if (req.method === "GET") return answer(await book(env).bodies(who, { before: +q.get("before") || 0, mine: q.get("mine") === "1", top: q.get("top") === "1", hash, week: /^\d{4}-\d\d-\d\d$/.test(q.get("week")) ? q.get("week") : "" }, owner));
  const b = who && !foreign(req, url) ? await req.json().catch(() => null) : null; if (!b) return answer({ error: "bad" }, 400);
  if (req.method === "DELETE") return answer(await book(env).unpublish(who, String(b.hash)));
  const out = await book(env).publish(who, { code: b.code, name: b.name, by: b.by, base: b.base }, req.headers.get("cf-connecting-ip") || "");
  return answer(out, out.error ? { slow: 429, full: 503, blocked: 403, many: 422, name: 422, close: 409, same: 409, base: 409 }[out.error] || 400 : 200);
}
// Shared work: GET reads the drawing (?of=bumper), a simulation's checks (?of=arm), all counts (?of=sims) or one receipt (?hash=). POST adds, DELETE takes back.
async function work(req, env, url) {
  const q = url.searchParams, owner = isOwner(env, url), hash = /^[0-9a-f]{64}$/.test(q.get("hash")) ? q.get("hash") : "";
  if (owner && req.method === "DELETE" && hash) { await book(env).hideWork(hash); return answer({ hidden: true }); }
  const who = await visitor(req); if (req.method === "GET") return answer(await book(env).seeWork(who, { hash, of: q.get("of") || "" }, owner));
  const b = who && !foreign(req, url) ? await req.json().catch(() => null) : null; if (!b || typeof b !== "object") return answer({ error: "bad" }, 400);
  if (req.method === "DELETE") return answer(await book(env).dropWork(who, String(b.hash)));
  const out = await book(env).addWork(who, b, req.headers.get("cf-connecting-ip") || "");
  return answer(out, out.error ? { slow: 429, full: 503, blocked: 403, many: 422, name: 422, size: 422, far: 422, same: 409, base: 409, early: 409, old: 409 }[out.error] || 400 : 200);
}
// Body of the week: POST gives a design one of your votes, DELETE takes it back.
async function votes(req, env, url) {
  const who = await visitor(req), b = who && !foreign(req, url) ? await req.json().catch(() => null) : null; if (!b) return answer({ error: "bad" }, 400);
  if (req.method === "DELETE") return answer(await book(env).unvote(who, String(b.hash)));
  const out = await book(env).vote(who, String(b.hash), req.headers.get("cf-connecting-ip") || ""); return answer(out, out.error ? { slow: 429, blocked: 403, gone: 404, bad: 400 }[out.error] || 409 : 200);
}
// The daily files: /proofs lists them, /proofs/2027-01-02.txt is one, and .txt.ots is its OpenTimestamps proof.
async function proofs(env, path) {
  if (path === "/proofs") return answer(await book(env).days());
  const [, day, ots] = path.match(/^\/proofs\/(\d{4}-\d\d-\d\d)\.txt(\.ots)?$/) || [], f = day && (await book(env).file(day)); if (!f || (ots && !f.proof)) return plain("Not found", 404);
  return new Response(ots ? f.proof : f.body, { headers: { "cache-control": "no-store", "x-content-type-options": "nosniff", "content-type": ots ? "application/vnd.opentimestamps.ots" : "text/plain; charset=utf-8", "content-disposition": `${ots ? "attachment" : "inline"}; filename="rc-lab-${day}.txt${ots || ""}"` } });
}
export default {
  async fetch(req, env) {
    const u = new URL(req.url), p = u.pathname;
    if (u.hostname.endsWith(".workers.dev")) return Response.redirect("https://rc.trovanc.com" + p + u.search, 301);
    if (p === "/count" && req.method === "POST") return count(req, env, u);
    if (p === "/board" && ["GET", "POST", "DELETE"].includes(req.method)) return board(req, env, u);
    if (p === "/fits" && ["GET", "POST", "DELETE"].includes(req.method)) return fits(req, env, u);
    if (p === "/designs" && ["GET", "POST", "DELETE"].includes(req.method)) return designs(req, env, u);
    if (p === "/work" && ["GET", "POST", "DELETE"].includes(req.method)) return work(req, env, u);
    if (p === "/votes" && ["POST", "DELETE"].includes(req.method)) return votes(req, env, u);
    if (req.method !== "GET" && req.method !== "HEAD") return plain("Method not allowed", 405);
    if (p === "/proofs" || p.startsWith("/proofs/")) return proofs(env, p);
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
