const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), { book, pictures, OUT } = require("./history.js");
test("every step of a design has its pictures, its code and its words", () => {
  const all = book(), seen = new Set(["README.md", "history.json"]); assert.ok(Object.keys(all).length);
  for (const [k, list] of Object.entries(all)) { assert.equal(new Set(list.map((e) => e.version)).size, list.length);
    for (const e of list) { assert.match(e.commit, /^[0-9a-f]{40}$/); assert.ok(e.code.length && e.asked && e.changed && e.decision); assert.doesNotMatch(JSON.stringify(e), /\S+@\S+\.\S+/); for (const f of pictures(k, e.version)) { assert.ok(fs.statSync(path.join(OUT, f)).size > 5000, f); seen.add(f); } } }
  assert.deepEqual(fs.readdirSync(OUT).filter((f) => !seen.has(f)), []);
});
