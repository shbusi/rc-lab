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
  assert.deepEqual(rec.view("a"), { counts: {}, mine: [] }); assert.equal(db.prepare("SELECT COUNT(*) AS n FROM fits").get().n, 0); await rec.work(NOW + DAY); assert.ok(rec.file("2027-01-06").body.includes(m.hash));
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
