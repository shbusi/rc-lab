const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs"), { DatabaseSync } = require("node:sqlite"), S = require("./bodies.js"), R = require("./batteries.js");
const NOW = Date.parse("2027-01-06T12:00:00Z"), DAY = 864e5, code = (o) => S.encode({ ...S.decode(S.STARTERS[0].code), ...o });
const A = code({ type: 2, nose: 2, hood: 2, c1: 5, c2: 1 }), B = code({ type: 3, nose: 1, c1: 8, c2: 10, face: 0 });
async function start() {
  const db = new DatabaseSync(":memory:"), sql = (q, ...a) => db.prepare(q).all(...a).map((r) => ({ ...r })), { makeRecords } = await import("./deploy/records.js"), { makeDesigns } = await import("./deploy/designs.js");
  const rec = makeRecords(sql, R, async () => { throw Error("down"); }); return { db, rec, des: makeDesigns(sql, S, rec), O: await import("./ots.js") };
}
test("a code holds every choice, and there is only one way to write it", () => {
  for (let i = 0; i < 500; i++) { const d = S.random(), c = S.encode(d); assert.deepEqual(S.decode(c), d); assert.equal(c.length, 25); }
  for (const c of [null, "", "B1", "B2" + A.slice(2), A + "0", A.toUpperCase().replace("B1", "b1"), A.replace(/^B1-./, "B1-9"), "B1-0000000-000-0z00000-00", "B1-0000000-000-0500000-00"]) assert.equal(S.decode(c), null, String(c));
});
test("the meaning of a code is frozen, because receipts hold codes", () => {
  assert.equal(S.STARTERS[2].code, "B1-2200211-220-6334121-88"); const first = { type: 4, nose: 3, hood: 3, roof: 3, rake: 3, flare: 4, tail: 3, face: 4, top: 4, rack: 4, c1: 12, c2: 12, c3: 12, pattern: 9, size: 3, finish: 4, glass: 4 };
  assert.deepEqual(S.FIELDS.map((f) => f.id), Object.keys(first)); for (const f of S.FIELDS) assert.ok(f.of.length >= first[f.id] && f.of.length <= 36, f.id);
  for (const s of S.STARTERS) assert.ok(S.decode(s.code), s.id); for (const a of S.STARTERS) for (const b of S.STARTERS) assert.ok(a === b || S.apart(a.code, b.code) >= S.SAME);
});
test("publishing gives a public receipt that holds the whole design, and files its fingerprint", async () => {
  const { des, rec, O } = await start(), { added: d } = await des.add("a", { code: A, name: "night owl!", by: "riley" }, NOW);
  assert.match(d.text, new RegExp(`^RC Lab record\nBody design: ${A}\nName: NIGHT OWL\nDesigner: RILEY, [0-9a-f]{16}\nBased on: nothing\nTime: 2027-01-06T12:00:00Z\nRandom code: [0-9a-f]{32}\n$`)); assert.equal(d.hash, O.hex(await O.sha256(d.text)));
  assert.equal(rec.days().waiting, 1); await rec.work(NOW + DAY); assert.ok(rec.file("2027-01-06").body.split("\n").includes(d.hash));
  const [seen] = des.view(null).list; assert.equal(seen.mine, false); assert.equal(seen.block, null); assert.ok(!("who" in seen) && des.view("x", {}, true).list[0].who === "a"); assert.equal(des.view("a").list[0].mine, true);
});
test("a copy is refused, a remix is credited, and two at once can't both win", async () => {
  const { des } = await start(), { added: d } = await des.add("a", { code: A, name: "ONE", by: "A" }, NOW), near = S.encode({ ...S.decode(A), number: 42, glass: 3, c3: 2 }), far = S.encode({ ...S.decode(A), type: 1, glass: 1, c3: 4, flare: 0 });
  for (const c of [A, near]) { const r = await des.add("b", { code: c, name: "TWO", by: "B", base: d.hash }, NOW); assert.deepEqual([r.error, r.to.name], ["close", "ONE"]); }
  assert.equal((await des.add("a", { code: S.look(A) + "-42", name: "TWO", by: "A" }, NOW)).error, "same"); assert.ok((await des.add("a", { code: near, name: "TWO", by: "A" }, NOW)).added, "your own can be close");
  const { added: r } = await des.add("b", { code: far, name: "TWO", by: "B", base: d.hash }, NOW); assert.deepEqual(r.base, { name: "ONE", by: "A" }); assert.ok(r.text.includes("Based on: " + d.hash)); assert.equal(des.view(null, { hash: d.hash }).list[0].remixes, 1);
  const two = await Promise.all(["c", "d"].map((w) => des.add(w, { code: B, name: "RACE", by: w }, NOW))); assert.equal(two.filter((x) => x.added).length, 1);
  assert.equal((await des.add("e", { code: S.STARTERS[1].code, name: "MINE", by: "E" }, NOW)).to.by, "RC LAB"); assert.match((await des.add("e", { code: code({ type: 1, roof: 0, flare: 3, c1: 11 }), name: "MINE", by: "E", base: "HAULER" }, NOW)).added.text, /Based on: HAULER, an RC Lab starter/);
});
test("bad names, bases and codes are refused", async () => {
  const { des, rec } = await start(), go = async (o, w = "a") => (await des.add(w, { code: A, name: "OK", by: "ME", ...o }, NOW)).error;
  for (const o of [{ name: "" }, { name: "!!" }, { by: " " }, { by: undefined }, { name: "5551234567" }, { by: "SH1T" }]) assert.equal(await go(o), "name", JSON.stringify(o));
  assert.equal(await go({ code: "x" }), "bad"); assert.equal(await go({ base: {} }), "bad"); for (const base of ["0".repeat(64), "NOPE"]) assert.equal(await go({ base }), "base"); rec.block("z"); assert.equal(await go({}, "z"), "blocked"); assert.equal(rec.days().waiting, 0);
});
test("a design can be taken back by its maker only; hidden and blocked ones stay away", async () => {
  const { des, rec, db } = await start(), { added: d } = await des.add("a", { code: A, name: "ONE", by: "A" }, NOW), { added: r } = await des.add("b", { code: B, name: "TWO", by: "B", base: d.hash }, NOW);
  des.drop("b", d.hash); assert.equal(des.view(null).of, 2); des.drop("a", d.hash); assert.equal(des.view(null).of, 1); assert.equal(db.prepare("SELECT COUNT(*) AS n FROM designs WHERE text LIKE '%ONE%'").get().n, 0); assert.equal(rec.days().waiting, 2, "fingerprints stay");
  assert.deepEqual(des.view(null, { hash: r.hash }).list[0].base, { name: null }); des.hide(r.hash); des.drop("b", r.hash); assert.equal(des.view("b").of, 0); assert.equal(db.prepare("SELECT COUNT(*) AS n FROM designs").get().n, 1);
});
test("the list comes in pages, and a person has a limit", async () => {
  const { des } = await start(); let n = 0, i = 0; const seed = () => ((i = (i * 1103515245 + 12345) % 2147483648) / 2147483648); let last;
  while (n < S.MOST) { last = await des.add("a", { code: S.encode(S.random(seed)), name: "D" + n, by: "A" }, NOW + n); if (last.added) n++; }
  assert.equal((await des.add("a", { code: A, name: "MORE", by: "A" }, NOW)).error, "many"); const one = des.view(null), two = des.view(null, { before: one.list.at(-1).id }); assert.deepEqual([one.list.length, one.more, two.list.length, two.more, one.of], [24, true, 6, false, 30]); assert.equal(one.list[0].name, "D29"); assert.equal(des.view("b", { mine: true }).of, 0);
});
// Three designs by a, b and c, in the week of 2027-01-04. NOW is its Wednesday.
const NEXT = Date.parse("2027-01-11T00:05:00Z"), ip = (n) => "10.0.0." + n;
async function trio() {
  const x = await start(), put = async (w, c) => (await x.des.add(w, { code: c, name: "BODY " + w, by: w }, NOW)).added.hash; return { ...x, h: [await put("a", A), await put("b", B), await put("c", code({ type: 1, nose: 1, c1: 9, c2: 6, face: 3, tail: 2 }))] };
}
test("everyone has three votes a week, none for their own design, and can take one back", async () => {
  const { des, rec, h } = await trio(), go = (w, i, n = 1) => des.vote(w, h[i], ip(n), NOW); assert.equal((await go("a", 0)).error, "own"); assert.deepEqual(await go("a", 1), { votes: 1, left: 2 }); assert.deepEqual(await go("a", 1), { votes: 1, left: 2 }, "twice counts once");
  const { added: d } = await des.add("d", { code: code({ type: 3, nose: 2, hood: 2, c1: 0, c2: 7, tail: 1 }), name: "FOUR", by: "D" }, NOW), { added: e } = await des.add("d", { code: code({ type: 2, nose: 1, hood: 0, c1: 3, c2: 9, tail: 2 }), name: "FIVE", by: "D" }, NOW);
  await go("a", 2); assert.equal((await des.vote("a", d.hash, ip(1), NOW)).left, 0); assert.equal((await des.vote("a", e.hash, ip(1), NOW)).error, "spent"); assert.equal(des.unvote("a", h[2], NOW).left, 1); assert.equal((await des.vote("a", e.hash, ip(1), NOW)).left, 0);
  const v = des.view("a", {}, false, NOW); assert.deepEqual([v.vote.left, v.vote.ends, v.list.find((x) => x.hash === h[1]).voted], [0, Date.parse("2027-01-11T00:00:00Z"), true]); assert.equal(des.view(null, {}, false, NOW).vote.left, 3);
  assert.equal((await des.vote("x", "0".repeat(64), ip(1), NOW)).error, "gone"); assert.equal((await des.vote("x", "zz", ip(1), NOW)).error, "bad"); rec.block("z"); assert.equal((await go("z", 0)).error, "blocked");
});
test("one network can give a design two votes at most, and its address is never stored", async () => {
  const { des, db, h } = await trio(); for (const w of ["p", "q"]) assert.ok((await des.vote(w, h[0], "2001:db8:1:2:aaaa::" + w.charCodeAt(0), NOW)).votes); assert.equal((await des.vote("r", h[0], "2001:db8:1:2:ffff::9", NOW)).error, "net"); assert.ok((await des.vote("r", h[0], "2001:db8:1:3::9", NOW)).votes);
  assert.ok(!JSON.stringify(db.prepare("SELECT * FROM votes").all()).includes("2001"));
});
test("the week's winner needs three votes, is filed as a record, and can't win again", async () => {
  const { des, rec, db, h, O } = await trio(); for (const [i, w] of ["p", "q", "r"].entries()) { await des.vote(w, h[1], ip(i), NOW + i); await des.vote(w, h[0], ip(i), NOW + 10 + i); } await des.vote("s", h[2], ip(4), NOW);
  assert.deepEqual(des.view(null, { top: true }, false, NOW).list.map((x) => x.hash), [h[1], h[0], h[2]], "a tie goes to whoever got there first"); assert.equal(des.next(NOW), NEXT);
  await des.settle(NOW); assert.equal(des.view(null, {}, false, NOW).vote.won.length, 0); await Promise.all([des.settle(NEXT), des.settle(NEXT)]);
  const v = des.view(null, {}, false, NEXT), [w] = v.vote.won; assert.deepEqual([v.vote.won.length, w.week, w.votes, w.design.name, w.design.won], [1, "2027-01-04", 3, "BODY B", "2027-01-04"]); assert.ok(v.list.every((x) => x.votes === 0));
  const { text } = des.view(null, { week: "2027-01-04" }).list[0]; assert.match(text, /^RC Lab record\nBody of the week: week of 2027-01-04\nDesign: BODY B by B, B1-/); await rec.work(NEXT + DAY); assert.ok(rec.file("2027-01-11").body.split("\n").includes(O.hex(await O.sha256(text)))); assert.equal(rec.days().days.find((d) => d.day === "2027-01-11").n, 1, "counted once");
  for (const t of ["votes", "salts"]) assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n, 0); assert.equal(des.next(NEXT), null); assert.equal((await des.vote("p", h[1], ip(1), NEXT)).error, "won");
  des.drop("b", h[1]); assert.equal(des.view(null, {}, false, NEXT).vote.won[0].design, null); assert.deepEqual(des.view(null, { week: "2027-01-04" }).list, []); assert.ok(!JSON.stringify(db.prepare("SELECT * FROM winners").all()).includes("BODY B"));
});
test("a week without a clear favorite has no winner, and blocked or taken back ones don't count", async () => {
  const { des, rec, h } = await trio(); for (const [i, w] of ["p", "q", "r"].entries()) { await des.vote(w, h[0], ip(i), NOW); await des.vote(w, h[1], ip(i), NOW); } rec.block("r"); des.drop("b", h[1]); await des.settle(NEXT); const v = des.view(null, {}, false, NEXT); assert.equal(v.vote.won.length, 0); assert.equal(des.next(NEXT), null);
});
test("the model file holds every piece a design can use", () => {
  const f = fs.readFileSync(`${__dirname}/models/body-parts.glb`), names = JSON.parse(f.subarray(20, 20 + f.readUInt32LE(12))).nodes.map((n) => n.name);
  for (const [id, k, less] of [["flare", "flare", 1], ["top", "hood", 1], ["rack", "roof", 1], ["tail", "tail", 1], ["face", "face", 0]]) S.FIELDS.find((x) => x.id === id).of.slice(less).forEach((_, i) => assert.ok(names.includes(`b_${k}${i}`), k + i)); for (const n of ["b_rear", "b_bed", "b_cage", "b_seats"]) assert.ok(names.includes(n));
});
test("every shape clears the shock towers and the tires", async () => {
  const { outline } = await import("./body-scene.js"), zero = S.decode(S.STARTERS[0].code);
  for (let i = 0; i < 324; i++) {
    const o = outline({ ...zero, type: i % 4, nose: (i >> 2) % 3, hood: Math.floor(i / 12) % 3, roof: Math.floor(i / 36) % 3, rake: Math.floor(i / 108) % 3 }), p = o.top, at = (x) => { const j = p.findIndex((q, k) => p[k + 1] && q[0] !== p[k + 1][0] && (q[0] - x) * (p[k + 1][0] - x) <= 0); return p[j][1] + ((p[j + 1][1] - p[j][1]) * (x - p[j][0])) / (p[j + 1][0] - p[j][0]); };
    for (const x of [12.6, 13.2, -12.6, -13.2]) assert.ok(at(x) >= 7.6, `${i} ${x}`); for (const x of [-21, -15.5, -9, 9, 15.5, 21]) assert.ok(at(x) > 6.1 || Math.abs(x) > 20, `${i} ${x}`);
    for (let k = 1; k < p.length; k++) assert.ok(p[k][0] <= 23.9 && p[k][0] >= -23.2, String(i));
  }
});
