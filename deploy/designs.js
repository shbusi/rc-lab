// People's body designs for bodies.html. A published design and its receipt are public, and its fingerprint goes into the same daily file as owners' answers (records.js).
// `sql` runs a query and returns its rows, `S` is bodies.js, `book` is what makeRecords returns. Kept apart from the Worker so designs.test.js can run it.
import { hex, sha256 } from "../ots.js";
import { nameOk } from "./board.js";
const PAGE = 24, TOTAL = 20000, HASH = /^[0-9a-f]{64}$/;
export function makeDesigns(sql, S, book) {
  sql("CREATE TABLE IF NOT EXISTS designs (id INTEGER PRIMARY KEY, hash TEXT UNIQUE, who TEXT, code TEXT, look TEXT, name TEXT, by TEXT, base TEXT, at INTEGER, text TEXT, hidden INTEGER DEFAULT 0)");
  const live = "hidden = 0 AND who NOT IN (SELECT who FROM blocked)", day = (ms) => new Date(ms).toISOString().slice(0, 10);
  const show = (r, who, owner) => {
    const b = HASH.test(r.base) ? sql(`SELECT name, by FROM designs WHERE hash = ? AND ${live}`, r.base)[0] || { name: null } : r.base ? { name: r.base, by: "RC LAB" } : null, d = sql("SELECT state, height FROM days WHERE day = ?", day(r.at))[0];
    return { id: r.id, hash: r.hash, code: r.code, name: r.name, by: r.by, at: r.at, text: r.text, base: b, block: d?.state === 2 ? d.height : null, remixes: sql(`SELECT COUNT(*) AS n FROM designs WHERE base = ? AND ${live}`, r.hash)[0].n, mine: !!who && r.who === who, ...(owner && { who: r.who }) };
  };
  const api = {
    // `before` is the id to go on from, `mine` shows only your own, `hash` shows one.
    view(who, { before, mine, hash } = {}, owner) {
      if (hash) return { list: sql(`SELECT * FROM designs WHERE hash = ? AND ${live}`, hash).map((r) => show(r, who, owner)) };
      const own = mine ? "AND who = ?" : "", a = mine ? [who || ""] : [], rows = sql(`SELECT * FROM designs WHERE ${live} ${own} AND id < ? ORDER BY id DESC LIMIT ?`, ...a, before > 0 ? before : 1e15, PAGE + 1);
      return { list: rows.slice(0, PAGE).map((r) => show(r, who, owner)), more: rows.length > PAGE, of: sql(`SELECT COUNT(*) AS n FROM designs WHERE ${live} ${own}`, ...a)[0].n };
    },
    async add(who, o, now) {
      const d = S.decode(o.code), name = S.clean(o.name ?? "", S.NAME).trim(), by = S.clean(o.by ?? "", S.BY).trim(), base = o.base || "";
      if (!d || typeof base !== "string") return { error: "bad" };
      if (book.blocked(who)) return { error: "blocked" };
      if (!nameOk(name) || !nameOk(by)) return { error: "name" };
      if (base && !S.STARTERS.some((s) => s.id === base) && !(HASH.test(base) && sql(`SELECT id FROM designs WHERE hash = ? AND ${live}`, base).length)) return { error: "base" };
      const look = S.look(o.code), taken = () => {
        const s = S.STARTERS.find((x) => S.apart(x.code, o.code) < S.SAME); if (s) return { error: "close", to: { name: s.id, by: "RC LAB" } };
        for (const r of sql(`SELECT code, name, by, who, look FROM designs WHERE ${live}`)) if (r.look === look || (r.who !== who && S.apart(r.code, o.code) < S.SAME)) return { error: r.who === who ? "same" : "close", to: { name: r.name, by: r.by } };
        return sql("SELECT COUNT(*) AS n FROM designs WHERE who = ? AND hidden = 0", who)[0].n >= S.MOST ? { error: "many" } : sql("SELECT COUNT(*) AS n FROM designs")[0].n >= TOTAL || book.full(now) ? { error: "full" } : null;
      };
      const no = taken(); if (no) return no;
      // The designer's code comes from their key, so only they can show it is theirs. The random code keeps the fingerprint from being guessed after a design is taken back.
      const sign = hex(await sha256("designer " + who)).slice(0, 16), text = `RC Lab record\nBody design: ${o.code}\nName: ${name}\nDesigner: ${by}, ${sign}\nBased on: ${!base ? "nothing" : HASH.test(base) ? base : `${base}, an RC Lab starter`}\nTime: ${new Date(now).toISOString().slice(0, 19)}Z\nRandom code: ${hex(crypto.getRandomValues(new Uint8Array(16)))}\n`, hash = hex(await sha256(text));
      const late = taken(); if (late) return late; // someone may have published while the fingerprint was worked out
      sql("INSERT INTO designs (hash, who, code, look, name, by, base, at, text) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", hash, who, o.code, look, name, by, base, now, text); book.print(hash, now);
      return { added: api.view(who, { hash }).list[0] };
    },
    drop(who, hash) { sql("DELETE FROM designs WHERE who = ? AND hash = ? AND hidden = 0", who, hash); return { gone: true }; },
    hide(hash) { sql("UPDATE designs SET hidden = 1 WHERE hash = ?", hash); },
  };
  return api;
}
