const test = require("node:test");
const assert = require("node:assert");
const G = require("./gear.js");
const near = (a, b, e) => assert.ok(Math.abs(a - b) <= e, `${a} is not near ${b}`);

test("stock final drive matches published figures", () => {
  near(G.fdr(G.TRUCKS.granite), 10.83, 0.01);
  near(G.fdr(G.TRUCKS.slash), 11.82, 0.03);
});
test("speed agrees with a hand calculation", () => {
  // 3200 * 11.1 / 10.83 = 3280 rpm; * pi * 0.130 m * 60 = 80.4 km/h = 49.9 mph
  near(G.mph(G.TRUCKS.granite), 49.9, 0.1);
});
test("pinionFor returns the smallest pinion that reaches the target", () => {
  const t = G.TRUCKS.slash;
  const p = G.pinionFor(t, 60);
  assert.ok(G.mph({ ...t, pinion: p }) >= 60);
  assert.ok(G.mph({ ...t, pinion: p - 1 }) < 60);
  assert.equal(G.pinionFor(t, G.mph(t)), t.pinion);
  assert.equal(G.pinionFor(t, 999), null);
});
test("load rises in step with pinion size", () => {
  const t = G.TRUCKS.granite;
  near(G.loadChange({ ...t, pinion: 18 }, t), 0.2, 1e-9);
});
test("bad input is rejected", () => {
  for (const v of [NaN, 0, -3, 15.5, 1e9]) assert.equal(G.valid("pinion", v), false);
  assert.equal(G.valid("internal", 2.85), true);
});
