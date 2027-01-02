// The first shared drawing: a front bumper for the Axial SCX24 Jeep Gladiator. What owners measure, when a size is confirmed, and what a drawing may be.
// Used by drawing.html, by the Worker (deploy/work.js) and by tools/bumper.py. Receipts hold codes and size letters, so their meaning never changes: only add at the end.
const Bumper = (() => {
  const NAME = "SCX24 Gladiator front bumper";
  // tol: two owners agree when their numbers are this close, in mm, either way from the middle
  const SIZES = [
    { id: "A", name: "Post spacing", how: "Left edge of one post to the left edge of the other. That equals the distance between their centers.", min: 10, max: 60, tol: 0.2, must: true },
    { id: "B", name: "Post thickness", how: "Across one round post on the back of the bumper.", min: 2, max: 10, tol: 0.1, must: true },
    { id: "C", name: "Post length", how: "From the back of the bumper to the end of a post.", min: 2, max: 25, tol: 0.3, must: true },
    { id: "D", name: "Lock screw position", how: "From the back of the bumper to the middle of the small hole on top of the crossbar ring, with the bumper pushed in.", min: 0.5, max: 20, tol: 0.3 },
    { id: "E", name: "Stock bumper width", how: "Left end to right end.", min: 30, max: 110, tol: 0.5 },
    { id: "F", name: "Gap to the grille", how: "Body on. From the back of the bumper to the grille.", min: 0, max: 40, tol: 1 },
    { id: "G", name: "Gap to the tire", how: "Steering turned all the way. The closest the tire gets to the bumper, on the tighter side.", min: 0, max: 50, tol: 1 },
    { id: "H", name: "Height off the ground", how: "From the table to the lowest point of the bumper.", min: 5, max: 70, tol: 1.5 },
  ];
  const AGREE = 3, size = (id) => SIZES.find((s) => s.id === id), one = (v) => Math.round(v * 10) / 10;
  // A size is confirmed once 3 owners agree and they are two out of three of everyone who measured it. Its value is the middle one of theirs.
  function settle(id, values) {
    const v = [...values].sort((a, b) => a - b), w = size(id).tol * 2 + 1e-9; let best = [];
    for (let i = 0; i < v.length; i++) { const g = v.filter((x) => x >= v[i] && x - v[i] <= w); if (g.length > best.length || (g.length === best.length && g.at(-1) - g[0] < best.at(-1) - best[0])) best = g; }
    const k = best.length, mid = k ? (best[Math.floor((k - 1) / 2)] + best[Math.ceil((k - 1) / 2)]) / 2 : null;
    return { n: v.length, agree: k, ok: k >= AGREE && k * 3 >= v.length * 2, value: k ? one(mid) : null };
  }
  // Real sizes come from owners. These only let people try the drawing before then: guessed from the proportions of the exploded view in Axial's manual.
  const PRACTICE = { A: 30, B: 5, C: 8, D: 4 };
  const CHOICES = [
    { id: "w", name: "Width", min: 40, max: 110, step: 1, unit: "mm", def: 74 }, { id: "h", name: "Height", min: 7, max: 25, step: 1, unit: "mm", def: 13 }, { id: "t", name: "Thickness", min: 2, max: 10, step: 0.5, unit: "mm", def: 5 },
    { id: "e", name: "Ends swept back", min: 0, max: 15, step: 1, unit: "mm", def: 6 }, { id: "u", name: "Ends raised", min: 0, max: 10, step: 1, unit: "mm", def: 4 }, { id: "p", name: "Post made thinner by", min: 0, max: 0.5, step: 0.1, unit: "mm", def: 0.2 },
    { id: "k", name: "Openings", of: ["None", "Tow hook holes", "Winch slot", "Both"], def: 1 },
  ];
  const WHY = ["First drawing", "Fits better", "Stronger", "Lighter", "Clears the tires", "Easier to print", "Looks"];
  const PLASTICS = ["PLA", "PETG", "ABS or ASA", "Nylon", "TPU", "Resin", "Other"], DRIVEN = ["Not driven yet", "Driven, still fine", "Cracked or bent"];
  const start = (s) => ({ A: s.A, B: s.B, C: s.C, D: s.D || 0, ...Object.fromEntries(CHOICES.map((c) => [c.id, c.def])) });
  const encode = (d) => `F1-${["A", "B", "C", "D"].map((k) => Math.round(d[k] * 10)).join(".")}-${CHOICES.map((c) => (c.of ? d[c.id] : Math.round(d[c.id] * 10))).join(".")}`;
  function decode(code) {
    const m = /^F1-(\d{1,4}(?:\.\d{1,4}){3})-(\d{1,4}(?:\.\d{1,4}){6})$/.exec(typeof code === "string" ? code : ""); if (!m) return null;
    const [a, b] = [m[1], m[2]].map((s) => s.split(".").map(Number)), d = {}; ["A", "B", "C", "D"].forEach((k, i) => (d[k] = a[i] / 10)); CHOICES.forEach((c, i) => (d[c.id] = c.of ? b[i] : b[i] / 10));
    for (const k of ["A", "B", "C"]) if (d[k] < size(k).min || d[k] > size(k).max) return null; if (d.D && (d.D < size("D").min || d.D > size("D").max)) return null;
    for (const c of CHOICES) if (c.of ? d[c.id] >= c.of.length : d[c.id] < c.min || d[c.id] > c.max || Math.abs(d[c.id] / c.step - Math.round(d[c.id] / c.step)) > 1e-6) return null;
    return encode(d) === code ? d : null;
  }
  // The whole part as plain numbers, in mm. x runs across the truck, y from the front face (0) back toward the truck (minus), z up from the bottom edge.
  function solid(d) {
    const x = d.A / 2 + d.B / 2 + 3, r = d.w / 2, post = d.B - d.p, slot = Math.min(18, d.A - d.B - 6);
    return { flat: x, top: [[-r, -d.e - d.t], [-x, -d.t], [x, -d.t], [r, -d.e - d.t], [r, -d.e], [x, 0], [-x, 0], [-r, -d.e]], front: [[-r, d.u], [-x, 0], [x, 0], [r, d.u], [r, d.h], [-r, d.h]],
      posts: [-d.A / 2, d.A / 2].map((cx) => ({ x: cx, z: d.h / 2, d: post, from: -d.t, to: -d.t - d.C })), dimple: d.D ? { y: -d.t - d.D, d: 1.2, deep: 0.8 } : null,
      holes: d.k & 1 ? [-1, 1].map((s) => ({ x: (s * (x + r)) / 2, z: (d.u / 2 + d.h) / 2, d: 3 })) : [], slot: d.k & 2 ? { w: slot, h: 3, z: d.h / 2 } : null };
  }
  // Each message is a sentence with {0} and its value, so the page can translate it. stop: can't be made. warn: worth a look. `know` holds the confirmed sizes E, F and G, if there are any.
  function check(d, know = {}) {
    const s = solid(d), stop = [], warn = [], end = d.w / 2 - s.flat;
    if (end < 4) stop.push(["Make it at least {0} mm wide, so there is material outside the posts.", Math.ceil(2 * s.flat + 8)]);
    if (d.B - d.p > d.h - 2) stop.push(["The posts are thicker than the bumper is high. Make it higher."]);
    if (d.h - d.u < 5) stop.push(["The ends are less than 5 mm high. Raise them less, or make the bumper higher."]);
    if (d.D && d.D >= d.C) stop.push(["The lock screw would miss the post. Check sizes C and D."]);
    if (d.k & 1 && (end < 8 || d.h - d.u / 2 < 7)) stop.push(["There is no room for tow hook holes. Make the ends longer or higher."]);
    if (d.k & 2 && s.slot.w < 6) stop.push(["There is no room for a winch slot between the posts."]);
    if (d.t < 3) warn.push(["Under 3 mm thick, a bumper this size snaps easily."]);
    if (d.B - d.p < 3) warn.push(["Posts under 3 mm often snap at the root."]);
    if (know.F != null && d.e > know.F) warn.push(["The ends reach {0} mm past the grille line. Check the body clears.", one(d.e - know.F)]);
    if (know.E != null && know.G != null && (d.w - know.E) / 2 > know.G) warn.push(["The ends may touch the tires at full steering."]);
    return { stop, warn };
  }
  // A version is checked once 3 people other than its designer say it fits, and they are three out of four. "Fits" means the posts went in, the tires clear, and it hasn't cracked.
  const good = (t) => !!t.fit && !!t.clear && t.drive !== 2;
  function verdict(tests) { const yes = tests.filter(good).length, no = tests.length - yes, n = tests.length; return { pass: yes, miss: no, state: yes >= AGREE && yes >= n * 0.75 ? "works" : no >= AGREE && no >= n * 0.75 ? "fails" : "open" }; }
  const FILES = {}; // print files made with tools/bumper.py: code -> path
  const api = { NAME, SIZES, AGREE, PRACTICE, CHOICES, WHY, PLASTICS, DRIVEN, FILES, settle, start, encode, decode, solid, check, good, verdict };
  if (typeof module !== "undefined") module.exports = api; return api;
})();
