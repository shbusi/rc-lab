// Checks what every page shares: links, files, ids, picture sizes and text contrast.
const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs");
const PAGES = ["index", "battery-finder", "repair-costs", "decals", "prints", "build", "fuels"].map((p) => p + ".html");
const EXTRA = [...PAGES, "records.html", "factory.html", "bodies.html", "drawing.html", "sims.html", "swipe.html"]; // reached from the battery page and the game, not from the menu
const read = (f) => fs.readFileSync(`${__dirname}/${f}`, "utf8"), css = read("site.css");
const all = (s, re) => [...s.matchAll(re)].map((m) => m[1]);
const nav = (s) => s.match(/<nav[\s\S]*?<\/nav>/)[0];

test("the menu is the same on every page, and marks the page you are on", () => {
  const plain = (s) => nav(s).replace(' aria-current="page"', "");
  for (const p of PAGES) {
    assert.equal(plain(read(p)), plain(read(PAGES[0])), p);
    assert.deepEqual(all(nav(read(p)), /href="([^"]+)" aria-current="page"/g), [p]);
  }
});
test("pages outside the menu have the same menu", () => { for (const p of EXTRA.slice(PAGES.length)) assert.equal(nav(read(p)), nav(read("battery-finder.html")).replace(' aria-current="page"', ""), p); });
test("every local file a page uses exists", () => {
  for (const p of [...EXTRA, "site.css"]) {
    const s = read(p), refs = [...all(s, /(?:src|href)="([^"#$]+)"/g), ...all(s, /url\(([^)]+)\)/g), ...all(s, /srcset="([^"]+)"/g).flatMap((x) => x.split(",").map((y) => y.trim().split(" ")[0]))];
    for (const r of refs) if (!/^https?:/.test(r)) assert.ok(fs.existsSync(`${__dirname}/${r.split("?")[0]}`), `${p}: ${r}`);
  }
});
test("no id is used twice, and the skip link has a target", () => {
  for (const p of EXTRA) {
    const ids = all(read(p).split("<script>")[0], /\sid="([^"]+)"/g);
    assert.equal(new Set(ids).size, ids.length, p); assert.ok(ids.includes("tool"), p);
  }
});
test("pictures reserve their space and have alt text", () => {
  for (const p of EXTRA) for (const t of read(p).match(/<img[^>]*>/g)) assert.match(t, /width="\d+" height="\d+".*alt="|alt="[^"]*".*width="\d+" height="\d+"/, p + t);
});
test("colors readers depend on have enough contrast", () => {
  const v = Object.fromEntries([...css.matchAll(/--(\w+):(#\w{6})/g)].map((m) => [m[1], m[2]])); v.white = "#ffffff";
  const lum = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => { const [x, y] = [lum(v[a]), lum(v[b])].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const [a, b] of [["white", "blue"], ["white", "deep"], ["hot", "blue"], ["hot", "deep"], ["ink", "hot"], ["ink", "tint"], ["muted", "white"], ["blue", "white"], ["bad", "white"]]) assert.ok(ratio(a, b) >= 4.5, `${a} on ${b}: ${ratio(a, b).toFixed(2)}`);
  for (const [a, b] of [["field", "white"]]) assert.ok(ratio(a, b) >= 3, `${a} on ${b}`);
});
test("the game's model and part pictures exist, and both places ask for the same model version", () => {
  const glb = (p) => read(p).match(/models\/truck-parts\.glb\?v=\d+/)[0]; for (const p of ["build.html", "factory.html", "bodies.html", "swipe.html"]) assert.equal(glb(p), glb("build-scene.js"));
  for (const n of ["bolt", "spring", "gear", "crate", "champ", "power0", "power1", ...Array.from({ length: 15 }, (_, i) => `top${i + 1}`), ...["arm", "shock", "motor", "wheel", "body", "bumper"].flatMap((k) => [0, 1, 2, 3].map((g) => k + g))]) assert.ok(fs.existsSync(`${__dirname}/img/parts/${n}.webp`), n);
  for (const n of ["bolt", "spring", "gear", "upgrade", "smash", "heart"]) assert.ok(fs.existsSync(`${__dirname}/sounds/${n}.mp3`), n);
});
test("the model file holds every part the game asks for, with its numbers in place", () => {
  const f = fs.readFileSync(`${__dirname}/models/truck-parts.glb`), size = f.readUInt32LE(12), j = JSON.parse(f.subarray(20, 20 + size)), names = j.nodes.map((n) => n.name);
  assert.equal(f.readUInt32LE(8), f.length);
  for (const n of ["bolt", "spring", "gear", "crate", "champ", "power0", "power1", ...Array.from({ length: 15 }, (_, i) => `top${i + 1}`), ...["arm", "shock", "motor", "wheel", "body", "bumper"].flatMap((k) => [0, 1, 2, 3].map((g) => k + g))]) assert.ok(names.includes(n), n);
  for (const v of j.bufferViews) assert.ok(v.byteOffset % 4 === 0 && 28 + size + v.byteOffset + v.byteLength <= f.length);
  for (const m of j.meshes) for (const p of m.primitives) assert.equal("COLOR_0" in p.attributes, /^(arm|shock|motor|wheel|body|bumper)3$/.test(m.name), m.name); // only titanium is colored by heat
});
test("the fuels page has a model, a picture and a place for every part, and one cell per fuel", () => {
  const F = require("./fuels.js"), f = fs.readFileSync(`${__dirname}/models/fuel-parts.glb`), names = JSON.parse(f.subarray(20, 20 + f.readUInt32LE(12))).nodes.map((n) => n.name), scene = read("fuel-scene.js");
  for (const [id, p] of Object.entries(F.PARTS)) { assert.ok(names.includes(p.shot), p.shot); assert.ok(fs.existsSync(`${__dirname}/img/parts/${p.shot}.webp`), p.shot); assert.match(scene, new RegExp(`\\b${id}: \\[`)); assert.ok(F.FUELS.some((x) => x.parts.includes(id)), id); }
  for (const r of F.ROWS) assert.equal(r.cells.length, F.FUELS.length, r.name);
  for (const j of F.JOBS) j.by.forEach((ids, i) => ids.forEach((id) => assert.ok(F.FUELS[i].parts.includes(id), j.name + id)));
  F.FUELS.forEach((x, i) => x.parts.forEach((id) => assert.ok(F.JOBS.some((j) => j.by[i].includes(id)), `${x.id}: ${id} has no job`)));
});
test("every script a page loads can be read by a browser", () => {
  const vm = require("node:vm"), seen = new Set(EXTRA.flatMap((p) => [...read(p).matchAll(/<script(?![^>]*type="module")[^>]*src="([^":?]+\.js)/g)].map((m) => m[1]))); assert.ok(seen.size > 10);
  for (const f of [...seen, ...fs.readdirSync(`${__dirname}/lang`).map((x) => "lang/" + x)]) assert.doesNotThrow(() => new vm.Script(read(f), { filename: f }), f);
});
