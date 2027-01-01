const test = require("node:test"), assert = require("node:assert"), { TRUCKS, PACKS, check, find } = require("./batteries.js");
const T = (id) => TRUCKS.find((t) => t.id === id), P = (sku) => PACKS.find((p) => p.sku === sku);
test("a 35 mm Spektrum 3S needs the taller hold-down on a Slash VXL", () => {
  const r = check(T("slash-vxl"), P("SPMX53S50H5"));
  assert.equal(r.state, "strap"); assert.equal(r.adapter, true);
});
test("without that option the same pack is too tall", () => {
  const r = check(T("slash-v3200"), P("SPMX53S50H5"));
  assert.equal(r.state, "no"); assert.deepEqual(r.why, ["10 mm too tall"]);
});
test("3S is refused on a 2S truck even when the size fits", () => assert.equal(check(T("slash-bl2s"), P("2872X")).state, "no"));
test("the Granite V4 tray is tight for a 138 mm pack and too short for 155 mm", () => {
  assert.equal(check(T("granite-v4"), P("SPMX53S50H5")).state, "tight");
  assert.deepEqual(check(T("granite-v4"), P("2872X")).why, ["16 mm too long"]);
});
test("a Traxxas pack made for the Slash fits it with no adapter", () => {
  const r = check(T("slash-vxl"), P("2872X")); assert.equal(r.state, "fits"); assert.equal(r.adapter, false);
});
test("packs that fit with the right plug come first, misfits last", () => {
  for (const t of TRUCKS) {
    const r = find(t, 0), bad = r.findIndex((x) => x.state === "no");
    assert.equal(r.length, PACKS.length); assert.ok(r[0].state !== "no");
    if (bad >= 0) assert.ok(r.slice(bad).every((x) => x.state === "no"));
  }
});
test("a pack that would slide around is never the first pick", () => { for (const t of TRUCKS) assert.equal(find(t, 0)[0].loose, false); });
