// Gearing maths and truck presets. Used by index.html and gear.test.js.
(function (root) {
  const TRUCKS = {
    granite: { name: "Arrma Granite 4x4 3S BLX", pinion: 15, spur: 57, internal: 2.85, kv: 3200, tire: 130, cells: 3 },
    // Tire diameter is NOT from a Traxxas source: a starting guess to be measured by the user.
    slash: { name: "Traxxas Slash 4x4 VXL", pinion: 13, spur: 54, internal: 2.85, kv: 3500, tire: 109, cells: 3 },
  };
  const LIMITS = { pinion: [5, 50], spur: [20, 120], internal: [1, 10], kv: [500, 10000], tire: [40, 250], cells: [1, 8] };
  const CELL_VOLTS = 3.7;
  const MM_PER_MILE = 1609344;

  const fdr = (t) => (t.spur / t.pinion) * t.internal;
  const rollout = (t) => (Math.PI * t.tire) / fdr(t); // mm per motor turn
  const mph = (t) => (t.kv * t.cells * CELL_VOLTS * rollout(t) * 60) / MM_PER_MILE;
  // Motor torque for the same push at the wheels scales with 1/FDR.
  const loadChange = (t, stock) => fdr(stock) / fdr(t) - 1;
  // Smallest pinion whose no-load speed reaches the target, or null.
  const pinionFor = (t, target) => {
    const p = Math.max(LIMITS.pinion[0], Math.ceil((target / mph({ ...t, pinion: 1 })) - 1e-9));
    return p <= LIMITS.pinion[1] ? p : null;
  };
  const valid = (k, v) => Number.isFinite(v) && v >= LIMITS[k][0] && v <= LIMITS[k][1] &&
    (k === "internal" || k === "tire" || Number.isInteger(v));

  const api = { TRUCKS, LIMITS, fdr, rollout, mph, loadChange, pinionFor, valid };
  if (typeof module !== "undefined") module.exports = api; else root.Gear = api;
})(this);
