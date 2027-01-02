const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs"), S = require("./swipe.js"), B = require("./build.js");
const dice = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// A player who keeps what is new, then what is rarer, and does the job when they can.
function play(rnd, each = () => {}) {
  const s = S.fresh(); let full = 0;
  while (S.found(s) < S.ITEMS.length) {
    assert.ok(s.crates < 400, "never ends"); each(s, S.open(s, rnd));
    for (let over = false; !over; ) { const d = s.deal, i = S.ITEM[d.cards[d.at]], left = d.cards.length - d.at, room = S.ROOM - d.kept.length; over = S.take(s, !s.own[i.id] || i.tier > 1 || left <= room).over; }
    s.deal = null; if (!s.job) S.newJob(s, rnd); if (!full && S.whole(s)) full = s.crates;
    for (const id of s.job) if (s.own[id]) s.fit[S.ITEM[id].slot] = id; S.deliver(s, rnd);
  }
  return { s, full };
}
test("every part has a picture, a name of its own and the same toppers as the building game", () => {
  assert.equal(S.ITEMS.length, 38); assert.equal(new Set(S.ITEMS.map((i) => i.name)).size, 38); for (const i of S.ITEMS) assert.ok(fs.existsSync(`${__dirname}/img/parts/${i.id}.webp`), i.id);
  assert.deepEqual(S.ITEMS.filter((i) => i.slot === "top").map((i) => i.name), B.TOPPERS.map((t) => t.name)); assert.equal(S.ODDS.reduce((a, b) => a + b), 100);
});
test("the whole collection can always be finished, in a sitting or two, and the truck is whole early on", () => {
  const runs = Array.from({ length: 200 }, (_, i) => play(dice(i + 1))), mid = (a) => a.sort((x, y) => x - y)[100], crates = mid(runs.map((r) => r.s.crates)), full = mid(runs.map((r) => r.full)), jobs = mid(runs.map((r) => r.s.jobs));
  console.log({ crates, longest: Math.max(...runs.map((r) => r.s.crates)), full, jobs }); assert.ok(crates > 12 && crates < 30, crates); assert.ok(full <= 5, full); assert.ok(jobs >= 5, jobs);
});
test("a crate holds only useful parts, and something better than steel", () => {
  for (let k = 1; k < 60; k++) play(dice(k), (s, d) => { assert.ok(d.cards.length && d.cards.length <= S.CARDS); for (const id of d.cards) assert.ok(S.useful(s, S.ITEM[id]), id); assert.ok(d.cards.some((id) => S.ITEM[id].tier > 1)); const one = d.cards.filter((id) => S.ITEM[id].tier > 2); assert.equal(new Set(one).size, one.length); });
});
test("the first cards follow the odds on the page", () => {
  const rnd = dice(9), n = Array(6).fill(0); let all = 0; for (let k = 0; k < 4000; k++) for (const id of S.open(S.fresh(), rnd).cards) { n[S.ITEM[id].tier]++; all++; }
  n.forEach((c, t) => assert.ok(Math.abs((c / all) * 100 - S.ODDS[t]) < 3, `${t}: ${(c / all) * 100}`));
});
test("three of the same make the next grade, and one stays", () => {
  const s = S.fresh(); assert.deepEqual([...Array(3)].flatMap(() => S.add(s, "arm0")), ["arm1"]); assert.deepEqual(s.own, { power0: 1, arm0: 1, arm1: 1 }); s.own.arm1 = 2; s.own.arm0 = 2; s.own.arm2 = 2;
  assert.deepEqual(S.add(s, "arm0"), ["arm1", "arm2", "arm3"]); assert.deepEqual(s.own, { power0: 1, arm0: 1, arm1: 1, arm2: 1, arm3: 1 }); S.add(s, "top1"); S.add(s, "top1"); assert.deepEqual(S.add(s, "top1"), []);
});
test("a better part goes on by itself, but never in place of one the job needs", () => {
  const s = S.fresh(), go = (id) => { s.deal = { cards: [id, "arm0"], at: 0, kept: [], made: [] }; return S.take(s, true).fitted; };
  assert.deepEqual(go("wheel1"), ["wheel1"]); assert.deepEqual(go("wheel0"), []); assert.deepEqual(go("wheel2"), ["wheel2"]); s.job = ["wheel2", "body0"]; assert.deepEqual(go("wheel3"), []); assert.equal(S.ready(s), false); go("body0"); assert.equal(S.ready(s), true);
  assert.ok(S.deliver(s, dice(1))); assert.equal(s.gold, true); assert.equal(s.jobs, 1); assert.ok(S.open(s, dice(2)).cards.every((id) => S.ITEM[id].tier > 1)); assert.equal(s.gold, false);
});
test("a job never asks for two parts in one place, and a skipped card is gone", () => {
  for (let k = 1; k < 40; k++) play(dice(k), (s) => { if (s.job) assert.equal(new Set(s.job.map((id) => S.ITEM[id].slot)).size, s.job.length); });
  const s = S.fresh(); S.open(s, dice(3)); S.take(s, false); assert.equal(S.found(s), 1); assert.equal(s.deal.at, 1);
});
test("a saved game comes back as it was, and a broken one can't add parts", () => {
  const { s } = play(dice(5)); S.open(s, dice(6)); const half = S.fresh(); S.open(half, dice(4)); S.take(half, true); S.newJob(half, dice(4)); assert.deepEqual(S.read(JSON.parse(JSON.stringify(half))), half);
  assert.deepEqual(S.read({ own: { arm9: 4, arm1: -1, arm0: "x" }, fit: { arm: "arm3" }, color: 99, deal: { cards: ["nope"], at: 0 } }), S.fresh()); for (const bad of [null, 5, "x", [], { deal: 3, job: 2, own: 1, fit: null }]) assert.deepEqual(S.read(bad), S.fresh());
});
