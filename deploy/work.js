// Shared work: a drawing that owners measure, draw and test together (drawing.html), and checks of our simulations against reality (sims.html).
// Every contribution is public, has a receipt, and puts its fingerprint into the same daily file as owners' answers (records.js).
// `sql` runs a query and returns its rows, `P` is bumper.js, `M` is sims.js, `book` is what makeRecords returns. Kept apart from the Worker so work.test.js can run it.
import { hex, sha256 } from "../ots.js";
import { nameOk } from "./board.js";
const HASH = /^[0-9a-f]{64}$/, TOTAL = 20000, MOST = { version: 12, check: 40 }, PROJECT = "bumper";
const BY = (s) => String(s ?? "").toUpperCase().replace(/[^A-Z0-9 ]/g, "").replace(/ +/g, " ").trim().slice(0, 12).trim();
export function makeWork(sql, P, M, book) {
  // kind: measure, version, test, check. `of` is the project or the simulation. `base` is the version a version builds on, or the one a test is about. state: 0 public, 1 hidden by us, 2 taken back (versions keep their number).
  sql("CREATE TABLE IF NOT EXISTS work (id INTEGER PRIMARY KEY, hash TEXT UNIQUE, kind TEXT, of TEXT, who TEXT, by TEXT, data TEXT, base TEXT, no INTEGER, at INTEGER, text TEXT, state INTEGER DEFAULT 0)");
  sql("CREATE INDEX IF NOT EXISTS work_of ON work (of, kind, id)");
  const live = "state = 0 AND who NOT IN (SELECT who FROM blocked)", rows = (of, kind) => sql(`SELECT * FROM work WHERE of = ? AND kind = ? AND ${live} ORDER BY id`, of, kind).map((r) => ({ ...r, data: JSON.parse(r.data) }));
  const day = (ms) => new Date(ms).toISOString().slice(0, 10), block = (at) => { const d = sql("SELECT state, height FROM days WHERE day = ?", day(at))[0]; return d?.state === 2 ? d.height : null; };
  const card = (r, who, owner) => ({ kind: r.kind, hash: r.hash, by: r.by, at: r.at, block: block(r.at), mine: !!who && r.who === who, ...(owner && { who: r.who }) });
  const sizes = () => { const s = rows(PROJECT, "measure"); return Object.fromEntries(P.SIZES.map(({ id }) => { const v = s.filter((r) => id in r.data).map((r) => r.data[id]); return [id, { ...P.settle(id, v), all: v }]; })); };
  const known = (s) => Object.fromEntries(Object.entries(s).filter(([, v]) => v.ok).map(([k, v]) => [k, v.value]));
  function project(who, owner) {
    const s = sizes(), know = known(s), vs = rows(PROJECT, "version"), ts = rows(PROJECT, "test"), ms = rows(PROJECT, "measure"), mine = ms.find((r) => r.who === who), no = new Map(vs.map((v) => [v.hash, v.no]));
    // Numbers stay hidden until you have sent yours, so nobody copies. Confirmed ones are open.
    const open = Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v.ok || (mine && k in mine.data) ? v : { n: v.n, ok: false }]));
    const versions = vs.map((v) => { const t = ts.filter((x) => x.base === v.hash), d = P.decode(v.data.code), old = ["A", "B", "C", "D"].filter((k) => k in know && know[k] !== d[k]), my = t.find((x) => x.who === who);
      return { ...card(v, who, owner), no: v.no, code: v.data.code, why: v.data.why, base: v.base ? no.get(v.base) || 0 : null, old, ...P.verdict(t.filter((x) => x.who !== v.who).map((x) => x.data)), tests: t.map((x) => ({ ...card(x, who, owner), ...x.data, own: x.who === v.who })), tested: !!my }; });
    const log = [...ms.map((r) => ({ ...card(r, who, owner), sizes: Object.keys(r.data) })), ...versions.map(({ tests, ...v }) => v), ...versions.flatMap((v) => v.tests.map((t) => ({ ...t, no: v.no })))].sort((a, b) => b.at - a.at).slice(0, 100);
    return { sizes: open, know, versions: versions.reverse(), log, mine: mine ? mine.data : null, people: new Set([...ms, ...vs, ...ts].map((r) => r.who)).size };
  }
  const offs = (s) => rows(s.id, "check").map((r) => Math.abs(r.data.off)).sort((a, b) => a - b), sum = (s) => { const o = offs(s); return { n: o.length, near: o.filter((x) => x <= M.NEAR).length, mid: o.length ? o[Math.floor((o.length - 1) / 2)] : null }; };
  const sim = (who, s, owner) => ({ ...sum(s), list: rows(s.id, "check").reverse().slice(0, 40).map((r) => ({ ...card(r, who, owner), ...r.data })) });
  const api = {
    view(who, { hash, of } = {}, owner) {
      if (hash) return { list: sql(`SELECT text, by, at FROM work WHERE hash = ? AND ${live}`, hash) };
      const s = M.find(of); return s ? sim(who, s, owner) : of === "sims" ? Object.fromEntries(M.SIMS.map((x) => [x.id, sum(x)])) : project(who, owner);
    },
    async add(who, o, now) {
      const by = BY(o.by); if (book.blocked(who)) return { error: "blocked" }; if (!nameOk(by)) return { error: "name" };
      if (sql("SELECT COUNT(*) AS n FROM work")[0].n >= TOTAL || book.full(now)) return { error: "full" };
      const many = (kind) => sql("SELECT COUNT(*) AS n FROM work WHERE who = ? AND kind = ? AND state < 2", who, kind)[0].n >= MOST[kind];
      let of = PROJECT, data, base = "", words, old = null, refuse = () => null;
      if (o.kind === "measure") {
        data = {}; for (const [k, v] of Object.entries(o.sizes && typeof o.sizes === "object" ? o.sizes : {})) { const s = P.SIZES.find((x) => x.id === k); if (!s || typeof v !== "number" || !(v >= s.min && v <= s.max)) return { error: "size", to: k.slice(0, 1) }; data[k] = Math.round(v * 100) / 100; }
        if (!Object.keys(data).length) return { error: "bad" }; data = Object.fromEntries(P.SIZES.filter((s) => s.id in data).map((s) => [s.id, data[s.id]])); words = `Measured: ${Object.entries(data).map(([k, v]) => `${k} ${P.SIZES.find((s) => s.id === k).name} ${v} mm`).join("; ")}`;
        old = "SELECT hash, data FROM work WHERE who = ? AND kind = 'measure' AND of = ? AND state = 0"; refuse = () => (sql(old, who, of)[0]?.data === JSON.stringify(data) ? { error: "same" } : null);
      } else if (o.kind === "version") {
        const d = P.decode(o.code); if (!d || !Number.isInteger(o.why) || !P.WHY[o.why] || P.check(d).stop.length) return { error: "bad" };
        data = { code: o.code, why: o.why }; base = o.base || ""; if (base && !(HASH.test(base) && rows(of, "version").some((v) => v.hash === base))) return { error: "base" };
        refuse = () => { const know = known(sizes()); if (P.SIZES.some((s) => s.must && !(s.id in know))) return { error: "early" }; if (["A", "B", "C", "D"].some((k) => (k in know ? know[k] !== d[k] : k === "D" && d.D))) return { error: "old" }; return rows(of, "version").some((v) => v.data.code === o.code) ? { error: "same" } : many("version") ? { error: "many" } : null; };
        const b = base && rows(of, "version").find((v) => v.hash === base); words = `Drawing: ${o.code}\nReason: ${P.WHY[o.why]}\nBased on: ${b ? `version ${b.no}, ${base}` : "nothing"}`;
      } else if (o.kind === "test") {
        const v = HASH.test(o.base) && rows(of, "version").find((x) => x.hash === o.base); if (!v) return { error: "base" };
        if (typeof o.fit !== "boolean" || typeof o.clear !== "boolean" || !Number.isInteger(o.drive) || !P.DRIVEN[o.drive] || !Number.isInteger(o.stuff) || !P.PLASTICS[o.stuff]) return { error: "bad" };
        base = o.base; data = { fit: o.fit, clear: o.clear, drive: o.drive, stuff: o.stuff }; words = `Test of: version ${v.no}, ${base}\nPrinted in: ${P.PLASTICS[o.stuff]}\nPosts went in: ${o.fit ? "yes" : "no"}\nTires clear: ${o.clear ? "yes" : "no"}\nDriving: ${P.DRIVEN[o.drive]}`;
        old = "SELECT hash, data FROM work WHERE who = ? AND kind = 'test' AND of = ? AND base = ? AND state = 0"; refuse = () => (!rows(of, "version").some((x) => x.hash === base) ? { error: "base" } : sql(old, who, of, base)[0]?.data === JSON.stringify(data) ? { error: "same" } : null);
      } else if (o.kind === "check") {
        const s = M.find(o.of), x = M.read(s, o.x), said = x && s.run(x).value; if (!said || typeof o.got !== "number" || !Number.isFinite(o.got)) return { error: "bad" };
        of = s.id; const got = +o.got.toFixed(3); if (!(got > 0 && got < said * 20 && got > said / 20)) return { error: "far" };
        data = { x, said: +said.toFixed(4), got, off: M.off(s, x, said, got) }; words = `Simulation: ${s.field}, ${s.name}\nInputs: ${M.say(s, x)}\nPredicted: ${M.show(s, said)}\nMeasured: ${got} ${s.unit}`;
        refuse = () => (many("check") ? { error: "many" } : rows(of, "check").some((r) => r.who === who && JSON.stringify(r.data) === JSON.stringify(data)) ? { error: "same" } : null);
      } else return { error: "bad" };
      const no = refuse(); if (no) return no;
      // The same code as on body designs, so one person's work can be recognized across both.
      const sign = hex(await sha256("designer " + who)).slice(0, 16), text = `RC Lab record\n${of === PROJECT ? `Shared drawing: ${P.NAME}\n` : ""}${words}\nBy: ${by}, ${sign}\nTime: ${new Date(now).toISOString().slice(0, 19)}Z\nRandom code: ${hex(crypto.getRandomValues(new Uint8Array(16)))}\n`, hash = hex(await sha256(text));
      const late = refuse(); if (late) return late; // something may have arrived while the fingerprint was worked out
      if (old) for (const r of sql(old, ...(o.kind === "test" ? [who, of, base] : [who, of]))) sql("DELETE FROM work WHERE hash = ?", r.hash);
      const next = o.kind === "version" ? (sql("SELECT MAX(no) AS n FROM work WHERE of = ? AND kind = 'version'", of)[0].n || 0) + 1 : null;
      sql("INSERT INTO work (hash, kind, of, who, by, data, base, no, at, text) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", hash, o.kind, of, who, by, JSON.stringify(data), base, next, now, text); book.print(hash, now);
      return { added: { hash, text, at: now, no: next }, now: api.view(who, { of }) };
    },
    drop(who, hash) { // a version leaves only its number behind, so later ones keep theirs
      const r = HASH.test(hash) && sql("SELECT kind, of FROM work WHERE who = ? AND hash = ? AND state = 0", who, hash)[0]; if (!r) return { gone: true };
      if (r.kind === "version") sql("UPDATE work SET state = 2, who = '', by = '', data = '{}', text = '' WHERE hash = ?", hash); else sql("DELETE FROM work WHERE hash = ?", hash); return { gone: true, now: api.view(who, { of: r.of }) };
    },
    hide(hash) { sql("UPDATE work SET state = 1 WHERE hash = ? AND state = 0", hash); },
  };
  return api;
}
