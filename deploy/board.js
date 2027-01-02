// The weekly board of build.html: each player's best single drive since Monday 00:00 UTC.
// `sql` runs a query and returns its rows, `B` is build.js. Kept apart from the Worker so board.test.js can run it.
const DAY = 864e5, TOP = 20, KEEP = 5; // places shown, weeks kept
export const monday = (ms) => new Date(Math.floor(ms / DAY - ((Math.floor(ms / DAY) + 3) % 7)) * DAY).toISOString().slice(0, 10);

// Names are public, so some are refused. The words are stored shifted by 13 letters, to keep them out of plain sight.
const r13 = (s) => s.replace(/[A-Z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 52) % 26) + 65)).split(" ");
const ANYWHERE = r13("SHPX SHX SIPX FUVG AVTTRE AVTTN SNTTBG PHAG JUBER OVGPU ANMV UVGYRE CBEA CHFFL CRAVF ANGML ERGNEQ FYHG QVYQB WVMM CRQB ENCVFG XVYYLBH OYBJWBO JNAXRE GJNG"), WORD = r13("NFF NFFUBYR PBPX QVPX FRK ENCR GVGF SNT PHZ XXX XLF NANY CVFF UBZB FCVP PUVAX TBBX XVXR GENAAL QLXR PBBA FF");
const LEET = { 0: "O", 1: "I", 3: "E", 4: "A", 5: "S", 7: "T", 8: "B" };
export function nameOk(name) {
  if (!name.trim() || name.replace(/\D/g, "").length > 5) return false; // long numbers could be a phone number
  const plain = name.replace(/\d/g, (d) => LEET[d] || d), tight = plain.replace(/ /g, "");
  return ![name.replace(/ /g, ""), tight, tight.replace(/(.)\1+/g, "$1")].some((s) => ANYWHERE.some((w) => s.includes(w))) && ![...name.split(" "), ...plain.split(" "), tight].some((s) => WORD.includes(s));
}

export function makeBoard(sql, B) {
  sql("CREATE TABLE IF NOT EXISTS board (week TEXT, who TEXT, name TEXT, color INTEGER, topper INTEGER, rank INTEGER, score INTEGER, at INTEGER, hidden INTEGER DEFAULT 0, PRIMARY KEY (week, who))");
  const order = "ORDER BY score DESC, at, who", live = "FROM board WHERE week = ? AND hidden = 0";
  const place = (week, who) => { const me = sql(`SELECT score, at ${live} AND who = ?`, week, who)[0]; return me ? { score: me.score, place: 1 + sql(`SELECT COUNT(*) AS n ${live} AND (score > ? OR (score = ? AND (at < ? OR (at = ? AND who < ?))))`, week, me.score, me.score, me.at, me.at, who)[0].n } : null; };
  const list = (week, who, n, owner) => sql(`SELECT who, name, color, topper, rank, score ${live} ${order} LIMIT ?`, week, n).map(({ who: w, ...row }) => ({ ...row, me: w === who, ...(owner && { who: w }) }));
  return {
    view(who, now, owner) {
      const week = monday(now), last = monday(now - 7 * DAY);
      sql("DELETE FROM board WHERE week < ?", monday(now - KEEP * 7 * DAY));
      return { week, ends: Date.parse(week) + 7 * DAY, top: list(week, who, owner ? 500 : TOP, owner), of: sql(`SELECT COUNT(*) AS n ${live}`, week)[0].n, me: who ? place(week, who) : null, last: list(last, who, 3), lastMe: who ? place(last, who) : null };
    },
    // Adds a drive. The points are worked out here, and refused when that truck could not have earned them.
    // `run` holds the pieces of the drive, then of each extra stretch that was banked.
    add(who, build, run, now) {
      const b = B.decode(build), week = monday(now), fits = (got, n) => { const most = B.limit(b.up, n, b.cell); return Array.isArray(got) && got.length === 3 && got.every((v, i) => Number.isInteger(v) && v >= 0 && v <= most[i]); };
      if (!b || !Array.isArray(run) || !run.length || run.length > B.MOST + 1 || !run.every(fits)) return { error: "bad" };
      if (!nameOk(b.name)) return { error: "name" };
      const score = B.total(run), row = [b.name.trim(), b.color, b.topper, b.rank];
      if (!score) return { error: "bad" };
      if (sql("SELECT COUNT(*) AS n FROM board WHERE week = ?", week)[0].n >= 20000) return { error: "full" };
      sql("INSERT INTO board (week, who, name, color, topper, rank, score, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET name = excluded.name, color = excluded.color, topper = excluded.topper, rank = excluded.rank, at = CASE WHEN excluded.score > score THEN excluded.at ELSE at END, score = MAX(score, excluded.score)", week, who, ...row, score, now);
      return this.view(who, now);
    },
    leave(who) { sql("DELETE FROM board WHERE who = ? AND hidden = 0", who); }, // a hidden row stays, so leaving and joining again does not undo it
    hide(who) { sql("UPDATE board SET hidden = 1 WHERE who = ?", who); },
  };
}
