// The rules of a body design: what can be chosen, and the short code that holds every choice. Used by bodies.html, the game, the Worker and bodies.test.js.
// A code never changes its meaning, because codes are in receipts people keep: only add choices at the end of a list, never move or remove one.
(function (root) {
  const COLORS = [["Yellow", "#ffd400"], ["Red", "#e0182d"], ["Orange", "#ff6a13"], ["Teal", "#00a3b0"], ["White", "#f4f6fc"], ["Purple", "#6b3fd4"], ["Black", "#1a1f33"], ["Blue", "#0b3bd9"], ["Green", "#1f8a4c"], ["Sand", "#d9b88a"], ["Pink", "#ff6fae"], ["Gray", "#8b93a8"]];
  const color = (id, name) => ({ id, name, colors: true, of: COLORS.map((c) => c[0]) });
  const GROUPS = [
    { name: "Shape", fields: [
      { id: "type", name: "Body", of: ["Pickup", "Wagon", "Fastback", "Open top"] },
      { id: "nose", name: "Nose", of: ["Blunt", "Sloped", "Wedge"] },
      { id: "hood", name: "Hood", of: ["Low", "Medium", "High"] },
      { id: "roof", name: "Roof", of: ["Chopped", "Medium", "Tall"] },
      { id: "rake", name: "Windshield", of: ["Upright", "Leaning", "Laid back"] },
      { id: "flare", name: "Fenders", of: ["None", "Slim", "Boxy", "Wide"] },
      { id: "tail", name: "Tail", of: ["Plain", "Lip", "Fins"] }] },
    { name: "Details", fields: [
      { id: "face", name: "Front", of: ["Classic", "Round lights", "Light bar", "Four lights"] },
      { id: "top", name: "On the hood", of: ["Nothing", "Scoop", "Vents", "Supercharger"] },
      { id: "rack", name: "On the roof", of: ["Nothing", "Rack", "Snorkel", "Air scoop"] }] },
    { name: "Paint", fields: [
      color("c1", "Main color"), color("c2", "Second color"), color("c3", "Trim color"),
      { id: "pattern", name: "Pattern", of: ["Solid", "Stripe", "Twin stripes", "Two-tone", "Slash", "Chevrons", "Checkers", "Shards", "Split"] },
      { id: "size", name: "Pattern size", of: ["Small", "Medium", "Large"] },
      { id: "finish", name: "Finish", of: ["Gloss", "Matte", "Metallic", "Pearl"] },
      { id: "glass", name: "Windows", of: ["Dark", "Blue", "Amber", "Mirror"] }] },
  ];
  const FIELDS = GROUPS.flatMap((g) => g.fields), SAME = 3, MOST = 30, VOTES = 3, WIN = 3; // choices a design must differ by from other people's, designs a person can publish, votes a person has each week, and votes a winner needs
  const tidy = (d) => (d.pattern ? d : { ...d, c2: d.c1, size: 0 }); // a solid color has no second color and no size
  const encode = (d) => { d = tidy(d); return ["B1", ...GROUPS.map((g) => g.fields.map((f) => d[f.id].toString(36)).join("")), String(d.number).padStart(2, "0")].join("-"); };
  // Gives the design, or null when any part of the code is out of range or not written the one right way.
  function decode(code) {
    const m = typeof code === "string" && code.match(/^B1-([0-9a-z]{7})-([0-9a-z]{3})-([0-9a-z]{7})-(\d\d)$/); if (!m) return null;
    const v = [...(m[1] + m[2] + m[3])].map((x) => parseInt(x, 36)); if (v.some((x, i) => x >= FIELDS[i].of.length)) return null;
    const d = { ...Object.fromEntries(FIELDS.map((f, i) => [f.id, v[i]])), number: +m[4] }; return encode(d) === code ? d : null;
  }
  const look = (code) => code.slice(0, -3); // everything but the racing number
  const apart = (a, b) => { a = decode(a); b = decode(b); return FIELDS.filter((f) => a[f.id] !== b[f.id]).length; };
  const random = (r = Math.random) => tidy({ ...Object.fromEntries(FIELDS.map((f) => [f.id, Math.floor(r() * f.of.length)])), number: r() < 0.5 ? 0 : 1 + Math.floor(r() * 99) });
  const clean = (s, n) => String(s).toUpperCase().replace(/[^A-Z0-9 ]/g, "").replace(/ +/g, " ").replace(/^ /, "").slice(0, n);
  const NAME = 16, BY = 10;
  const make = (o) => encode({ ...Object.fromEntries(FIELDS.map((f) => [f.id, 0])), number: 0, ...o });
  // Ours, to start from. They are not records.
  const STARTERS = [
    { id: "HAULER", code: make({ hood: 1, roof: 1, rake: 1, flare: 2, face: 1, c1: 1, c2: 4, c3: 11, pattern: 1, size: 1, number: 7 }) },
    { id: "TRAIL HOUSE", code: make({ type: 1, hood: 1, roof: 2, flare: 3, face: 1, rack: 1, c1: 9, c2: 4, c3: 6, pattern: 3, size: 1, finish: 1 }) },
    { id: "NIGHT SHIFT", code: make({ type: 2, nose: 2, rake: 2, flare: 1, tail: 1, face: 2, top: 2, c1: 6, c2: 3, c3: 3, pattern: 4, size: 1, finish: 2, glass: 1, number: 88 }) },
    { id: "DUNE BUG", code: make({ type: 3, nose: 1, hood: 0, roof: 1, rake: 1, flare: 3, face: 3, top: 3, c1: 2, c2: 4, c3: 6, pattern: 5, size: 2, number: 21 }) },
    { id: "CHECKMATE", code: make({ type: 2, nose: 1, hood: 1, roof: 0, rake: 2, flare: 2, tail: 2, face: 3, top: 1, c1: 4, c2: 6, c3: 1, pattern: 6, size: 1, number: 3 }) },
    { id: "GLACIER", code: make({ type: 1, nose: 1, hood: 2, roof: 1, rake: 1, flare: 2, face: 2, rack: 2, c1: 4, c2: 3, c3: 7, pattern: 7, size: 2, finish: 3, glass: 1 }) },
  ];
  const api = { COLORS, GROUPS, FIELDS, SAME, MOST, VOTES, WIN, NAME, BY, STARTERS, encode, decode, look, apart, random, clean, tidy };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Bodies = api;
})(typeof window !== "undefined" ? window : globalThis);
