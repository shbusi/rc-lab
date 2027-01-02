const test = require("node:test"), assert = require("node:assert"), { DatabaseSync } = require("node:sqlite"), R = require("./batteries.js");
const NOW = Date.parse("2027-01-06T12:00:00Z"), HOUR = 36e5, DAY = 24 * HOUR, [T, P] = [R.TRUCKS[0].id, R.PACKS[0].sku];
const enc = (s) => new TextEncoder().encode(s), mark = (O, kind, data) => ({ marks: [{ kind, data }], steps: [] });
// A pretend calendar and block explorer. `mined` says whether the calendar has its Bitcoin transaction yet; `lie` makes the block disagree.
async function start() {
  const O = await import("./ots.js"), m = await import("./deploy/records.js"), db = new DatabaseSync(":memory:"), net = { down: false, mined: false, lie: false, sent: 0, asked: [], root: null };
  const reply = (body, ok = true) => ({ ok, status: ok ? 200 : 404, arrayBuffer: async () => body, text: async () => body, json: async () => body });
  const get = async (url, o = {}) => {
    net.asked.push(url); if (net.down) throw Error("down");
    if (url.endsWith("/digest")) { const i = m.ASK.indexOf(url.slice(0, -7)), u = enc(m.LATER[i]); net.sent++; assert.equal(o.body.length, 32); return reply(O.write({ marks: [], steps: [{ tag: 0xf0, arg: Uint8Array.of(i), to: { marks: [], steps: [{ tag: 8, arg: null, to: mark(O, "83dfe30d2ef90c8e", O.join(Uint8Array.of(u.length), u)) }] } }] })); }
    if (url.includes("/timestamp/")) { if (!net.mined || !url.startsWith(m.LATER[1])) return reply(null, false); net.root = await O.sha256(O.join(Uint8Array.of(7), O.unhex(url.split("/").pop()))); return reply(O.write({ marks: [], steps: [{ tag: 0xf1, arg: Uint8Array.of(7), to: { marks: [], steps: [{ tag: 8, arg: null, to: mark(O, "0588960d73d71901", Uint8Array.of(0xd2, 0xfd, 0x3b)) }] } }] })); }
    if (url.includes("/block-height/")) { assert.ok(url.endsWith("/982738")); return reply("a".repeat(64)); }
    return reply({ height: 982738, timestamp: (NOW + 15 * HOUR) / 1000, merkle_root: net.lie ? "0".repeat(64) : O.hex(net.root.slice().reverse()) });
  };
  return { O, ...m, net, db, rec: m.makeRecords((q, ...a) => db.prepare(q).all(...a).map((r) => ({ ...r })), R, get) };
}

