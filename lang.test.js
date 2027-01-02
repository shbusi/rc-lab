// Every sentence on sims.html has to exist in every language, with the same numbers, links and tags.
const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs"), M = require("./sims.js"), { NAMES } = require("./lang.js");
const read = (f) => fs.readFileSync(`${__dirname}/${f}`, "utf8"), all = (s, re) => [...s.matchAll(re)].map((m) => m[1]);
function keys() {
  const h = read("sims.html"), js = read("sims-page.js"), sh = read("share.js"), T = (s) => all(s, /\bT\("((?:[^"\\]|\\.)*)"/g), out = [h.match(/<title>(.*?)</)[1], h.match(/name="description" content="([^"]*)"/)[1]];
  for (const m of h.matchAll(/<(\w+)[^>]*\sdata-t(?=[\s>])[^>]*>([\s\S]*?)<\/\1>/g)) out.push(m[2]); out.push(...all(h, /aria-label="([^"]*)" data-l/g));
  for (const s of M.SIMS) { out.push(s.field, s.name, s.ask, s.got, s.way, s.rule, s.leaves, ...s.run(M.start(s)).axes); for (const i of s.inputs) out.push(i.name, ...(i.of || [])); }
  out.push(...all(read("sims.js"), /notes\.push\(\["([^"]*)"/g), ...T(js), ...T(sh), "{0}% more than predicted", "{0}% less than predicted", "the same as predicted", ...all(sh.match(/const SAID = \{.*\}/)[0], /: "([^"]*)"/g));
  return [...new Set(out)].filter((k) => !/^(That version was|Sizes A, B|The confirmed sizes)/.test(k)); // only drawing.html says these
}
module.exports = keys;
const shape = (s) => [...s.matchAll(/\{\d\}|<[^>]+>/g)].map((m) => m[0]).sort().join("|");
test("every language has every sentence", () => {
  const want = keys(); assert.ok(want.length > 120);
  for (const l of Object.keys(NAMES).filter((l) => l !== "en")) {
    const w = require(`./lang/sims-${l}.js`); assert.deepEqual(want.filter((k) => !w[k]), [], l); assert.deepEqual(Object.keys(w).filter((k) => !want.includes(k)), [], `${l}: no longer used`);
    for (const k of want) assert.equal(shape(w[k]), shape(k), `${l}: ${k}`); assert.ok(read("sims.html").includes(`sims.html?lang=${l}"`), l);
  }
});
