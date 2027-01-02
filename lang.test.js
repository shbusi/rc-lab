// Every sentence on sims.html and drawing.html has to exist in every language, with the same numbers, links and tags.
const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs"), M = require("./sims.js"), B = require("./bumper.js"), { NAMES } = require("./lang.js");
const read = (f) => fs.readFileSync(`${__dirname}/${f}`, "utf8"), all = (s, re) => [...s.matchAll(re)].map((m) => m[1]);
const PAGES = { sims: ["sims.html", "sims-page.js", /^(That version was|Sizes A, B|The confirmed sizes)/], drawing: ["drawing.html", "drawing-page.js", /^That's too far from/] }; // the last one: what only the other page says
function keys(page = "sims") {
  const [html, script, not] = PAGES[page], h = read(html), sh = read("share.js"), T = (s) => all(s, /\bT\("((?:[^"\\]|\\.)*)"/g), out = [h.match(/<title>(.*?)</)[1], h.match(/name="description" content="([^"]*)"/)[1]];
  for (const m of h.matchAll(/<(\w+)[^>]*\sdata-t(?=[\s>])[^>]*>([\s\S]*?)<\/\1>/g)) out.push(m[2]); out.push(...all(h, /aria-label="([^"]*)" data-l/g));
  if (page === "sims") {
    for (const s of M.SIMS) { out.push(s.field, s.name, s.ask, s.got, s.way, s.rule, s.leaves, ...s.run(M.start(s)).axes); for (const i of s.inputs) out.push(i.name, ...(i.of || [])); }
    out.push(...all(read("sims.js"), /notes\.push\(\["([^"]*)"/g), "{0}% more than predicted", "{0}% less than predicted", "the same as predicted");
  } else { for (const s of B.SIZES) out.push(s.name, s.how); for (const c of B.CHOICES) out.push(c.name, ...(c.of || [])); out.push(...B.WHY, ...B.PLASTICS, ...B.DRIVEN, ...all(read("bumper.js"), /(?:stop|warn)\.push\(\["([^"]*)"/g)); }
  out.push(...T(read(script)), ...T(sh), ...all(sh.match(/const SAID = \{.*\}/)[0], /: "([^"]*)"/g));
  return [...new Set(out)].filter((k) => !not.test(k));
}
module.exports = keys;
const shape = (s) => [...s.matchAll(/\{\d\}|<[^>]+>/g)].map((m) => m[0]).sort().join("|");
for (const page of Object.keys(PAGES)) test(`every language has every sentence of ${page}.html`, () => {
  const want = keys(page); assert.ok(want.length > 120);
  for (const l of Object.keys(NAMES).filter((l) => l !== "en")) {
    const w = require(`./lang/${page}-${l}.js`); assert.deepEqual(want.filter((k) => !w[k]), [], l); assert.deepEqual(Object.keys(w).filter((k) => !want.includes(k)), [], `${l}: no longer used`);
    for (const k of want) assert.equal(shape(w[k]), shape(k), `${l}: ${k}`); assert.ok(read(`${page}.html`).includes(`${page}.html?lang=${l}"`), l);
  }
});
