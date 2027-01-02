// Small engineering simulations, one or more per field, for sims.html and the Worker. Each predicts one number that people can measure at home.
// A note is a sentence with {0}, {1}… and its values, so sims-page.js can translate it. The English words here are also the keys in lang/sims-*.js.
// The Worker works out the prediction again before it files a check, so receipts hold our number and not the visitor's. Ids and the order of `of` lists never change: only add at the end.
const Sims = (() => {
  const G = 9.81, STEPS = 120, line = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  const num = (id, name, unit, min, max, step, def) => ({ id, name, unit, min, max, step, def }), pick = (id, name, list, def = 0) => ({ id, name, of: list.map((x) => x[0]), list, def });
  // Stiffness in bending (MPa) and a cautious strength (MPa). Printed plastics vary a lot between brands and settings.
  const STUFF = [["PLA, printed solid", 3000, 50], ["PETG, printed solid", 1700, 40], ["ABS, printed solid", 1900, 35], ["Pine, along the grain", 9000, 35], ["Aluminum 6061", 69000, 240], ["Steel", 200000, 250], ["Acrylic sheet", 3000, 60]];
  const HEAT = [["Aluminum", 897, 200], ["Steel", 490, 45], ["Copper or brass", 385, 110], ["Water in a can", 4186, 20], ["Solid plastic", 1400, 0.2]];
  const ROLL = [["Solid ball", 2 / 5], ["Solid cylinder, like a full can", 1 / 2], ["Hoop or tube", 1], ["Cart with light wheels", 0.03]];
  const SIMS = [
    { id: "arm", field: "Strength", name: "Bending arm", ask: "How far does an arm bend under a weight?", got: "How far the tip dropped", unit: "mm", digits: 1,
      inputs: [pick("m", "Material", STUFF, 1), num("l", "Length", "mm", 30, 400, 5, 100), num("b", "Width", "mm", 5, 60, 1, 20), num("t", "Thickness", "mm", 1, 20, 0.5, 4), num("w", "Weight at the tip", "g", 50, 5000, 50, 500)],
      way: "Clamp one end to a table. Hang the weight at the tip and read the drop against a ruler within a minute.", rule: "Drop = force × length³ ÷ (3 × stiffness × width × thickness³ ÷ 12)", leaves: "A clamp that gives, slow creep under load, hollow prints, and the weight of the arm.",
      run({ m, l, b, t, w }) {
        const [, E, S] = STUFF[m], F = (w / 1000) * G, I = (b * t ** 3) / 12, value = (F * l ** 3) / (3 * E * I), stress = (F * l * 6) / (b * t * t), notes = [];
        if (stress > S) notes.push(["It would probably break: {0} MPa at the clamp, and this material takes about {1}.", Math.round(stress), S]); else if (stress > S / 2) notes.push(["That's more than half of what this material takes. Don't leave it loaded."]);
        if (value > l / 10) notes.push(["It bends by more than a tenth of its length, so the real drop will differ."]); if (l < t * 10) notes.push(["The arm is short and thick. This formula is for slender ones."]);
        return { value, pts: line(STEPS, (k) => [k * l, (F * (k * l) ** 2 * (3 * l - k * l)) / (6 * E * I)]), axes: ["mm from the clamp", "mm of drop"], notes };
      } },
    { id: "bounce", field: "Vibration", name: "Weight on a spring", ask: "How fast does it bounce?", got: "Seconds for 10 bounces", unit: "s", digits: 2,
      inputs: [num("k", "Spring stiffness", "N/mm", 0.01, 5, 0.01, 0.05), num("w", "Weight", "g", 20, 5000, 10, 300), num("z", "Damping, as a share of critical", "%", 0, 60, 1, 4)],
      way: "Hang the weight, pull it down a little and let go. Time 10 full bounces. To find the stiffness, divide the weight's pull in newtons by how many mm the spring stretches.", rule: "Bounces per second = √(stiffness ÷ mass) ÷ 2π, a little slower with damping", leaves: "The spring's own weight, and friction that changes with speed.",
      run({ k, w, z }) {
        const q = z / 100, w0 = Math.sqrt((k * 1000) / (w / 1000)), wd = w0 * Math.sqrt(1 - q * q), T = (2 * Math.PI) / wd, notes = [];
        if (q > 0.2) notes.push(["With this much damping it stops before 10 bounces. Time fewer, and scale up."]); if (((w / 1000) * G) / k > 300) notes.push(["The spring would stretch {0} mm. Use a lighter weight.", Math.round(((w / 1000) * G) / k)]);
        return { value: 10 * T, pts: line(STEPS * 3, (s) => { const t = s * 6 * T; return [t, Math.exp(-q * w0 * t) * (Math.cos(wd * t) + ((q * w0) / wd) * Math.sin(wd * t))]; }), axes: ["seconds", "height, 1 = where you let go"], notes };
      } },
    { id: "cool", field: "Heat", name: "Cooling down", ask: "How warm is it after a while?", got: "Temperature at that time", unit: "°C", digits: 1,
      inputs: [pick("m", "Material", HEAT), num("w", "Mass", "g", 5, 2000, 5, 180), num("a", "Surface touching air", "cm²", 5, 1000, 5, 100), num("h", "Start", "°C", 30, 95, 1, 70), num("c", "Room", "°C", 0, 40, 1, 21), pick("f", "Air", [["Still room", 10], ["Small fan", 30]]), num("n", "After", "min", 1, 120, 1, 10)],
      way: "Warm the part, note its temperature, and measure again after the time you set. A motor, a can of water or a metal block all work.", rule: "The gap to room temperature shrinks by the same share every minute", leaves: "Heat lost to the table, shiny surfaces that radiate less, and drafts.",
      run({ m, w, a, h, c, f, n }) {
        const [, C, K] = HEAT[m], U = [10, 30][f], A = a / 1e4, tau = ((w / 1000) * C) / (U * A), at = (s) => c + (h - c) * Math.exp(-s / tau), notes = [], inside = w / 1000 / 2700 / A; // rough thickness: volume over surface
        if (h <= c) notes.push(["It starts no warmer than the room, so nothing cools."]); if ((U * inside) / K > 0.1) notes.push(["The inside stays warmer than the surface here. This model treats the part as one temperature."]);
        return { value: at(n * 60), pts: line(STEPS, (s) => [s * n, at(s * n * 60)]), axes: ["minutes", "°C"], notes };
      } },
    { id: "drain", field: "Flow", name: "Draining tank", ask: "How long until the water is out?", got: "Seconds until it was down to the hole", unit: "s", digits: 0,
      inputs: [num("d", "Tank width, inside", "mm", 30, 400, 5, 90), num("h", "Water above the hole", "mm", 20, 500, 5, 150), num("o", "Hole", "mm", 2, 30, 0.5, 5)],
      way: "Drill a hole near the bottom of a straight-sided bottle. Fill it to your mark, open the hole, and time it over a sink.", rule: "Speed at the hole = √(2 × gravity × height), and the jet has 62% of the hole's area", leaves: "Hole shape, which can change the time by a third, and surface tension in the last few mm.",
      run({ d, h, o }) {
        const r = (0.62 * o * o) / (d * d), H = h / 1000, notes = []; const T = Math.sqrt(H) / (r * Math.sqrt(G / 2)); // from dh/dt = -r √(2 g h)
        if (o < 4) notes.push(["Small holes drain slower than this says, because water sticks to their edges."]); if (o > d / 4) notes.push(["The hole is large for this tank, so the water never settles into a steady flow."]);
        return { value: T, pts: line(STEPS, (s) => [s * T, h * (1 - s) ** 2]), axes: ["seconds", "mm of water"], notes };
      } },
    { id: "wire", field: "Electricity", name: "Voltage lost in a wire", ask: "How much voltage never reaches the motor?", got: "Voltage lost", unit: "V", digits: 3,
      inputs: [num("g", "Wire size", "AWG", 8, 28, 2, 16), num("l", "Length, one way", "mm", 50, 5000, 50, 300), num("i", "Current", "A", 0.5, 120, 0.5, 20), num("v", "Battery", "V", 3, 26, 0.1, 7.4)],
      way: "With a known load running, measure the voltage at the battery and again at the load. The difference is what was lost.", rule: "Loss = current × resistance, and resistance = 0.0172 × total length ÷ copper area", leaves: "Plugs and solder joints, which can lose more than the wire, and wire that heats up.",
      run({ g, l, i, v }) {
        const mm = 0.127 * 92 ** ((36 - g) / 39), R = (0.0172 * 2 * (l / 1000)) / ((Math.PI * mm * mm) / 4), value = i * R, heat = (i * i * R) / ((2 * l) / 1000), notes = [];
        if (value >= v) notes.push(["This wire can't carry that current from this battery at all."]); else if (value > v * 0.05) notes.push(["That's {0}% of the battery. Use a thicker or shorter wire.", Math.round((value / v) * 100)]); if (heat > 10) notes.push(["The wire makes {0} W of heat per meter and will get hot. Don't try this one.", Math.round(heat)]);
        return { value, pts: line(STEPS, (s) => [s * 2 * l, v - value * s]), axes: ["mm along the wire, there and back", "volts"], notes };
      } },
    { id: "ramp", field: "Motion", name: "Rolling down a ramp", ask: "How long does it take to roll down?", got: "Seconds from top to bottom", unit: "s", digits: 2,
      inputs: [pick("s", "What rolls", ROLL), num("l", "Ramp length", "mm", 200, 5000, 50, 1200), num("h", "Height of the top end", "mm", 10, 1500, 10, 120), num("c", "Rolling drag, as a share of the weight", "%", 0, 10, 0.5, 1)],
      way: "Let go without a push. Film it with a ruler in view and count the frames, because a stopwatch is too slow for short ramps.", rule: "Acceleration = (gravity × slope − drag) ÷ (1 + the share that goes into spinning)", leaves: "Slipping on steep ramps, air drag, and wobble.",
      run({ s, l, h, c }) {
        const L = l / 1000, H = Math.min(h / 1000, L * 0.95), up = H / L, co = Math.sqrt(1 - up * up), a = (G * (up - (c / 100) * co)) / (1 + ROLL[s][1]), notes = [];
        if (h > l * 0.95) notes.push(["The top can't be that high on this ramp. We used the steepest it can be."]); if (a <= 0) { notes.push(["It won't start rolling. Raise the ramp."]); return { value: null, pts: [[0, 0], [1, 0]], axes: ["seconds", "mm rolled"], notes }; }
        if (up > 0.5) notes.push(["On a ramp this steep it may slide instead of roll."]); const T = Math.sqrt((2 * L) / a); return { value: T, pts: line(STEPS, (k) => [k * T, l * k * k]), axes: ["seconds", "mm rolled"], notes };
      } },
  ];
  const find = (id) => SIMS.find((s) => s.id === id), start = (s) => Object.fromEntries(s.inputs.map((i) => [i.id, i.def]));
  // Inputs as the Worker accepts them: every one present, in range and on its step. Anything else is null.
  function read(s, x) {
    const out = {}; if (!s || !x || typeof x !== "object") return null;
    for (const i of s.inputs) { const v = x[i.id]; if (typeof v !== "number" || !Number.isFinite(v)) return null; if (i.of) { if (!Number.isInteger(v) || v < 0 || v >= i.of.length) return null; out[i.id] = v; continue; } const r = +(Math.round(v / i.step) * i.step).toFixed(4); if (r < i.min || r > i.max || Math.abs(r - v) > 1e-6) return null; out[i.id] = r; }
    return out;
  }
  const say = (s, x) => s.inputs.map((i) => `${i.name} ${i.of ? i.of[x[i.id]] : `${x[i.id]} ${i.unit}`}`).join("; "), show = (s, v) => `${v.toFixed(s.digits)} ${s.unit}`;
  // How far off a prediction was, in percent of what was measured against it. Temperatures count from the room, or a cold day would flatter them.
  const off = (s, x, said, got) => { const z = s.id === "cool" ? x.c : 0; return Math.round(((got - said) / (said - z)) * 100); };
  const api = { SIMS, find, start, read, say, show, off, NEAR: 15 };
  if (typeof module !== "undefined") module.exports = api; return api;
})();
