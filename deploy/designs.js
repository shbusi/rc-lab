// People's body designs for bodies.html. A published design and its receipt are public, and its fingerprint goes into the same daily file as owners' answers (records.js).
// `sql` runs a query and returns its rows, `S` is bodies.js, `book` is what makeRecords returns. Kept apart from the Worker so designs.test.js can run it.
import { hex, sha256 } from "../ots.js";
import { nameOk, monday } from "./board.js";
const DAY = 864e5, NET = 2, PAST = 13; // votes one network may give a design in a week, and winners shown
const PAGE = 24, TOTAL = 20000, HASH = /^[0-9a-f]{64}$/;
export function makeDesigns(sql, S, book) {
  sql("CREATE TABLE IF NOT EXISTS designs (id INTEGER PRIMARY KEY, hash TEXT UNIQUE, who TEXT, code TEXT, look TEXT, name TEXT, by TEXT, base TEXT, at INTEGER, text TEXT, hidden INTEGER DEFAULT 0)");
  // Body of the week, Monday to Monday UTC. Votes, network codes and the week's salt are deleted once the week is counted.
  sql("CREATE TABLE IF NOT EXISTS votes (week TEXT, hash TEXT, who TEXT, net TEXT, at INTEGER, PRIMARY KEY (week, hash, who))");
  sql("CREATE TABLE IF NOT EXISTS salts (week TEXT PRIMARY KEY, salt TEXT)");
  sql("CREATE TABLE IF NOT EXISTS winners (week TEXT PRIMARY KEY, hash TEXT, votes INTEGER, at INTEGER, text TEXT)");
  const live = "hidden = 0 AND who NOT IN (SELECT who FROM blocked)", day = (ms) => new Date(ms).toISOString().slice(0, 10);
  const counted = "who NOT IN (SELECT who FROM blocked)", votes = (week, hash) => sql(`SELECT COUNT(*) AS n FROM votes WHERE week = ? AND hash = ? AND ${counted}`, week, hash)[0].n;
  const left = (week, who) => S.VOTES - (who ? sql("SELECT COUNT(*) AS n FROM votes WHERE week = ? AND who = ?", week, who)[0].n : 0);
  // The week's order: most votes, then whoever got there first. Past winners are out.
  const ranking = (week, n) => sql(`SELECT d.*, v.n AS votes FROM (SELECT hash, COUNT(*) AS n, MAX(at) AS last FROM votes WHERE week = ? AND ${counted} GROUP BY hash) v JOIN designs d ON d.hash = v.hash WHERE d.hidden = 0 AND d.who NOT IN (SELECT who FROM blocked) AND d.hash NOT IN (SELECT hash FROM winners) ORDER BY v.n DESC, v.last, d.id LIMIT ?`, week, n);
  const show = (r, who, owner, week) => {
    const b = HASH.test(r.base) ? sql(`SELECT name, by FROM designs WHERE hash = ? AND ${live}`, r.base)[0] || { name: null } : r.base ? { name: r.base, by: "RC LAB" } : null, d = sql("SELECT state, height FROM days WHERE day = ?", day(r.at))[0];
    return { id: r.id, hash: r.hash, code: r.code, name: r.name, by: r.by, at: r.at, text: r.text, base: b, block: d?.state === 2 ? d.height : null, remixes: sql(`SELECT COUNT(*) AS n FROM designs WHERE base = ? AND ${live}`, r.hash)[0].n, mine: !!who && r.who === who, votes: votes(week, r.hash), voted: !!who && sql("SELECT who FROM votes WHERE week = ? AND hash = ? AND who = ?", week, r.hash, who).length > 0, won: sql("SELECT week FROM winners WHERE hash = ?", r.hash)[0]?.week || null, ...(owner && { who: r.who }) };
  };
  const api = {
    // `before` is the id to go on from, `mine` shows only your own, `top` this week's order, `hash` shows one, `week` the receipt of a winner.
    view(who, { before, mine, top, hash, week } = {}, owner, now = Date.now()) {
      const w = monday(now), card = (r) => show(r, who, owner, w);
      if (hash) return { list: sql(`SELECT * FROM designs WHERE hash = ? AND ${live}`, hash).map(card) };
      if (week) return { list: sql(`SELECT text FROM winners WHERE week = ? AND hash IN (SELECT hash FROM designs WHERE ${live})`, week) };
      const won = sql("SELECT week, hash, votes FROM winners ORDER BY week DESC LIMIT ?", PAST).map((x) => { const r = sql(`SELECT * FROM designs WHERE hash = ? AND ${live}`, x.hash)[0]; return { week: x.week, votes: x.votes, design: r ? card(r) : null }; }), vote = { ends: Date.parse(w) + 7 * DAY, left: left(w, who), won };
      if (top) { const rows = ranking(w, PAGE); return { list: rows.map(card), more: false, of: rows.length, vote }; }
      const own = mine ? "AND who = ?" : "", a = mine ? [who || ""] : [], rows = sql(`SELECT * FROM designs WHERE ${live} ${own} AND id < ? ORDER BY id DESC LIMIT ?`, ...a, before > 0 ? before : 1e15, PAGE + 1);
      return { list: rows.slice(0, PAGE).map(card), more: rows.length > PAGE, of: sql(`SELECT COUNT(*) AS n FROM designs WHERE ${live} ${own}`, ...a)[0].n, vote };
    },
    // One vote for a design. `from` is the sender's address: only a code made from it and the week's random salt is kept, and only until the week is counted.
    async vote(who, hash, from, now) {
      const week = monday(now); if (!HASH.test(hash)) return { error: "bad" };
      sql("INSERT OR IGNORE INTO salts VALUES (?, ?)", week, hex(crypto.getRandomValues(new Uint8Array(16))));
      const place = from.includes(":") ? from.split("::")[0].split(":").slice(0, 4).join(":") : from, net = hex(await sha256(sql("SELECT salt FROM salts WHERE week = ?", week)[0].salt + place)).slice(0, 16); // a home has one IPv4 address, or one IPv6 block
      const d = sql(`SELECT who FROM designs WHERE hash = ? AND ${live}`, hash)[0]; if (!d) return { error: "gone" };
      if (book.blocked(who)) return { error: "blocked" };
      if (d.who === who) return { error: "own" };
      if (sql("SELECT week FROM winners WHERE hash = ?", hash).length) return { error: "won" };
      if (!sql("SELECT who FROM votes WHERE week = ? AND hash = ? AND who = ?", week, hash, who).length) {
        if (left(week, who) < 1) return { error: "spent" };
        if (sql("SELECT COUNT(*) AS n FROM votes WHERE week = ? AND hash = ? AND net = ?", week, hash, net)[0].n >= NET) return { error: "net" };
        sql("INSERT INTO votes VALUES (?, ?, ?, ?, ?)", week, hash, who, net, now);
      }
      return { votes: votes(week, hash), left: left(week, who) };
    },
    unvote(who, hash, now) { const week = monday(now); sql("DELETE FROM votes WHERE week = ? AND hash = ? AND who = ?", week, hash, who); return { votes: votes(week, hash), left: left(week, who) }; },
    // Counts every finished week once, and files the result like any other record.
    async settle(now) {
      for (const { week } of sql("SELECT DISTINCT week FROM votes WHERE week < ? ORDER BY week", monday(now))) {
        const [d] = ranking(week, 1);
        if (d && d.votes >= S.WIN) {
          const text = `RC Lab record\nBody of the week: week of ${week}\nDesign: ${d.name} by ${d.by}, ${d.code}\nFingerprint of the design: ${d.hash}\nVotes: ${d.votes}\nTime: ${new Date(now).toISOString().slice(0, 19)}Z\nRandom code: ${hex(crypto.getRandomValues(new Uint8Array(16)))}\n`, print = hex(await sha256(text));
          if (!sql("SELECT week FROM votes WHERE week = ? LIMIT 1", week).length) continue; // another visit counted it meanwhile
          sql("INSERT OR IGNORE INTO winners VALUES (?, ?, ?, ?, ?)", week, d.hash, d.votes, now, text); book.print(print, now);
        }
        sql("DELETE FROM votes WHERE week = ?", week);
      }
      sql("DELETE FROM salts WHERE week < ?", monday(now));
    },
    // When the next count is due, or null when nobody has voted.
    next(now) { const w = sql("SELECT MIN(week) AS week FROM votes")[0].week; return w ? Math.max(now + 6e4, Date.parse(w) + 7 * DAY + 5 * 6e4) : null; },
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
      return { added: api.view(who, { hash }, false, now).list[0] };
    },
    drop(who, hash) {
      if (sql("SELECT id FROM designs WHERE who = ? AND hash = ? AND hidden = 0", who, hash).length) { sql("DELETE FROM designs WHERE hash = ?", hash); sql("DELETE FROM votes WHERE hash = ?", hash); sql("UPDATE winners SET text = '' WHERE hash = ?", hash); } // a winner's receipt names it too
      return { gone: true };
    },
    hide(hash) { sql("UPDATE designs SET hidden = 1 WHERE hash = ?", hash); },
  };
  return api;
}
