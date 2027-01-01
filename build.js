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
    { id: "battery", name: "Battery", needs: [] },
    { id: "fl", name: "Front left wheel", needs: ["front"], turn: "fl" },
    { id: "fr", name: "Front right wheel", needs: ["front"], turn: "fr" },
    { id: "rl", name: "Rear left wheel", needs: ["rear"], turn: "rl" },
    { id: "rr", name: "Rear right wheel", needs: ["rear"], turn: "rr" },
  ];
  PARTS.push({ id: "body", name: "Body", needs: PARTS.map((p) => p.id) });
  const PART = Object.fromEntries(PARTS.map((p) => [p.id, p]));
  const TURNS = ["rear", "front", "motor", ...WHEELS];
  const PINIONS = [16, 17, 18, 19, 20], COLORS = 6, SNUG = [55, 85], MESH = [38, 62], FEET = 132;

  const fresh = () => ({ name: "", color: 0, pinion: 18, mesh: 15, turns: {}, on: [] });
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
  // A finished build as link text: 1_NAME_color_pinion_mesh_turns. Anything out of range is refused.
  const encode = (b) => ["1", cleanName(b.name).trim().replace(/ /g, "-"), b.color, b.pinion, Math.round(b.mesh), TURNS.map((t) => Math.round(b.turns[t])).join(".")].join("_");
  function decode(s) {
    const m = /^1_([A-Z0-9-]{0,10})_(\d)_(\d\d)_(\d{1,3})_(\d{1,3}(?:\.\d{1,3}){6})$/.exec(String(s));
    if (!m) return null;
    const t = m[5].split(".").map(Number), b = { ...fresh(), name: cleanName(m[1].replace(/-/g, " ")), color: +m[2], pinion: +m[3], mesh: +m[4], turns: Object.fromEntries(TURNS.map((k, i) => [k, t[i]])), on: PARTS.map((p) => p.id) };
    return b.color < COLORS && PINIONS.includes(b.pinion) && b.mesh <= 100 && t.every((v) => v <= 120) ? b : null;
  }
  const api = { PARTS, PART, TURNS, WHEELS, PINIONS, COLORS, SNUG, MESH, FEET, fresh, missing, grip, fit, race, ahead, cleanName, encode, decode };
  if (typeof module !== "undefined") module.exports = api; else root.Build = api;
})(this);
