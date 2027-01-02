// The rules of factory.html: a line of five workstations and a test bench that build RC trucks.
// Times are minutes at 1x. They are our own guesses for a game, not figures from a real factory.
(function (root) {
  const STATIONS = [
    { id: "chassis", name: "Arms", does: "Bolts the arms to the chassis", work: 24, slip: "a loose arm screw" },
    { id: "shocks", name: "Shocks", does: "Fits the shocks", work: 32, slip: "a loose shock" },
    { id: "drive", name: "Drive", does: "Fits the motor, gear and battery", work: 56, slip: "a wrong gear gap" },
    { id: "wheels", name: "Wheels", does: "Fits four wheels and their nuts", work: 32, slip: "a loose wheel nut" },
    { id: "body", name: "Body", does: "Fits the painted body", work: 16, slip: "a body off its posts" },
  ];
  const N = STATIONS.length, TEST = N, SHIFT = 480, CHECK = 11, REPAIR = 24, STEP = 0.5;
  // How carefully a station works: more time per truck, fewer slips.
  const CARE = [{ name: "Quick", time: 0.8, slip: 0.16 }, { name: "Normal", time: 1, slip: 0.06 }, { name: "Careful", time: 1.3, slip: 0.01 }];
  const PAY = 100, FIX = 30, BONUS = 400, DAYS = [14, 16, 19, 22, 25, 28, 32, 36, 40, 44];
  const target = (day) => DAYS[day - 1] ?? DAYS.at(-1) + day - DAYS.length;
  const SHOP = [
    { id: "crew", name: "One more worker", does: "Put them where the line is slowest.", cost: (n) => 1100 + n * 250, most: 7 },
    { id: "driver", name: "Power drivers", does: "The next station on the list works a quarter faster.", cost: (n) => 1200 + n * 200, most: N },
    { id: "gauge", name: "Torque gauges", does: "Half the slips, at every station.", cost: () => 1300, most: 1 },
    { id: "rack", name: "Bigger racks", does: "Room for 4 waiting trucks between stations, not 2.", cost: () => 900, most: 1 },
    { id: "bench", name: "Second test bench", does: "Testing and repairs take half the time.", cost: () => 1700, most: 1 },
  ];
  // Power drivers go to the heaviest jobs first.
  const ORDER = [2, 1, 3, 0, 4], powered = (own, i) => ORDER.indexOf(i) < (own.driver || 0), CREW = 8, crew = (own) => CREW + (own.crew || 0);
  const random = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // Minutes one truck takes at a station. `real` is how much longer the job takes than planned: 1.2 is a fifth longer.
  const minutes = (plan, own, real, i, extra = 0) => (STATIONS[i].work * CARE[plan.care[i]].time * (powered(own, i) ? 0.75 : 1) * real[i]) / (plan.men[i] + extra);
  // What a station passes on is held up by repairs at the test bench, so that counts as a job of its own.
  const slips = (plan, own) => plan.care.reduce((s, c) => s + CARE[c].slip * (own.gauge ? 0.5 : 1), 0);
  const testing = (plan, own) => (CHECK + REPAIR * slips(plan, own)) / (own.bench ? 2 : 1);
  const slowest = (plan, own, real) => { const t = [...STATIONS.map((_, i) => minutes(plan, own, real, i)), testing(plan, own)]; return t.indexOf(Math.max(...t)); };

  // One shift, a small step at a time, so the page can show it as it happens. Every rack starts with one truck from the day before.
  function line(plan, own, real, seed) {
    const r = random(seed), room = own.rack ? 4 : 2; let id = 0, t = 0;
    const at = Array.from({ length: N + 1 }, (_, i) => ({ queue: i ? [{ id: id++, bad: [] }] : [], truck: null, left: 0, full: 0, done: false, work: 0, wait: 0, stuck: 0, made: 0, spent: 0 }));
    const s = { at, out: [], fixed: 0, slips: Array(N).fill(0), help: null, get time() { return t; }, get over() { return t >= SHIFT; }, step };
    const begin = (i) => {
      const a = at[i]; if (a.truck) return; if (!i) a.truck = { id: id++, bad: [] }; else if (a.queue.length) a.truck = a.queue.shift(); else return;
      a.done = false; const wobble = 0.85 + r() * 0.3;
      a.left = a.full = i === TEST ? ((CHECK + REPAIR * a.truck.bad.length) * wobble) / (own.bench ? 2 : 1) : minutes(plan, own, real, i) * plan.men[i] * wobble; // for stations: worker-minutes
    };
    const pass = (i) => { const a = at[i]; if (!a.done) return; if (i === TEST) { s.out.push(a.truck); s.fixed += a.truck.bad.length; } else if (at[i + 1].queue.length >= room) return; else at[i + 1].queue.push(a.truck); a.truck = null; a.done = false; a.made++; };
    function step() {
      if (s.over) return; t += STEP;
      for (let i = TEST; i >= 0; i--) { pass(i); begin(i); } // from the far end, so a freed place is used at once
      for (let i = 0; i <= TEST; i++) {
        const a = at[i]; if (!a.truck) { a.wait += STEP; continue; } if (a.done) { a.stuck += STEP; continue; }
        a.work += STEP; const men = i === TEST ? (s.help === TEST ? 1.6 : 1) : plan.men[i] + (s.help === i ? 1 : 0); a.left -= STEP * men; a.spent += STEP * men;
        if (a.left <= 0) { a.done = true; if (i < TEST && r() < CARE[plan.care[i]].slip * (own.gauge ? 0.5 : 1)) { a.truck.bad.push(i); s.slips[i]++; } }
      }
    }
    return s;
  }
  const play = (plan, own, real, seed, help = null) => { const s = line(plan, own, real, seed); s.help = help; while (!s.over) s.step(); return s; };
  // The twin: plays the shift many times with the times it knows, and says what to expect.
  const forecast = (plan, own, known, runs = 24) => { const l = Array.from({ length: runs }, (_, i) => play(plan, own, known, 1000 + i * 77).out.length).sort((a, b) => a - b); return { low: l[Math.floor(runs * 0.1)], mid: l[runs >> 1], high: l[Math.ceil(runs * 0.9) - 1], slowest: slowest(plan, own, known) }; };
  const earned = (s, day) => s.out.length * PAY - s.fixed * FIX + (s.out.length >= target(day) ? BONUS : 0);
  // How the real line differs from the plan. It is never told, only measured. Every third day one job changes.
  const start = (seed) => { const r = random(seed); return STATIONS.map(() => +(0.88 + r() * 0.34).toFixed(2)); };
  const drift = (real, day, seed) => { if (day % 3) return { real, changed: null }; const r = random(seed + day * 991), i = Math.floor(r() * N), v = +(0.88 + r() * 0.34).toFixed(2); return Math.abs(v - real[i]) < 0.06 ? { real, changed: null } : { real: real.map((x, k) => (k === i ? v : x)), changed: i }; };
  const fresh = (seed) => ({ day: 1, money: 0, own: {}, plan: { men: [2, 2, 2, 1, 1], care: [1, 1, 1, 1, 1] }, real: start(seed), known: Array(N).fill(1), seed, best: 0, won: false });
  const fits = (plan, own) => Array.isArray(plan?.men) && plan.men.length === N && plan.men.every((m) => Number.isInteger(m) && m >= 1) && plan.men.reduce((a, b) => a + b, 0) <= crew(own) && Array.isArray(plan.care) && plan.care.length === N && plan.care.every((c) => CARE[c]);
  const api = { STATIONS, N, TEST, SHIFT, STEP, CARE, SHOP, DAYS, PAY, FIX, BONUS, target, powered, ORDER, crew, minutes, testing, slowest, line, play, forecast, earned, drift, fresh, fits };
  if (typeof module !== "undefined") module.exports = api; else root.Factory = api;
})(this);
