const test = require("node:test"), assert = require("node:assert"), D = require("./decals.js");
const q = { style: "speed", name: "Riley", number: "27", main: "#ffffff", accent: "#ffd400", edge: "#0a1230" };
test("text typed by a visitor never reaches the SVG as markup", () => {
  const svg = D.sheet({ ...q, name: '<img src=x onerror=alert(1)>"', number: '"><', main: '"/><script>', style: "__proto__" });
  assert.doesNotMatch(svg, /img|script|onerror|NaN|undefined|Infinity/i);
});
test("characters we can't draw are reported, not silently changed", () => {
  const o = D.options({ ...q, name: "Ryan 😎 민" }); assert.equal(o.name, "RYAN"); assert.deepEqual(o.bad, ["😎", "민"]);
});
test("names stop at 14 characters and numbers at 3", () => {
  const o = D.options({ ...q, name: "abcdefghijklmnopqrs", number: "12345" }); assert.equal(o.name.length, 14); assert.equal(o.number, "123");
});
test("accents and curly apostrophes work", () => assert.equal(D.options({ ...q, name: "O’Niño" }).name, "O'NIÑO"));
test("every style draws every sticker, and an empty name or number is simply left out", () => {
  for (const style of Object.keys(D.STYLES)) {
    assert.doesNotMatch(D.sheet({ ...q, style }), /NaN|undefined|Infinity/);
    assert.ok(D.sheet({ ...q, style, name: "" }).length < D.sheet({ ...q, style }).length);
  }
});
test("stickers stay on the page and never overlap", () => {
  D.LAYOUT.forEach(([, x, y, w, h], i) => {
    assert.ok(x >= 6 && y >= 6 && x + w <= D.PAGE.w - 6 && y + h <= D.PAGE.h - 6);
    D.LAYOUT.slice(i + 1).forEach(([, X, Y, W, H]) => assert.ok(x + w <= X || X + W <= x || y + h <= Y || Y + H <= y));
  });
});
