// Rules for the build bench: what fits when, how each job turned out, and what happens on the strip. Used by build.html and build.test.js.
// The times are game values, tuned to be fun. They are not a prediction for a real truck.
(function (root) {
  const WHEELS = ["fl", "fr", "rl", "rr"];
  const PARTS = [
    { id: "rear", name: "Rear arms", needs: [], turn: "rear" },
    { id: "front", name: "Front arms", needs: [], turn: "front" },
    { id: "motor", name: "Motor", needs: [] },
    { id: "pinion", name: "Pinion", needs: ["motor"], turn: "motor" },
    { id: "rshock", name: "Rear shocks", needs: ["rear"] },
    { id: "fshock", name: "Front shocks", needs: ["front"] },
    { id: "battery", name: "Power pack", needs: [] },
    { id: "fl", name: "Front left wheel", needs: ["front"], turn: "fl" },
    { id: "fr", name: "Front right wheel", needs: ["front"], turn: "fr" },
    { id: "rl", name: "Rear left wheel", needs: ["rear"], turn: "rl" },
    { id: "rr", name: "Rear right wheel", needs: ["rear"], turn: "rr" },
  ];
  PARTS.push({ id: "body", name: "Body", needs: PARTS.map((p) => p.id) });
  const PART = Object.fromEntries(PARTS.map((p) => [p.id, p]));
  const TURNS = ["rear", "front", "motor", ...WHEELS];
  const PINIONS = [16, 17, 18, 19, 20], COLORS = 6, SNUG = [55, 85], MESH = [38, 62], FEET = 132;

  const fresh = () => ({ name: "", color: 0, pinion: 18, mesh: 15, turns: {}, on: [], extras: 0, up: [0, 0, 0, 0, 0, 0], topper: 0, rank: 0, cell: 0 });
  const KINDS = ["bolt", "spring", "gear"], DRIVE = { seconds: 30, speed: 165, half: 40 };
  // Things to make from what you collect. They change how the truck looks, never how fast it is, so races stay fair.
  const EXTRAS = [
    { bit: 1, name: "Flag", cost: { bolt: 25 } },
    { bit: 2, name: "Light bar", cost: { bolt: 40, spring: 6 } },
    { bit: 4, name: "Rear wing", cost: { bolt: 50, gear: 4 } },
    { bit: 8, name: "Gold wheels", cost: { bolt: 70, spring: 10, gear: 6 } },
  ];
  // Material grades. Each costs its own piece: bolts are steel, springs aluminum, gears titanium.
  // Better material helps on the trail only. Races stay a test of how well you built the truck.
  const GRADES = [{ name: "Plastic" }, { name: "Steel", cost: { bolt: 15 } }, { name: "Aluminum", cost: { spring: 8 } }, { name: "Titanium", cost: { gear: 5 } }];
  const UPS = [
    { name: "Arms", shot: "front", does: "Picks up pieces from further away" },
    { name: "Shocks", shot: "front", does: "Rocks slow you down less" },
    { name: "Motor", shot: "cans", does: "Drives faster" },
    { name: "Wheels", shot: "tyres", does: "Turns quicker" },
    { name: "Body panels", shot: "shell", does: "Lighter, so each drive lasts longer" },
    { name: "Bumpers", shot: "ends", does: "Knocks rocks out of the way" },
  ];
  // What drives the motor, free to swap. Hydrogen drives longer, so it brings back more. Battery is faster, turns quicker and shakes off a rock sooner, which pays on the extra stretches. Like the grades, it counts on the trail only, never in a race.
  const CELLS = [{ name: "Battery", speed: 1, time: 1, slow: 1, turn: 1 }, { name: "Hydrogen", speed: 0.9, time: 1.2, slow: 1.8, turn: 0.9 }];
  // rush: the speed on the extra stretches, the same for both, because their pieces are the same for everyone
  // guard: rocks the bumpers take on the extra stretches, for all of them together
  const perks = ([arms, shocks, motor, wheels, body = 0, bumpers = 0], cell = 0) => ({ seconds: Math.round((DRIVE.seconds + body * 2) * CELLS[cell].time), smash: [0, 2, 4, 7][bumpers], guard: bumpers, reach: 15 + arms * 3, slow: [0.9, 0.65, 0.42, 0.2][shocks] * CELLS[cell].slow, lose: [2, 2, 1, 0][shocks], speed: DRIVE.speed * (1 + motor * 0.07) * CELLS[cell].speed, rush: DRIVE.speed * (1 + motor * 0.07), turn: (150 + wheels * 22) * CELLS[cell].turn });
  // Sideways movement on the trail: a spring with no overshoot, worked out exactly so it feels the same at any frame rate. turn is the top sideways speed.
  const swerve = (z, vz, want, turn, dt) => { const w = turn / 14, far = (turn * Math.E) / w, gap = Math.max(-far, Math.min(far, z - want)), goal = z - gap, c = (vz + w * gap) * dt, fade = Math.exp(-w * dt); return [goal + (gap + c) * fade, (vz - w * c) * fade]; };
  // Roof toppers. Every drive has one crate, and a crate never holds one you already have. Looks only, like the extras.
  const TOPPERS = ["Traffic cone", "Rubber duck", "Burger", "Donut", "Cactus", "Wrench", "Shark fin", "Rocket", "Robot", "Dinosaur", "Trophy", "Crown"].map((name, i) => ({ id: i + 1, name, rare: i < 6 ? "Common" : i < 10 ? "Rare" : "Legendary" }));
  // For owners whose battery answers were confirmed (battery-finder.html). `need` is how many, as in batteries.js. No crate holds these.
  const GIFTS = [["Battery Buddy", 1], ["Bright Idea", 3], ["Wise Owl", 6]].map(([name, need], i) => ({ id: 13 + i, name, need })), hat = (id) => TOPPERS[id - 1] || GIFTS.find((g) => g.id === id);
  const CHANCE = { Common: 6, Rare: 3, Legendary: 1 }, ALL = (1 << TOPPERS.length) - 1, has = (found, id) => !!(found & (1 << (id - 1)));
  const open = (found, luck) => { const left = TOPPERS.filter((t) => !has(found, t.id)); let n = luck * left.reduce((s, t) => s + CHANCE[t.rare], 0); return left.find((t) => (n -= CHANCE[t.rare]) < 0) || left.at(-1) || null; };
  // Rank: a point for every grade, topper and extra, and two for a race with nothing broken. It only ever goes up.
  const RANKS = [["Rookie", 0], ["Mechanic", 3], ["Trail Driver", 8], ["Pro", 15], ["Champion", 24], ["Legend", 36]].map(([name, at]) => ({ name, at }));
  const bits = (n) => n.toString(2).replace(/0/g, "").length;
  const points = (up, found, owned, clean) => up.reduce((s, g) => s + g, 0) + bits(found & ALL) + bits(owned & 15) + (clean ? 2 : 0);
  const rank = (p) => RANKS.findLastIndex((r) => p >= r.at);
  const TRADES = [{ from: "bolt", to: "spring", take: 5 }, { from: "spring", to: "gear", take: 4 }];
  const canMake = (stash, e) => KINDS.every((k) => (stash[k] || 0) >= (e.cost[k] || 0));
  const pay = (stash, e) => Object.fromEntries(KINDS.map((k) => [k, (stash[k] || 0) - (e.cost[k] || 0)]));
  // What lies on the trail: a winding line of pieces, with rocks beside it, never on it. The same seed gives the same trail.
  const TRAIL = (DRIVE.seconds + 6) * DRIVE.speed * 1.32; // long enough for the fastest truck on the longest drive
  const dice = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  function course(seed) {
    const rnd = dice(seed), out = [], end = TRAIL, reach = DRIVE.half - 8; let z = 0, goal = 0;
    for (let i = 0, x = 260; x < end; i++, x += 52) {
      if (i % 5 === 0) goal = (rnd() * 2 - 1) * reach;
      z += Math.max(-17, Math.min(17, goal - z));
      out.push({ x, z, kind: i % 11 === 10 ? "gear" : i % 5 === 4 ? "spring" : "bolt" });
      if (i > 3 && i % 3 === 0) { const side = z > 0 ? -1 : 1, far = z + side * (30 + rnd() * 20); out.push({ x, z: Math.max(-reach, Math.min(reach, far)), kind: "rock" }); }
    }
    Object.assign(out.filter((i) => i.kind !== "rock")[25], { kind: "crate" }); // early enough to reach even when the truck breaks down
    return out;
  }
  // After the drive come extra stretches, as many as the player dares: rows of rocks with a way through, faster and tighter each time.
  // Every stretch n has the same pieces for every truck, and its points count n + 1 times. One rock the bumpers can't take ends it.
  const MOST = 9, ROWS = 14, LANE = 27, pace = (n) => 1 + 0.12 * n;
  function stretch(seed, n) {
    const rnd = dice(seed + n * 7919), out = [], gap = 212 - 6 * n; let lane = 0;
    for (let i = 0, x = 430; i < ROWS; i++, x += gap) {
      const was = lane, two = n > 2 || (n === 2 && i % 2 === 1); do lane = Math.floor(rnd() * 3) - 1; while (lane === was);
      const shut = [-1, 0, 1].filter((l) => l !== lane); if (!two) shut.splice(rnd() < 0.5 ? 0 : 1, 1);
      for (const l of shut) out.push({ x, z: l * LANE, kind: "rock" });
      out.push({ x, z: lane * LANE, kind: i % 7 === 6 ? "gear" : i % 3 === 2 ? "spring" : "bolt" }, { x: x + gap * 0.45, z: lane * LANE, kind: "bolt" });
    }
    return out;
  }
  // Points for a drive on the weekly board, and the most a truck could pick up: every trail has the same pieces at the same distances.
  const POINTS = [1, 2, 5], worth = (got) => got.reduce((s, v, i) => s + v * POINTS[i], 0);
  const total = (run) => run.reduce((s, got, n) => s + worth(got) * (n ? n + 1 : 1), 0); // run: pieces from the drive, then from each stretch that was banked
  const limit = (up, n = 0, cell = 0) => { if (n) { const all = stretch(1, n); return KINDS.map((k) => all.filter((i) => i.kind === k).length); } const p = perks(up, cell), near = course(1).filter((i) => i.x <= p.speed * p.seconds + 22); return KINDS.map((k) => near.filter((i) => i.kind === k).length); };
  // Parts still missing before this one can go on.
  const missing = (b, id) => PART[id].needs.filter((n) => !b.on.includes(n));
  const grip = (v) => (!(v >= SNUG[0]) ? "loose" : v > SNUG[1] ? "tight" : "snug");
  const fit = (v) => (v < MESH[0] ? "tight" : v > MESH[1] ? "loose" : "right");

  // What happens over 132 ft. Each fault names the part to fix; `stop` is how far the truck got, from 0 to 1.
  function race(b) {
    const faults = [], g = Object.fromEntries(TURNS.map((t) => [t, grip(b.turns[t])])), mesh = fit(b.mesh);
    const add = (part, text, slow, stop) => faults.push({ part, text, slow: slow || 0, ...(stop && { stop }) });
    let time = 3.5;
    const wheel = WHEELS.filter((w) => g[w] === "loose");
    wheel.forEach((w, i) => add(w, `The ${PART[w].name.toLowerCase()} came off. Its nut was loose.`, 0, 0.42 + i * 0.1));
    if (g.motor === "loose") add("pinion", "The motor slid back and the gears let go. Its screws were loose.", 0, 0.6);
    else if (mesh === "loose") add("pinion", "The gears skipped and stripped the spur. The gap was too wide.", 0, 0.7);
    if (mesh === "tight") add("pinion", "The gears were jammed together, so the motor ran hot and slow.", 0.45);
    if (g.motor === "tight") add("pinion", "A motor screw stripped, so the gears wandered.", 0.3);
    for (const a of ["front", "rear"]) {
      if (g[a] === "loose") add(a, `The ${a} arms wobbled all the way down. Their screws were loose.`, 0.6);
      if (g[a] === "tight") add(a, `The ${a} arm mount cracked on the landing. Its screws were too tight.`, 0.7);
    }
    for (const w of WHEELS) if (g[w] === "tight") add(w, `The ${PART[w].name.toLowerCase()} dragged. Its nut was too tight.`, 0.18);
    // 18 teeth is right for this strip: smaller runs out of speed, bigger is slow off the line and hot.
    const off = b.pinion - 18;
    time += off < 0 ? 0.1 * off * off : 0.14 * off * off;
    if (off === 2) add("pinion", "The motor was cooking by the end. 20 teeth is a lot for this truck.", 0);
    if (off === -2) add("pinion", "It ran out of speed halfway. 16 teeth is short for this strip.", 0);
    // Small differences between good builds, so there is always a little more to find.
    time += Math.abs(b.mesh - 50) * 0.006 + TURNS.reduce((s, t) => s + (g[t] === "snug" ? Math.abs(b.turns[t] - 70) * 0.0012 : 0), 0);
    time += faults.reduce((s, f) => s + f.slow, 0);
    const stops = faults.filter((f) => f.stop).map((f) => f.stop);
    return { time: Math.round(time * 1000) / 1000, stop: stops.length ? Math.min(...stops) : null, faults: faults.sort((x, y) => (x.stop || 2) - (y.stop || 2)) };
  }
  // Positive when a beats b. A truck that stopped loses to one that finished; if both stopped, the longer run wins.
  const ahead = (a, b) => (a.stop === null && b.stop === null ? b.time - a.time : (a.stop ?? 2) - (b.stop ?? 2));

  const cleanName = (s) => String(s).toUpperCase().replace(/[^A-Z0-9 ]/g, "").replace(/ +/g, " ").trimStart().slice(0, 10);
  // A finished build as link text: 1_NAME_color_pinion_mesh_turns, then extras and material grades if it has any, then topper and rank if it has any, then 1 for hydrogen. Anything out of range is refused.
  const encode = (b) => ["1", cleanName(b.name).trim().replace(/ /g, "-"), b.color, b.pinion, Math.round(b.mesh), TURNS.map((t) => Math.round(b.turns[t])).join("."), ...(b.extras || b.up.some(Boolean) || b.topper || b.rank || b.cell ? [b.extras, b.up.join("")] : []), ...(b.topper || b.rank || b.cell ? [b.topper, b.rank] : []), ...(b.cell ? [1] : [])].join("_");
  function decode(s) {
    const m = /^1_([A-Z0-9-]{0,10})_(\d)_(\d\d)_(\d{1,3})_(\d{1,3}(?:\.\d{1,3}){6})(?:_(\d\d?)_([0-3]{4}(?:[0-3]{2})?)(?:_(\d\d?)_([0-5])(?:_(1))?)?)?$/.exec(String(s));
    if (!m) return null;
    const t = m[5].split(".").map(Number), b = { ...fresh(), name: cleanName(m[1].replace(/-/g, " ")), color: +m[2], pinion: +m[3], mesh: +m[4], turns: Object.fromEntries(TURNS.map((k, i) => [k, t[i]])), on: PARTS.map((p) => p.id), extras: +(m[6] || 0), up: [...(m[7] || "").padEnd(6, "0")].map(Number), topper: +(m[8] || 0), rank: +(m[9] || 0), cell: +(m[10] || 0) };
    return b.extras < 16 && (!b.topper || hat(b.topper)) && b.color < COLORS && PINIONS.includes(b.pinion) && b.mesh <= 100 && t.every((v) => v <= 120) ? b : null;
  }
  const api = { CELLS, MOST, pace, stretch, total, POINTS, worth, limit, TOPPERS, GIFTS, hat, RANKS, ALL, has, open, points, rank, TRAIL, PARTS, PART, TURNS, WHEELS, PINIONS, COLORS, KINDS, DRIVE, EXTRAS, GRADES, UPS, TRADES, perks, swerve, canMake, pay, course, SNUG, MESH, FEET, fresh, missing, grip, fit, race, ahead, cleanName, encode, decode };
  if (typeof module !== "undefined") module.exports = api; else root.Build = api;
})(this);