test("one answer per person for a truck and pack, and only for ones we list", async () => {
  const { rec, O } = await start();
  await rec.add("a", T, P, true, NOW); await rec.add("b", T, P, true, NOW); let v = await rec.add("a", T, P, false, NOW + 1000);
  assert.deepEqual(v.counts, { [T]: { [P]: [1, 1] } }); assert.equal(v.mine.length, 1); assert.match(v.mine[0].text, /Answer: It didn't fit\nTime: 2027-01-06T12:00:01Z\n/);
  assert.equal(v.mine[0].hash, O.hex(await O.sha256(v.mine[0].text))); assert.equal(rec.days().waiting, 3); await rec.add("a", T, P, false, NOW + 2000); assert.equal(rec.days().waiting, 3, "the same answer twice adds nothing");
  await Promise.all([rec.add("c", T, P, true, NOW), rec.add("c", T, P, true, NOW)]); assert.equal(rec.days().waiting, 4, "a double tap counts once");
  for (const [t, p, f] of [["x", P, true], [T, "x", true], [T, P, 1], [undefined, P, true]]) assert.equal((await rec.add("a", t, p, f, NOW)).error, "bad");
  assert.deepEqual(rec.view(null).mine, []); assert.ok(!JSON.stringify(rec.view(null)).includes("Contributor"));
});
test("a day is filed after midnight, sent once, and called done only when the block agrees", async () => {
  const { rec, O, net } = await start(), v = await rec.add("a", T, P, true, NOW), hash = v.mine[0].hash;
  assert.equal(rec.next(NOW), Date.parse("2027-01-07T00:05:00Z")); await rec.work(NOW); assert.equal(net.sent, 0); assert.equal(rec.days().days.length, 0);
  let t = NOW + 13 * HOUR; net.down = true; await rec.work(t); assert.equal(rec.days().days[0].state, 0); assert.equal(rec.next(t), t + HOUR);
  net.down = false; await rec.work(t); assert.equal(net.sent, 4); assert.equal(rec.days().days[0].state, 1); await rec.work(t); assert.equal(net.sent, 4); assert.equal(rec.days().days[0].state, 1);
  net.mined = net.lie = true; await rec.work(t); assert.equal(rec.days().days[0].state, 1, "a block that disagrees is not proof");
  net.lie = false; await rec.work(t); const [d] = rec.days().days; assert.deepEqual([d.state, d.height, d.n, d.time], [2, 982738, 1, NOW + 15 * HOUR]); assert.equal(rec.next(t), null);
  const f = rec.file("2027-01-06"), { digest, chain } = O.unpack(f.proof); assert.ok(f.body.split("\n").includes(hash)); assert.equal(O.hex(digest), O.hex(await O.sha256(f.body))); assert.equal(O.hex(O.pack(digest, O.unpack(f.proof).chain)), O.hex(f.proof));
  assert.equal((await O.marks(chain, digest)).length, 4); assert.equal(rec.file("2027-01-05"), null);
});
test("each file names the one before it", async () => {
  const { rec } = await start(); await rec.add("a", T, P, true, NOW); await rec.add("b", T, P, true, NOW + 3 * DAY); await rec.work(NOW + 9 * DAY);
  const [b, a] = rec.days().days; assert.match(rec.file(a.day).body, /Previous file: none/); assert.ok(rec.file(b.day).body.includes("Previous file: " + a.sha)); assert.equal(b.day, "2027-01-09");
});
test("taking an answer back deletes its words and keeps only the fingerprint; a blocked person no longer counts", async () => {
  const { rec, db } = await start(), { mine: [m] } = await rec.add("a", T, P, true, NOW); rec.drop("a", T, P);
  assert.deepEqual(rec.view("a"), { counts: {}, mine: [], help: { n: 0, name: null, next: { name: "Scout", at: 0 } } }); assert.equal(db.prepare("SELECT COUNT(*) AS n FROM fits").get().n, 0); await rec.work(NOW + DAY); assert.ok(rec.file("2027-01-06").body.includes(m.hash));
  await rec.add("b", T, P, true, NOW); rec.block("b"); assert.deepEqual(rec.view(null).counts, {}); assert.equal((await rec.add("b", T, P, false, NOW)).error, "blocked");
});
test("calendars named inside a proof are only asked when we know them, and broken proofs are refused", async () => {
  const { O, LATER, ASK } = await start(); assert.equal(ASK.length, LATER.length);
  for (const b of ["", "00", "ff", "f0", "f005", "0800", "67"]) assert.throws(() => O.parse(O.unhex(b)), undefined, b);
  assert.throws(() => O.unpack(enc("hello"))); assert.throws(() => O.parse(O.join(...Array(500).fill(Uint8Array.of(8)))), /deep/);
});
test("a pack is confirmed by three owners who mostly agree", () => {
  const { say } = require("./fits.js");
  for (const [c, want] of [[undefined, ""], [[1, 0], "1 owner says it fits."], [[0, 2], "2 owners say it doesn't fit."], [[2, 1], "2 owners say it fits, 1 says it doesn't."], [[3, 0], "Confirmed: 3 of 3 owners say it fits."], [[3, 1], "Confirmed: 3 of 4 owners say it fits."], [[3, 2], "3 owners say it fits, 2 say it doesn't."], [[1, 3], "Warning: 3 of 4 owners say it doesn't fit."]]) assert.equal(say(c), want);
});
test("confirmed answers raise your grade, for the first five who got it right", async () => {
  const { rec } = await start(), help = (w) => rec.view(w).help, state = (w) => rec.view(w).mine[0].state;
  await rec.add("a", T, P, true, NOW); assert.deepEqual(help("a"), { n: 0, name: "Scout", next: { name: "Tester", at: 1 } }); assert.equal(state("a"), "waiting");
  await rec.add("no", T, P, false, NOW); for (const [i, w] of ["b", "c", "d", "e", "f"].entries()) await rec.add(w, T, P, true, NOW + i);
  assert.deepEqual([state("a"), state("e"), state("f"), state("no")], ["counts", "counts", "late", "other"]); assert.equal(help("a").name, "Tester"); assert.equal(rec.helped("f"), 0); assert.equal(rec.helped("nobody"), 0);
  for (const p of R.PACKS.slice(1, 7)) for (const w of ["a", "b", "c"]) await rec.add(w, T, p.sku, false, NOW); assert.deepEqual(help("a"), { n: 7, name: "Master Tech", next: null });
  rec.block("b"); assert.equal(rec.helped("a"), 1, "a blocked person's agreement stops counting");
});
test("nobody can answer for more packs than a person could own", async () => {
  const { rec } = await start(); let n = 0, last; for (const t of R.TRUCKS.slice(0, 2)) for (const p of R.PACKS) { last = await rec.add("a", t.id, p.sku, true, NOW); if (!last.error) n++; }
  assert.equal(n, 20); assert.equal(last.error, "many"); assert.equal((await rec.add("a", T, P, false, NOW)).error, undefined, "changing one still works");
});
test("grades read well", () => {
  const { grade } = require("./fits.js"); assert.equal(grade({ n: 0, name: "Scout", next: { name: "Tester", at: 1 } }), "You're a Scout. 1 more confirmed answer makes you a Tester."); assert.equal(grade({ n: 1, name: "Tester", next: { name: "Expert", at: 3 } }), "You're a Tester, with 1 confirmed answer. 2 more confirmed answers make you an Expert."); assert.equal(grade({ n: 6, name: "Master Tech", next: null }), "You're a Master Tech, with 6 confirmed answers."); assert.equal(grade({ n: 0, name: null }), "");
});
