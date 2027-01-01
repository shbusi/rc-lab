const test = require("node:test"), assert = require("node:assert");
const B = require("./build.js");
const good = (x = {}) => ({ ...B.fresh(), name: "RILEY", mesh: 50, turns: Object.fromEntries(B.TURNS.map((t) => [t, 70])), on: B.PARTS.map((p) => p.id), ...x });
const turn = (k, v) => good({ turns: { ...good().turns, [k]: v } });

test("parts go on in an order that works, and the body goes last", () => {
  const b = B.fresh();
  for (const p of B.PARTS) { assert.deepEqual(B.missing(b, p.id), [], p.id); b.on.push(p.id); }
  assert.deepEqual(B.missing(B.fresh(), "fl"), ["front"]);
  assert.deepEqual(B.missing(B.fresh(), "pinion"), ["motor"]);
  assert.equal(B.missing(B.fresh(), "body").length, 11);
});
test("a perfect build is the fastest there is", () => {
  const best = B.race(good()); assert.equal(best.time, 3.5); assert.equal(best.stop, null); assert.deepEqual(best.faults, []);
  for (const p of B.PINIONS) for (const mesh of [0, 40, 49, 51, 60, 100]) assert.ok(B.ahead(B.race(good({ pinion: p, mesh })), best) < 0);
});
test("every sloppy job has its own result, and points at the part to fix", () => {
  for (const w of B.WHEELS) { const r = B.race(turn(w, 20)); assert.ok(r.stop); assert.equal(r.faults[0].part, w); }
  assert.ok(B.race(turn("motor", 10)).stop); assert.ok(B.race(good({ mesh: 90 })).stop);
  for (const r of [B.race(good({ mesh: 10 })), B.race(turn("front", 110)), B.race(turn("rear", 10)), B.race(turn("fl", 110))]) { assert.equal(r.stop, null); assert.equal(r.faults.length, 1); assert.ok(r.time > 3.65); }
  assert.ok(B.race(good({ turns: {} })).stop, "untightened screws count as loose");
});
test("a finish beats a stop, and a longer run beats a shorter one", () => {
  const ok = B.race(good({ mesh: 0, pinion: 20 })), a = B.race(turn("fl", 0)), c = B.race(good({ mesh: 90 }));
  assert.ok(B.ahead(ok, a) > 0); assert.ok(B.ahead(c, a) > 0); assert.equal(B.ahead(a, a), 0);
});
test("a build survives the trip through a link, and bad links are refused", () => {
  const b = good({ name: "JO 42", color: 3, pinion: 17, mesh: 44 }), s = B.encode(b);
  assert.deepEqual(B.decode(s), b); assert.match(s, /^[\w.-]+$/); assert.ok(B.decode(B.encode(good({ name: "" }))));
  for (const x of ["", "1_<B>_0_18_50_70.70.70.70.70.70.70", s.replace("_3_", "_9_"), s.replace("_17_", "_40_"), s.replace("_44_", "_999_"), s + ".1", null]) assert.equal(B.decode(x), null, x);
  assert.equal(B.cleanName("<img onerror=x>riley smith"), "IMG ONERRO");
});
