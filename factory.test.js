const test = require("node:test"), assert = require("node:assert"), F = require("./factory.js");
const even = [1, 1, 1, 1, 1], plan = { men: [1, 2, 2, 2, 1], care: [1, 1, 1, 1, 1] }, count = (p, own = {}, real = even) => F.forecast(p, own, real).mid;
test("a shift is the same for the same seed, and no truck is lost or made twice", () => {
  const a = F.play(plan, {}, even, 5), b = F.play(plan, {}, even, 5); assert.deepEqual(a.out, b.out); assert.ok(a.over);
  const all = [...a.out, ...a.at.flatMap((x) => [...x.queue, ...(x.truck ? [x.truck] : [])])].map((t) => t.id); assert.equal(new Set(all).size, all.length); assert.equal(all.length, Math.max(...all) + 1);
  for (const x of a.at) { assert.ok(x.queue.length <= 2); assert.equal(x.work + x.wait + x.stuck, F.SHIFT); }
});
test("only help at the slowest station builds more trucks", () => {
  const slow = F.slowest(plan, {}, even); assert.equal(slow, 2); const more = (i) => count({ ...plan, men: plan.men.map((m, k) => m + (k === i)) });
  assert.ok(more(2) >= count(plan) + 2); assert.ok(more(4) <= count(plan) + 1); assert.ok(F.play(plan, {}, even, 9, 2).out.length > F.play(plan, {}, even, 9).out.length);
});
test("rushing makes slips, and repairs can become the bottleneck", () => {
  const big = { crew: 7, driver: 5 }, men = [2, 3, 4, 3, 2], run = (c) => F.play({ men, care: Array(5).fill(c) }, big, even, 3);
  assert.ok(run(0).fixed > run(1).fixed && run(1).fixed > run(2).fixed); assert.equal(F.slowest({ men, care: Array(5).fill(0) }, big, even), F.TEST); assert.ok(count({ men, care: Array(5).fill(0) }, big) < count({ men, care: [0, 1, 1, 1, 0] }, big) + 1);
});
test("every purchase helps somewhere", () => {
  const men = [2, 3, 5, 3, 2], p = { men, care: [0, 0, 0, 0, 0] }, lots = { crew: 7 }; for (const u of ["driver", "gauge", "bench"]) assert.ok(count(p, { ...lots, [u]: u === "driver" ? 5 : 1 }) >= count(p, lots), u);
  assert.ok(count(p, { ...lots, driver: 5, gauge: 1, bench: 1 }) > count(p, lots) + 8); assert.ok(count(plan, { rack: 1 }) >= count(plan)); assert.equal(F.crew(lots), 15); assert.equal(new Set(F.ORDER).size, 5);
});
test("the forecast is closer once the real times are known", () => {
  let before = 0, after = 0; for (let s = 1; s <= 30; s++) { const g = F.fresh(s), real = F.play(plan, {}, g.real, s * 7).out.length; before += Math.abs(F.forecast(plan, {}, g.known).mid - real); after += Math.abs(F.forecast(plan, {}, g.real).mid - real); } assert.ok(after < before, `${after} < ${before}`);
});
// Someone who only follows the page's advice: move a worker to the slowest job, buy what helps there, repeat a day that falls short.
test("following the page's advice finishes the ten days, and ignoring it doesn't", () => {
  const go = (wise, seed) => {
    const g = F.fresh(seed); let days = 0;
    while (g.day <= F.DAYS.length && days < 50) {
      days++; const buy = (id) => { const u = F.SHOP.find((x) => x.id === id), n = g.own[id] || 0; if (n < u.most && g.money >= u.cost(n)) { g.money -= u.cost(n); g.own[id] = n + 1; if (id === "crew") g.plan.men[wise ? Math.min(4, F.slowest(g.plan, g.own, g.known)) : 0]++; return true; } return false; };
      if (wise) { for (let i = 0; i < 6; i++) if (!(F.slowest(g.plan, g.own, g.known) === F.TEST ? buy("bench") || buy("gauge") : buy("crew") || buy("driver"))) break;
        for (let i = 0; i < 8; i++) { const now = F.forecast(g.plan, g.own, g.known).mid, slow = F.slowest(g.plan, g.own, g.known); if (slow === F.TEST) break; const t = g.plan.men.map((m, k) => (m > 1 && k !== slow ? (F.minutes(g.plan, g.own, g.known, k) * m) / (m - 1) : 1e9)), k = t.indexOf(Math.min(...t)); if (t[k] > 1e8) break; const men = g.plan.men.map((m, j) => m + (j === slow) - (j === k)); if (F.forecast({ ...g.plan, men }, g.own, g.known).mid < now) break; g.plan.men = men; } } else buy("crew");
      const s = F.play(g.plan, g.own, g.real, seed * 97 + days); g.known = [...g.real]; g.money = Math.max(0, g.money + F.earned(s, g.day)); if (s.out.length >= F.target(g.day)) { g.day++; g.real = F.drift(g.real, g.day, seed).real; }
    } return days;
  };
  const wise = Array.from({ length: 12 }, (_, i) => go(true, i + 1)), not = Array.from({ length: 12 }, (_, i) => go(false, i + 1)); if (process.env.SHOW) console.log(wise.join(), "|", not.join());
  assert.ok(wise.every((d) => d >= 10 && d < 50), wise.join()); assert.ok(not.every((d) => d === 50), not.join());
});
test("plans from storage are checked", () => {
  assert.ok(F.fits(F.fresh(1).plan, {})); for (const p of [null, { men: [9, 1, 1, 1, 1], care: even }, { men: [1, 1, 1, 1], care: even }, { men: [0, 2, 2, 2, 2], care: even }, { men: [1, 1, 1, 1, 1], care: [3, 0, 0, 0, 0] }]) assert.ok(!F.fits(p, {})); assert.equal(F.target(12), F.target(10) + 2);
});
