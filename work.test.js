const test = require("node:test"), assert = require("node:assert"), { DatabaseSync } = require("node:sqlite"), P = require("./bumper.js"), M = require("./sims.js"), R = require("./batteries.js");
const NOW = Date.parse("2027-01-06T12:00:00Z"), DAY = 864e5, REAL = { A: 31.2, B: 4.9, C: 7.5 };
async function start() {
  const db = new DatabaseSync(":memory:"), sql = (q, ...a) => db.prepare(q).all(...a).map((r) => ({ ...r })), { makeRecords } = await import("./deploy/records.js"), { makeWork } = await import("./deploy/work.js");
  const rec = makeRecords(sql, R, async () => { throw Error("down"); }), work = makeWork(sql, P, M, rec); let t = NOW;
  const add = (who, o) => work.add(who, { by: who, ...o }, (t += 1000)), measured = async () => { for (const w of ["ann", "bob", "cat"]) assert.ok((await add(w, { kind: "measure", sizes: REAL })).added); };
  return { db, rec, work, add, measured, O: await import("./ots.js") };
}
const code = (o = {}) => P.encode({ ...P.start(REAL), ...o });

test("a size is confirmed by three owners who agree, not by an average", () => {
  const s = (...v) => P.settle("A", v); assert.deepEqual(s(), { n: 0, agree: 0, ok: false, value: null }); assert.equal(s(30, 30.1).ok, false); assert.deepEqual(s(30, 30.1, 30.3), { n: 3, agree: 3, ok: true, value: 30.1 });
  assert.equal(s(30, 30.1, 35).ok, false); assert.deepEqual(s(30, 30.1, 30.2, 35), { n: 4, agree: 3, ok: true, value: 30.1 }); assert.equal(s(30, 30.1, 30.2, 35, 36).ok, false, "two out of three must agree"); assert.equal(s(30, 30.5, 31).ok, false);
});
test("a drawing code holds every number, and there is only one way to write it", () => {
  assert.equal(code(), "F1-312.49.75.0-740.130.50.60.40.2.1"); assert.deepEqual(P.decode(code()), P.start(REAL));
  for (const c of [null, "", "F1", code() + ".1", code().replace("F1", "F2"), code().replace("740", "0740"), code().replace("740", "745"), code().replace("740", "1200"), code({ k: 4 }), "F1-312.49.75.999-740.130.50.60.40.2.1"]) assert.equal(P.decode(c), null, String(c));
});
test("the meaning of letters, choices and lists is frozen, because receipts hold them", () => {
  assert.equal(P.SIZES.map((s) => s.id).join(""), "ABCDEFGH"); assert.equal(P.CHOICES.map((c) => c.id).join(""), "whteupk"); assert.deepEqual(P.CHOICES.at(-1).of.slice(0, 4), ["None", "Tow hook holes", "Winch slot", "Both"]); assert.equal(M.SIMS.slice(0, 6).map((s) => s.id).join(), "arm,bounce,cool,drain,wire,ramp");
});
test("parts that can't be made are stopped, and anything allowed is sound", () => {
  const stop = (o) => P.check({ ...P.start(REAL), ...o }).stop.length; assert.equal(stop({}), 0); for (const o of [{ w: 45 }, { h: 7, u: 4 }, { B: 10, h: 10 }, { D: 9 }, { w: 54 }, { A: 14, k: 2 }]) assert.ok(stop(o), JSON.stringify(o));
  for (let n = 0; n < 4000; n++) {
    const d = { ...REAL, D: 0 }; for (const c of P.CHOICES) d[c.id] = c.of ? Math.floor(Math.random() * c.of.length) : +(c.min + Math.round(Math.random() * ((c.max - c.min) / c.step)) * c.step).toFixed(1);
    assert.deepEqual(P.decode(P.encode(d)), d); if (P.check(d).stop.length) continue; const s = P.solid(d), r = d.w / 2;
    for (const p of s.posts) assert.ok(Math.abs(p.x) + p.d / 2 <= s.flat && p.z - p.d / 2 > 0 && p.z + p.d / 2 < d.h); for (const h of s.holes) { const low = (d.u * (Math.abs(h.x) + h.d / 2 - s.flat)) / (r - s.flat); assert.ok(h.z - h.d / 2 - low >= 1 && d.h - h.z - h.d / 2 >= 1 && Math.abs(h.x) + h.d / 2 <= r - 1, P.encode(d)); }
    if (s.slot) assert.ok(s.slot.w / 2 < d.A / 2 - d.B / 2);
  }
});
test("numbers stay hidden until you send your own, and confirmed ones are open", async () => {
  const { work, add } = await start(); await add("ann", { kind: "measure", sizes: REAL }); const other = work.view("bob"); assert.deepEqual(other.sizes.A, { n: 1, ok: false }); assert.ok(!JSON.stringify(other).includes("31.2")); assert.deepEqual(work.view("ann").sizes.A.all, [31.2]);
  await add("bob", { kind: "measure", sizes: { A: 31.3 } }); assert.equal(work.view("bob").sizes.A.agree, 2); assert.ok(!("all" in work.view("bob").sizes.B)); await add("cat", { kind: "measure", sizes: { A: 31.1 } }); assert.equal(work.view(null).sizes.A.value, 31.2);
  const again = await add("cat", { kind: "measure", sizes: { A: 40 } }); assert.equal(again.now.sizes.A.n, 3, "a new sheet replaces the old one"); assert.equal(again.now.sizes.A.ok, false); assert.equal((await add("cat", { kind: "measure", sizes: { A: 40 } })).error, "same");
  assert.deepEqual(await add("dan", { kind: "measure", sizes: { A: 300 } }), { error: "size", to: "A" }); for (const sizes of [{}, null, { Z: 3 }, { A: "31" }]) assert.ok((await add("dan", { kind: "measure", sizes })).error);
});
test("a drawing waits for confirmed sizes and must use them", async () => {
  const { work, add, measured } = await start(), v = (o, w = "ann") => add(w, { kind: "version", why: 0, ...o }); assert.equal((await v({ code: code() })).error, "early"); await measured();
  assert.equal((await v({ code: code({ A: 30 }) })).error, "old"); assert.equal((await v({ code: code({ D: 3 }) })).error, "old", "D isn't confirmed"); assert.equal((await v({ code: code({ w: 45 }) })).error, "bad"); assert.equal((await v({ code: code(), why: 99 })).error, "bad");
  const { added: a } = await v({ code: code() }); assert.equal(a.no, 1); assert.equal((await v({ code: code() }, "bob")).error, "same"); const { added: b } = await v({ code: code({ t: 6 }), why: 2, base: a.hash }, "bob"); assert.equal(b.no, 2); assert.match(b.text, new RegExp(`Reason: Stronger\nBased on: version 1, ${a.hash}\nBy: BOB, [0-9a-f]{16}\n`));
  assert.equal(work.view(null).versions[0].base, 1); work.drop("bob", a.hash); assert.equal(work.view(null).versions.length, 2, "only its designer can take it back"); work.drop("ann", a.hash); assert.deepEqual(work.view(null).versions.map((x) => [x.no, x.base]), [[2, 0]]);
  assert.equal((await v({ code: code({ t: 7 }), base: a.hash })).error, "base"); assert.equal((await v({ code: code({ t: 7 }) })).added.no, 3, "numbers are never used twice");
  const two = await Promise.all(["ann", "bob"].map((w) => v({ code: code({ t: 8 }) }, w))); assert.equal(two.filter((x) => x.added).length, 1);
  for (const w of ["ann", "bob", "cat"]) await add(w, { kind: "measure", sizes: { ...REAL, A: 32 } }); assert.deepEqual(work.view(null).versions[0].old, ["A"]);
});
test("a version works once three other people say so", async () => {
  const { work, add, measured } = await start(); await measured(); const { added: v } = await add("ann", { kind: "version", why: 0, code: code() }), t = (w, o = {}) => add(w, { kind: "test", base: v.hash, fit: true, clear: true, drive: 1, stuff: 1, ...o }), see = () => { const { pass, miss, state } = work.view(null).versions[0]; return [pass, miss, state]; };
  for (const w of ["ann", "bob", "cat"]) await t(w); assert.deepEqual(see(), [2, 0, "open"], "the designer's own test doesn't count"); const d = await t("dan"); assert.deepEqual(see(), [3, 0, "works"]); assert.match(d.added.text, /Printed in: PETG\nPosts went in: yes\nTires clear: yes\nDriving: Driven, still fine/);
  await t("dan", { drive: 2 }); assert.deepEqual(see(), [2, 1, "open"]); assert.equal((await t("dan", { drive: 2 })).error, "same"); assert.ok((await t("eve", { fit: "yes" })).error); assert.equal((await add("eve", { kind: "test", base: "0".repeat(64), fit: true, clear: true, drive: 0, stuff: 0 })).error, "base");
  work.drop("ann", v.hash); assert.equal(work.view(null).log.filter((x) => x.kind === "test").length, 0);
});
test("a check files our prediction, not the visitor's", async () => {
  const { work, add } = await start(), s = M.find("arm"), x = M.start(s), said = s.run(x).value, c = (w, o) => add(w, { kind: "check", of: "arm", x, got: said * 1.1, said: 99, ...o }), r = await c("ann"); assert.match(r.added.text, /^RC Lab record\nSimulation: Strength, Bending arm\nInputs: Material PETG, printed solid; Length 100 mm; .*\nPredicted: 9\.0 mm\nMeasured: 9\.918 mm\nBy: ANN, /);
  assert.equal(r.now.list[0].off, 10); assert.deepEqual([r.now.n, r.now.near, r.now.mid], [1, 1, 10]); assert.equal((await c("ann")).error, "same"); for (const o of [{ got: 900 }, { got: -1 }, { got: 0 }]) assert.equal((await c("bob", o)).error, "far"); for (const o of [{ got: "9" }, { of: "nope" }, { x: { ...x, l: 9999 } }, { x: { ...x, l: 101.3 } }, { x: null }]) assert.equal((await c("bob", o)).error, "bad", JSON.stringify(o)); assert.equal(work.view(null, { of: "sims" }).arm.n, 1); assert.equal(work.view(null, { of: "sims" }).drain.n, 0);
});
test("every contribution is filed, its receipt is public, and bad names and blocked people are refused", async () => {
  const { work, rec, add, O, db } = await start(), { added: a } = await add("ann", { kind: "measure", sizes: REAL }); assert.equal(work.view(null, { hash: a.hash }).list[0].text, a.text); assert.equal(a.hash, O.hex(await O.sha256(a.text))); await rec.work(NOW + DAY); assert.ok(rec.file("2027-01-06").body.split("\n").includes(a.hash));
  assert.equal((await add("bob", { kind: "measure", sizes: REAL, by: "  " })).error, "name"); assert.equal((await add("bob", { kind: "measure", sizes: REAL, by: "FUCK" })).error, "name"); work.hide(a.hash); assert.equal(work.view(null).sizes.A.n, 0); rec.block("bob"); assert.equal((await add("bob", { kind: "measure", sizes: REAL })).error, "blocked");
  const { added: b } = await add("cat", { kind: "measure", sizes: REAL }); work.drop("cat", b.hash); assert.ok(!JSON.stringify(db.prepare("SELECT * FROM work").all()).includes(b.text.slice(0, 200))); assert.deepEqual(work.view(null, { hash: b.hash }).list, []);
});
test("the simulations agree with step-by-step integration and known cases", () => {
  const go = (id, o = {}) => { const s = M.find(id), x = { ...M.start(s), ...o }; assert.deepEqual(M.read(s, x), x, id); return s.run(x); }, near = (a, b, e = 0.005) => assert.ok(Math.abs(a / b - 1) < e, `${a} is not near ${b}`);
  { const E = 1700, I = (20 * 64) / 12, F = 4.905; let y = 0, k = 0; const n = 2000, h = 100 / n; for (let i = 0; i < n; i++) { const m = (F * (100 - (i + 0.5) * h)) / (E * I); y += k * h + (m * h * h) / 2; k += m * h; } near(go("arm").value, y); }
  { const k = 50, m = 0.3, c = 2 * 0.04 * Math.sqrt(k * m), h = 1e-5; let x = 1, v = 0, t = 0, ups = 0, was = 0; while (ups < 10) { v += ((-k * x - c * v) / m) * h; x += v * h; t += h; if (was > 0 && v <= 0) ups++; was = v; } near(go("bounce").value, t); }
  { let T = 70; for (let i = 0; i < 60000; i++) T -= ((10 * 0.01 * (T - 21)) / (0.18 * 897)) * 0.01; near(go("cool").value, T); }
  { let h = 0.15, t = 0; while (h > 1e-9) { h -= 0.62 * (5 / 90) ** 2 * Math.sqrt(2 * 9.81 * h) * 1e-3; t += 1e-3; } near(go("drain").value, t); }
  near(go("wire", { g: 16, l: 500, i: 1 }).value, 0.01317, 0.01); near(go("wire", { g: 10, l: 500, i: 1 }).value, 0.003277, 0.01); // copper wire tables: 13.17 and 3.277 ohm per km
  { const a = (9.81 * (0.1 - 0.01 * Math.sqrt(0.99))) / 1.4; let x = 0, v = 0, t = 0; while (x < 1.2) { v += a * 1e-4; x += v * 1e-4; t += 1e-4; } near(go("ramp").value, t); } assert.equal(go("ramp", { h: 10, c: 10 }).value, null);
  for (const s of M.SIMS) for (let n = 0; n < 300; n++) { const x = Object.fromEntries(s.inputs.map((i) => [i.id, i.of ? Math.floor(Math.random() * i.of.length) : +(i.min + Math.round(Math.random() * ((i.max - i.min) / i.step)) * i.step).toFixed(4)])); assert.ok(M.read(s, x), s.id + JSON.stringify(x)); const r = s.run(x); assert.ok(r.value === null || (r.value > 0 - (s.id === "cool") && Number.isFinite(r.value)), s.id); assert.ok(r.pts.every((p) => p.every(Number.isFinite)), s.id); }
});
test("the part you turn in 3D is the part in the drawing: closed, same size, same volume", async () => {
  const { build } = await import("./part-view.js"), T = await import("./lib/three.js"), area = (p) => Math.abs(p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0)) / 2; let n = 0;
  while (n < 150) {
    const d = { ...REAL, D: n % 2 ? 3 : 0 }; for (const c of P.CHOICES) d[c.id] = c.of ? Math.floor(Math.random() * c.of.length) : +(c.min + Math.round(Math.random() * ((c.max - c.min) / c.step)) * c.step).toFixed(1); if (P.check(d).stop.length) continue; n++;
    const s = P.solid(d), g = build(s, d), v = [new T.Vector3(), new T.Vector3(), new T.Vector3()]; let vol = 0, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], edges = new Map(); const key = (a) => [a.x, a.y, a.z].map((x) => Math.round(x * 1e3) || 0).join();
    for (const m of g.children.slice(0, 3)) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i += 3) { v.forEach((q, j) => { q.set(p.getX(i + j), p.getY(i + j), p.getZ(i + j)); [q.x, q.y, q.z].forEach((c, k) => { lo[k] = Math.min(lo[k], c); hi[k] = Math.max(hi[k], c); }); }); const [a, b, c] = v; vol += (a.x * (b.y * c.z - b.z * c.y) - a.y * (b.x * c.z - b.z * c.x) + a.z * (b.x * c.y - b.y * c.x)) / 6; for (const [x, y] of [[a, b], [b, c], [c, a]]) { const k = key(x) + "|" + key(y), r = key(y) + "|" + key(x); if (edges.get(r)) edges.set(r, edges.get(r) - 1); else edges.set(k, (edges.get(k) || 0) + 1); } } }
    const want = d.t * (area(s.front) - s.holes.reduce((t, h) => t + (Math.PI * h.d ** 2) / 4, 0) - (s.slot ? (s.slot.w - 3) * 3 + Math.PI * 2.25 : 0)), box = [d.w, d.h, d.t + d.e];
    assert.ok(Math.abs(vol / want - 1) < 0.005, `${P.encode(d)}: ${vol} and ${want}`); box.forEach((x, k) => assert.ok(Math.abs(hi[k] - lo[k] - x) < 0.01, P.encode(d))); assert.equal([...edges.values()].reduce((a, b) => a + b, 0), 0, "open edges in " + P.encode(d));
  }
});
