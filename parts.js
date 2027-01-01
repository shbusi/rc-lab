// Repair prices, checked at traxxas.com and horizonhobby.com on CHECKED. Used by repair-costs.html and parts.test.js.
// Slash part numbers: Traxxas parts list for 68086-4. Granite: ARRMA exploded views for V3 (ARA4302V3);
// the ARAC numbers are what Horizon Hobby now sells for the older AR numbers in those drawings (noted as `was`).
(function (root) {
  const CHECKED = "2027-01-01";
  const T = (sku, slug, price, holds, extra) => ({ sku, url: "https://traxxas.com/" + slug, price, holds, ...extra });
  const H = (sku, price, holds, extra) => ({ sku, url: `https://www.horizonhobby.com/${sku}.html`, price, holds, ...extra });
  // holds: how many of this job one pack covers. share: packs bought for one job can cover the other job too.
  const bumpers = H("ARA320605", 9.99, 2, { share: 1, note: "front and rear set" });
  const towers = H("ARAC4400", 12.99, 2, { share: 1, was: "AR320399", note: "front and rear set with gearbox covers" });
  const ring = [H("ARAC4022", 8.99, 1, { was: "AR310872" }), H("ARA311031", 7.99, 1)];
  const arms = (x) => T("3655X", "3655x-suspension-arms-lr", 10, 2, { note: "left and right pair", stock: false, ...x });
  const pair = { note: "left and right pair" };
  const JOBS = [
    { id: "farm", name: "Front suspension arms", max: 2, slash: [arms()], granite: [H("ARAC9065", 7.99, 2, { was: "AR330443", note: "pair" })] },
    { id: "rarm", name: "Rear suspension arms", max: 2, slash: [arms()], granite: [H("ARAC9066", 7.99, 2, { was: "AR330516", note: "pair" })] },
    { id: "chub", name: "Caster blocks (C-hubs)", max: 2, slash: [T("6832", "6832-caster-blocks-lr", 5, 2, pair)], granite: [H("ARAC5047", 4.99, 2, { was: "AR330442", note: "pair" })] },
    { id: "steer", name: "Steering blocks", max: 2, slash: [T("6837", "6837-steering-blocks-lr", 5, 2, pair)], granite: [H("ARAC9359", 4.99, 2, { was: "AR330469", note: "pair" })] },
    { id: "rhub", name: "Rear hub carriers", max: 2, slash: [T("1952", "1952-rear-stub-axle-carriers-2", 3, 2, { note: "pair" })], granite: [H("ARAC5048", 4.99, 2, { was: "AR330467", note: "pair" })] },
    { id: "fshaft", name: "Front driveshafts", max: 2, slash: [T("6851X", "6851x-front-heavy-duty-driveshaft-assembly", 10, 1, { note: "one" })], granite: [H("ARAC4041", 18.99, 2, { was: "AR310780", note: "pair" })] },
    { id: "rshaft", name: "Rear driveshafts", max: 2, slash: [T("6852X", "6852x-rear-heavy-duty-driveshaft-assembly", 10, 1, { note: "one" })], granite: [H("ARAC4043", 18.99, 2, { was: "AR310864", note: "pair" })] },
    { id: "fbump", name: "Front bumper", max: 1, slash: [T("6835X", "6835x-slash-4x4-front-led-bumper", 10, 1)], granite: [bumpers] },
    { id: "rbump", name: "Rear bumper", max: 1, slash: [T("6836X", "6836x-slash-4x4-rear-led-bumper", 11, 1)], granite: [bumpers] },
    { id: "ftower", name: "Front shock tower", max: 1, slash: [T("6839", "6839-front-shock-tower", 6, 1)], granite: [towers] },
    { id: "rtower", name: "Rear shock tower", max: 1, slash: [T("6838", "6838-rear-shock-tower", 6, 1)], granite: [towers] },
    { id: "spur", name: "Spur gear", max: 1, slash: [T("3956", "3956-54-tooth-spur-gear-32-pitch", 3, 1)], granite: [H("ARA310947", 5.99, 1)] },
    { id: "fring", name: "Front diff ring and pinion", max: 1, slash: [T("5379X", "5379x-front-differential-ring-and-pinion-gears", 15, 1)], granite: ring },
    { id: "rring", name: "Rear diff ring and pinion", max: 1, slash: [T("6879", "6879-differential-ring-and-pinion-gear", 15, 1)], granite: ring },
    { id: "servo", name: "Steering servo", max: 1, slash: [T("2075", "2075-digital-waterproof-servo", 39.95, 1)], granite: [H("SPMS651", 39.99, 1)] },
  ];
  // broken: {jobId: count}. Returns the packs to buy and the total in dollars.
  const bill = (truck, broken) => {
    const need = {};
    for (const j of JOBS) {
      const n = broken[j.id] || 0;
      if (n) for (const p of j[truck]) {
        const k = p.share ? p.sku : p.sku + "/" + j.id;
        (need[k] ??= { part: p, uses: 0 }).uses += n / p.holds;
      }
    }
    const lines = Object.values(need).map(({ part, uses }) => ({ part, packs: Math.ceil(uses) }));
    return { lines, total: lines.reduce((s, l) => s + Math.round(l.part.price * 100) * l.packs, 0) / 100 };
  };
  const api = { CHECKED, JOBS, bill };
  if (typeof module !== "undefined") module.exports = api; else root.Parts = api;
})(this);
