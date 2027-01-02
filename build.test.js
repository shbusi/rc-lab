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
  const x = good({ extras: 10, up: [3, 0, 1, 2, 3, 1] }); assert.deepEqual(B.decode(B.encode(x)), x); assert.deepEqual(B.decode(B.encode(x).slice(0, -2)).up, [3, 0, 1, 2, 0, 0], "links from before bodies had grades"); assert.equal(B.decode(s + "_16_0000"), null);
  assert.equal(B.cleanName("<img onerror=x>riley smith"), "IMG ONERRO");
});
test("every trail can be driven clean, and pays for something", () => {
  for (let seed = 0; seed < 300; seed++) {
    const c = B.course(seed), line = c.filter((i) => i.kind !== "rock"), rocks = c.filter((i) => i.kind === "rock");
    assert.ok(rocks.length > 20 && line.length > 80, "seed " + seed);
    line.forEach((p, i) => { assert.ok(Math.abs(p.z) <= B.DRIVE.half - 8); if (i) assert.ok(Math.abs(p.z - line[i - 1].z) <= 17.001); });
    for (const r of rocks) assert.ok(Math.abs(r.z - line.find((p) => p.x === r.x).z) >= 29, "a rock sits on the line, seed " + seed);
    const got = Object.fromEntries(B.KINDS.map((k) => [k, c.filter((i) => i.kind === k).length]));
    assert.ok(B.canMake(got, B.EXTRAS[3]) || got.bolt > 60);
  }
  assert.deepEqual(B.course(7), B.course(7)); assert.notDeepEqual(B.course(7), B.course(8));
});
test("extras cost what they say", () => {
  const e = B.EXTRAS[1]; assert.equal(B.canMake({ bolt: 40, spring: 5 }, e), false); assert.deepEqual(B.pay({ bolt: 45, spring: 6, gear: 2 }, e), { bolt: 5, spring: 0, gear: 2 });
});
test("a crate never repeats, and every drive has one", () => {
  for (const luck of [0, 0.5, 0.999999]) { let found = 0; for (let i = 0; i < B.TOPPERS.length; i++) { const t = B.open(found, luck); assert.ok(t && !B.has(found, t.id)); found |= 1 << (t.id - 1); } assert.equal(found, B.ALL); assert.equal(B.open(found, luck), null); }
  for (const seed of [1, 7, 99]) { const c = B.course(seed).filter((i) => i.kind === "crate"); assert.equal(c.length, 1); assert.ok(c[0].x < B.DRIVE.speed * B.DRIVE.seconds * 0.4, "reachable before the earliest breakdown"); }
});
test("rank goes up with what you own, and its top is exactly everything", () => {
  const up = [3, 3, 3, 3, 3, 3]; assert.equal(B.RANKS[B.rank(0)].name, "Rookie"); assert.equal(B.points(up, B.ALL, 15, true), B.RANKS.at(-1).at); assert.equal(B.rank(B.points(up, B.ALL, 15, false)), 4);
  for (let p = 1; p < 40; p++) assert.ok(B.rank(p) >= B.rank(p - 1));
});
test("topper and rank travel in the link, and older links still open", () => {
  for (const more of [{ topper: 12, rank: 5 }, { topper: 0, rank: 1 }, { topper: 3, rank: 0, up: [1, 0, 0, 0, 0, 0] }]) { const b = good(more); assert.deepEqual(B.decode(B.encode(b)), b); }
  assert.equal(B.decode(B.encode(good({ topper: 16 }))), null); assert.deepEqual(B.race(good({ topper: 12, rank: 5 })), B.race(good()));
  assert.equal(B.decode("1_SHOP-TRUCK_4_17_58_66.74.62.78.66.72.80_0_0000").topper, 0);
});
test("every extra stretch has a way through, and the same pieces for everyone", () => {
  for (let n = 1; n <= B.MOST; n++) for (const seed of [1, 2, 77, 1e9]) {
    const c = B.stretch(seed, n), rows = Map.groupBy(c.filter((i) => i.kind === "rock"), (i) => i.x); assert.ok([...rows.values()].every((r) => r.length < 3));
    for (const p of c.filter((i) => i.kind !== "rock")) for (const r of c.filter((i) => i.kind === "rock")) assert.ok(Math.abs(p.x - r.x) > 22 || Math.abs(p.z - r.z) > 15, "a piece inside a rock");
    assert.deepEqual(B.KINDS.map((k) => c.filter((i) => i.kind === k).length), B.limit([], n)); assert.ok(c[0].x > 400);
  }
  assert.ok(B.pace(2) > B.pace(1)); assert.equal(B.total([[1, 1, 1], [1, 0, 0], [0, 0, 1]]), 8 + 2 + 15); assert.equal(B.total([[1, 1, 1]]), 8);
});
test("every grade helps on the trail, and never in a race", () => {
  const P = (i, g) => B.perks([0, 1, 2, 3, 4, 5].map((k) => (k === i ? g : 0)));
  for (let g = 1; g < B.GRADES.length; g++) { assert.ok(P(0, g).reach > P(0, g - 1).reach); assert.ok(P(1, g).slow < P(1, g - 1).slow && P(1, g).lose <= P(1, g - 1).lose); assert.ok(P(2, g).speed > P(2, g - 1).speed); assert.ok(P(3, g).turn > P(3, g - 1).turn); assert.ok(P(4, g).seconds > P(4, g - 1).seconds); assert.ok(P(5, g).smash > P(5, g - 1).smash); }
  assert.ok(P(2, 3).speed * P(4, 3).seconds <= B.course(1).at(-1).x + 60, "the trail must not run out of pieces"); assert.equal(B.UPS.length, B.fresh().up.length);
  assert.deepEqual(B.race(good({ up: [3, 3, 3, 3, 3, 3] })), B.race(good()));
});
test("steering is quick, never overshoots, and feels the same at any frame rate", () => {
  const go = (fps, t, turn = 150) => { let z = 0, v = 0, top = 0, peak = 0; for (let i = 0; i < Math.round(fps * t); i++) { [z, v] = B.swerve(z, v, 36, turn, 1 / fps); top = Math.max(top, v); peak = Math.max(peak, z); } return { z, top, peak }; };
  for (const fps of [20, 30, 60, 120]) { const r = go(fps, 1.5); assert.ok(Math.abs(r.z - 36) < 0.5 && r.peak < 36.01 && r.top <= 151, `${fps} ${JSON.stringify(r)}`); }
  for (const t of [0.1, 0.2, 0.4]) assert.ok(Math.abs(go(30, t).z - go(120, t).z) < 0.5);
  assert.ok(go(60, 0.3).z > 24, "most of the way in 0.3 s"); assert.ok(go(60, 0.2, B.perks([0, 0, 0, 3]).turn).z > go(60, 0.2).z);
});
test("battery and hydrogen each have their own strength, and races ignore both", () => {
  for (const up of [[0, 0, 0, 0, 0, 0], [3, 3, 3, 3, 3, 3]]) {
    const a = B.perks(up, 0), h = B.perks(up, 1); assert.deepEqual(B.perks(up), a);
    assert.ok(h.seconds > a.seconds && h.speed < a.speed && h.turn < a.turn && h.slow > a.slow); assert.equal(h.rush, a.speed);
    const more = (h.speed * h.seconds) / (a.speed * a.seconds); assert.ok(more > 1.04 && more < 1.12, String(more)); assert.ok(h.speed * h.seconds <= B.course(1).at(-1).x + 60, "the trail must not run out of pieces");
    assert.ok(B.worth(B.limit(up, 0, 1)) > B.worth(B.limit(up, 0))); assert.deepEqual(B.limit(up, 2, 1), B.limit(up, 2));
  }
  for (const b of [good({ cell: 1 }), good({ cell: 1, topper: 4, rank: 2, up: [1, 2, 3, 0, 1, 2] })]) { assert.deepEqual(B.decode(B.encode(b)), b); assert.deepEqual(B.race(b), B.race({ ...b, cell: 0 })); }
  assert.ok(!B.encode(good({ rank: 1 })).endsWith("_0_1_0")); assert.equal(B.decode(B.encode(good({ cell: 1 })).slice(0, -1) + "2"), null);
});
test("the toppers for helping owners match the grades, stay out of crates and give no points", () => {
  const H = require("./batteries.js").HELP; assert.deepEqual(B.GIFTS.map((g) => g.need), H.slice(1).map((h) => h.at)); assert.ok(B.GIFTS.every((g) => !B.TOPPERS.some((t) => t.id === g.id) && !(B.ALL & (1 << (g.id - 1)))));
  for (const g of B.GIFTS) { const b = good({ topper: g.id }); assert.deepEqual(B.decode(B.encode(b)), b); assert.equal(B.hat(g.id), g); }
});
