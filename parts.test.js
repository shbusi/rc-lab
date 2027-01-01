const test = require("node:test"), assert = require("node:assert"), { JOBS, bill } = require("./parts.js");
test("a front corner: arm, C-hub and steering block", () => {
  const b = { farm: 1, chub: 1, steer: 1 };
  assert.equal(bill("slash", b).total, 20);
  assert.equal(bill("granite", b).total, 17.97);
});
test("driveshafts: singles on the Slash, a pair on the Granite", () => {
  assert.equal(bill("slash", { fshaft: 1 }).total, 10);
  assert.equal(bill("slash", { fshaft: 2 }).total, 20);
  assert.equal(bill("granite", { fshaft: 1 }).total, 18.99);
  assert.equal(bill("granite", { fshaft: 2 }).total, 18.99);
});
test("one Granite bumper set covers front and rear", () => {
  assert.equal(bill("granite", { fbump: 1 }).total, 9.99);
  assert.equal(bill("granite", { fbump: 1, rbump: 1 }).total, 9.99);
  assert.equal(bill("slash", { fbump: 1, rbump: 1 }).total, 21);
});
test("front and rear arms are never assumed to share a pack", () => assert.equal(bill("slash", { farm: 1, rarm: 1 }).total, 20));
test("the Granite ring and pinion is two parts", () => assert.equal(bill("granite", { rring: 1 }).total, 16.98));
test("nothing broken costs nothing", () => assert.deepEqual(bill("slash", {}), { lines: [], total: 0 }));
test("every job has both trucks, a link and a price", () => {
  for (const j of JOBS) for (const t of ["slash", "granite"]) for (const p of j[t]) assert.ok(p.price > 0 && p.url.startsWith("https://") && p.holds > 0);
});
