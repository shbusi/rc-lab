// Owners' answers ("this pack fit my truck") and their timestamps. Each answer becomes a receipt with a fingerprint (SHA-256).
// After midnight UTC the day's fingerprints go into one public file, and that file's own fingerprint goes to OpenTimestamps, which writes it into Bitcoin.
// `sql` runs a query and returns its rows, `R` is batteries.js. Kept apart from the Worker so records.test.js can run it.
import { hex, unhex, sha256, parse, pack, unpack, merge, marks, inBitcoin } from "../ots.js";
const DAY = 864e5, HOUR = 36e5, iso = (ms) => new Date(ms).toISOString();
export const day = (ms) => iso(ms).slice(0, 10);
export const ASK = ["https://a.pool.opentimestamps.org", "https://b.pool.opentimestamps.org", "https://a.pool.eternitywall.com", "https://ots.btc.catallaxy.com"];
// Only these are asked again later. The address comes out of the proof, so it is never followed blindly.
export const LATER = ["https://alice.btc.calendar.opentimestamps.org", "https://bob.btc.calendar.opentimestamps.org", "https://finney.calendar.eternitywall.com", "https://btc.calendar.catallaxy.com"];
const ACCEPT = { accept: "application/vnd.opentimestamps.v1" };

export function makeRecords(sql, R, get = (...a) => fetch(...a)) {
  sql("CREATE TABLE IF NOT EXISTS fits (who TEXT, truck TEXT, pack TEXT, fits INTEGER, at INTEGER, text TEXT, hash TEXT, PRIMARY KEY (who, truck, pack))");
  sql("CREATE TABLE IF NOT EXISTS prints (id INTEGER PRIMARY KEY, day TEXT, hash TEXT)"); // fingerprints only: they stay when an answer is taken back
  sql("CREATE TABLE IF NOT EXISTS days (day TEXT PRIMARY KEY, n INTEGER, body TEXT, sha TEXT, proof TEXT, state INTEGER, height INTEGER, time INTEGER)"); // state: 0 to send, 1 waiting for Bitcoin, 2 in a block
  sql("CREATE TABLE IF NOT EXISTS blocked (who TEXT PRIMARY KEY)");
  const shut = "who NOT IN (SELECT who FROM blocked)";
  const counts = () => { const out = {}; for (const r of sql(`SELECT truck, pack, SUM(fits) AS yes, COUNT(*) AS n FROM fits WHERE ${shut} GROUP BY truck, pack`)) (out[r.truck] ??= {})[r.pack] = [r.yes, r.n - r.yes]; return out; };
  // state: counts (confirmed, and among the first to say so), late (confirmed by enough others before), other (owners say the opposite), waiting
  const mine = (who) => (who ? sql("SELECT truck, pack, fits, at, text, hash FROM fits WHERE who = ? ORDER BY at DESC", who) : []).map((m) => {
    const all = sql(`SELECT who, fits FROM fits WHERE truck = ? AND pack = ? AND ${shut} ORDER BY at, rowid`, m.truck, m.pack), yes = all.filter((r) => r.fits).length, end = R.settled(yes, all.length - yes), place = all.filter((r) => r.fits === m.fits).findIndex((r) => r.who === who);
    return { ...m, state: !end ? "waiting" : (end === "fits") !== !!m.fits ? "other" : place >= 0 && place < R.FIRST ? "counts" : "late" };
  });
  const grade = (list) => { const n = list.filter((m) => m.state === "counts").length, i = list.length ? R.HELP.findLastIndex((h) => n >= h.at) : -1; return { n, name: R.HELP[i]?.name || null, next: R.HELP[i + 1] || null }; };
  const view = (who) => { const list = mine(who); return { counts: counts(), mine: list, help: grade(list) }; };
  const open = (today) => sql("SELECT DISTINCT day FROM prints WHERE day < ? AND day NOT IN (SELECT day FROM days) ORDER BY day", today);

  async function close(today) { // turns each finished day into its file
    for (const { day: d } of open(today)) {
      const list = sql("SELECT hash FROM prints WHERE day = ? ORDER BY id", d).map((r) => r.hash), last = sql("SELECT sha FROM days WHERE day < ? ORDER BY day DESC LIMIT 1", d)[0];
      const body = `RC Lab records, ${d} UTC\nPrevious file: ${last ? last.sha : "none"}\n${list.join("\n")}\n`, sha = hex(await sha256(body));
      sql("INSERT OR IGNORE INTO days VALUES (?, ?, ?, ?, '', 0, NULL, NULL)", d, list.length, body, sha);
    }
  }
  async function send(d) { // one calendar is enough, more are safer
    const got = await Promise.allSettled(ASK.map(async (url) => { const r = await get(url + "/digest", { method: "POST", headers: ACCEPT, body: unhex(d.sha) }); if (!r.ok) throw Error(r.status); return parse(new Uint8Array(await r.arrayBuffer())); }));
    const ok = got.filter((x) => x.status === "fulfilled").map((x) => x.value); if (!ok.length) throw Error("No calendar answered");
    sql("UPDATE days SET proof = ?, state = 1 WHERE day = ?", hex(pack(unhex(d.sha), ok.reduce(merge))), d.day);
  }
  async function ask(d) { // picks up the rest of the chain once a calendar has its Bitcoin transaction
    const { digest, chain } = unpack(unhex(d.proof)); let news = false;
    await Promise.allSettled((await marks(chain, digest)).filter((m) => LATER.includes(m.calendar)).map(async (m) => {
      const r = await get(`${m.calendar}/timestamp/${hex(m.value)}`, { headers: ACCEPT }); if (!r.ok) return;
      const more = parse(new Uint8Array(await r.arrayBuffer())); if (!(await marks(more, m.value)).some((x) => x.block !== undefined)) return;
      m.at.marks = m.at.marks.filter((x) => x !== m.mark); merge(m.at, more); news = true;
    }));
    if (news) sql("UPDATE days SET proof = ? WHERE day = ?", hex(pack(digest, chain)), d.day);
    const b = await inBitcoin(chain, digest, get); // never say so before the block itself agrees
    if (b) sql("UPDATE days SET state = 2, height = ?, time = ? WHERE day = ?", b.height, b.time, d.day);
  }
  return {
    view,
    async add(who, truck, pack, fits, now) {
      const t = R.TRUCKS.find((x) => x.id === truck), p = R.PACKS.find((x) => x.sku === pack);
      if (!t || !p || typeof fits !== "boolean") return { error: "bad" };
      if (sql("SELECT who FROM blocked WHERE who = ?", who).length) return { error: "blocked" };
      const same = () => sql("SELECT fits FROM fits WHERE who = ? AND truck = ? AND pack = ?", who, truck, pack)[0]?.fits === +fits;
      if (same()) return view(who);
      if (sql("SELECT COUNT(*) AS n FROM fits WHERE who = ? AND NOT (truck = ? AND pack = ?)", who, truck, pack)[0].n >= 20) return { error: "many" }; // nobody owns this many, so it is a guess
      if (sql("SELECT COUNT(*) AS n FROM prints WHERE day = ?", day(now))[0].n >= 20000) return { error: "full" };
      const text = `RC Lab record\nTruck: ${t.name}\nPack: ${p.name}, ${p.sku}\nAnswer: ${fits ? "It fit" : "It didn't fit"}\nTime: ${iso(now).slice(0, 19)}Z\nContributor: ${who}\nRandom code: ${hex(crypto.getRandomValues(new Uint8Array(16)))}\n`, hash = hex(await sha256(text));
      if (same()) return view(who); // a second tap can arrive while the fingerprint is worked out
      sql("INSERT INTO prints (day, hash) VALUES (?, ?)", day(now), hash);
      sql("INSERT OR REPLACE INTO fits VALUES (?, ?, ?, ?, ?, ?, ?)", who, truck, pack, +fits, now, text, hash);
      return view(who);
    },
    drop(who, truck, pack) { sql("DELETE FROM fits WHERE who = ? AND truck = ? AND pack = ?", who, truck, pack); return view(who); },
    // For designs.js, which files its fingerprints in the same days.
    blocked(who) { return sql("SELECT who FROM blocked WHERE who = ?", who).length > 0; },
    full(now) { return sql("SELECT COUNT(*) AS n FROM prints WHERE day = ?", day(now))[0].n >= 20000; },
    print(hash, now) { sql("INSERT INTO prints (day, hash) VALUES (?, ?)", day(now), hash); },
    helped(who) { return grade(mine(who)).n; },
    all() { return sql("SELECT who, truck, pack, fits, at FROM fits ORDER BY at DESC LIMIT 1000"); },
    block(who) { sql("INSERT OR IGNORE INTO blocked VALUES (?)", who); },
    days(now) { return { waiting: sql("SELECT COUNT(*) AS n FROM prints WHERE day NOT IN (SELECT day FROM days)")[0].n, days: sql("SELECT day, n, sha, state, height, time FROM days ORDER BY day DESC LIMIT 400") }; },
    file(d) { const r = sql("SELECT body, proof FROM days WHERE day = ?", d)[0]; return r ? { body: r.body, proof: r.proof && unhex(r.proof) } : null; },
    async work(now) {
      await close(day(now));
      for (const d of sql("SELECT day, sha, proof, state FROM days WHERE state < 2 ORDER BY day LIMIT 20")) try { await (d.state ? ask(d) : send(d)); } catch (e) { console.log("records", d.day, e.message); }
    },
    // When to work next: soon after midnight for today's answers, hourly while something is on its way, otherwise not at all.
    next(now) {
      if (open(day(now)).length || sql("SELECT day FROM days WHERE state < 2 LIMIT 1").length) return now + HOUR;
      return sql("SELECT id FROM prints WHERE day = ? LIMIT 1", day(now)).length ? Math.floor(now / DAY + 1) * DAY + 5 * 6e4 : null;
    },
  };
}
