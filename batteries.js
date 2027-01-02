// Battery trays and packs, sizes in mm, prices in USD, checked at traxxas.com and horizonhobby.com on CHECKED.
// Used by battery-finder.html and batteries.test.js.
(function (root) {
  const CHECKED = "2027-01-01";
  const TX = "https://traxxas.com/", HH = (sku) => `https://www.horizonhobby.com/${sku}.html`;
  // cells: most LiPo cells the truck takes. strap: tallest pack with the optional Traxxas 5827X hold-down.
  const TRUCKS = [
    { id: "slash-vxl", name: "Traxxas Slash 4x4 VXL (68386-4)", l: 166, w: 49.5, h: 25, strap: 42, cells: 3, plug: "Traxxas", url: TX + "slash-4x4-vxl-68386-4", note: "Traxxas says the stock strap has some flex, so a slightly taller pack may still go in." },
    { id: "slash-v3200", name: "Traxxas Slash 4x4 Brushless (68454-4)", l: 165, w: 50, h: 25, cells: 3, plug: "Traxxas", url: TX + "slash-4x4-brushless-68454-4" },
    { id: "slash-bl2s", name: "Traxxas Slash 4x4 BL-2s (68154-4)", l: 165, w: 50, h: 23, strap: 42, cells: 2, plug: "Traxxas", url: TX + "slash-4x4-bl-2s-68154-4" },
    { id: "slash-ult", name: "Traxxas Slash 4x4 VXL Ultimate (68277-4)", l: 165, w: 49.5, h: 25, cells: 3, plug: "Traxxas", url: TX + "slash-4x4-vxl-ultimate-68277-4" },
    { id: "rustler-v3200", name: "Traxxas Rustler 4x4 Brushless (67464-4)", l: 162, w: 50, h: 25, cells: 3, plug: "Traxxas", url: TX + "rustler-4x4-brushless-67464-4" },
    { id: "rustler-ult", name: "Traxxas Rustler 4x4 VXL Ultimate (67097-4)", l: 162, w: 50, h: 42, cells: 3, plug: "Traxxas", url: TX + "rustler-4x4-vxl-ultimate-67097-4", note: "The 42 mm height uses the taller battery strap that comes with the truck. The stock one holds 25 mm." },
    { id: "stampede-v3200", name: "Traxxas Stampede 4x4 Brushless (67454-4)", l: 162, w: 50, h: 26, cells: 3, plug: "Traxxas", url: TX + "stampede-4x4-brushless-67454-4" },
    { id: "stampede-2wd", name: "Traxxas Stampede 2WD Brushless (136454-4)", l: 166, w: 47.5, h: 28, cells: 3, plug: "Traxxas", url: TX + "stampede-2wd-brushless-136454-4" },
    { id: "granite-v4", name: "Arrma Granite 4x4 223S (ARA4302V4)", l: 139, w: 51, h: 48, cells: 3, plug: "IC5", url: HH("ARA4302V4T1") },
    { id: "granite-v3", name: "Arrma Granite 4x4 3S (ARA4302V3)", l: 157, w: 51, h: 48, cells: 3, plug: "IC5", url: "https://www.astramodel.cz/en/catalog/arrma/arrma-granite-4x4-3s-blx-1-10-4wd-rtr-p78294.html", note: "We found no official tray size for the V3. This one is from a store listing, so measure yours before you order." },
    { id: "vorteks-v4", name: "Arrma Vorteks 4x4 223S (ARA4305V4)", l: 165, w: 51, h: 48, cells: 3, plug: "IC5", url: HH("ARA4305V4T1") },
    { id: "bigrock-v4", name: "Arrma Big Rock 4x4 223S (ARA4312V4)", l: 165, w: 51, h: 48, cells: 3, plug: "IC5", url: HH("ARA4312V4T1") },
    { id: "typhon-v4", name: "Arrma Typhon 4x4 223S (ARA4306V4)", l: 147, w: 51, h: 48, cells: 3, plug: "IC5", url: HH("ARA4306V4T1") },
  ];
  const t = (sku, slug, cells, mah, c, l, w, h, price) => ({ sku, name: `Traxxas ${cells}S ${mah} mAh ${c}C`, cells, l, w, h, price, plug: "Traxxas", url: TX + slug });
  const s = (sku, cells, c, h, price, extra) => ({ sku, name: `Spektrum ${cells}S 5000 mAh ${c}C hard case`, cells, l: 138, w: 46, h, price, plug: "IC5", url: HH(sku), ...extra });
  const PACKS = [
    t("2825X", "2825x-3500-mah-74-volt-2-cell-lipo-battery", 2, 3500, 25, 106, 35, 22, 49.95),
    t("2844R", "2844r-5200-mah-74-volt-2-cell-hard-case-lipo-battery", 2, 5200, 35, 139, 47, 25, 89.95),
    t("2869X", "2869x-7600-mah-74-volt-2-cell-lipo-battery", 2, 7600, 25, 155, 45, 25, 89.95),
    t("2849X", "2849x-4000-mah-111-volt-3-cell-lipo-battery", 3, 4000, 25, 135, 43, 26, 69.95),
    t("2872X", "2872x-5000-mah-111-volt-3-cell-lipo-battery", 3, 5000, 25, 155, 45, 25, 79.95),
    t("2832X", "2832x-5000-mah-111-volt-3-cell-lipo-battery", 3, 5000, 25, 135, 44, 29, 79.95),
    t("2857X", "2857x-6400-mah-111-volt-3-cell-lipo-battery", 3, 6400, 25, 135, 45, 42, 119.95),
    s("SPMX52S50H5", 2, 50, 25, 49.99), s("SPMX52S100H5", 2, 100, 25, 59.99),
    s("SPMX53S30H5", 3, 30, 35, 74.99, { stock: "on backorder when checked" }), s("SPMX53S50H5", 3, 50, 35, 79.99), s("SPMX53S100H5", 3, 100, 35, 87.99),
  ];
  // state: fits | tight (1 mm or less to spare in length or width) | strap (needs 5827X) | no
  const check = (truck, pack) => {
    const why = [], mm = (n) => +n.toFixed(1) + " mm";
    if (pack.cells > truck.cells) why.push(`${pack.cells}S is too much voltage for this truck`);
    if (pack.l > truck.l) why.push(mm(pack.l - truck.l) + " too long");
    if (pack.w > truck.w) why.push(mm(pack.w - truck.w) + " too wide");
    const tall = pack.h > truck.h, strap = tall && pack.h <= (truck.strap || 0);
    if (tall && !strap) why.push(mm(pack.h - (truck.strap || truck.h)) + " too tall");
    const spare = Math.min(truck.l - pack.l, truck.w - pack.w);
    const state = why.length ? "no" : strap ? "strap" : spare <= 1 ? "tight" : "fits";
    return { state, why, spare, loose: truck.l - pack.l > 40, adapter: pack.plug !== truck.plug };
  };
  const ORDER = ["fits", "tight", "strap", "no"];
  const find = (truck, cells) => PACKS.filter((p) => !cells || p.cells === cells).map((pack) => ({ pack, ...check(truck, pack) }))
    .sort((a, b) => (a.state === "no") - (b.state === "no") || a.adapter - b.adapter || a.loose - b.loose || ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || a.pack.price - b.pack.price);
  // Owners' answers: settled once at least 3 say the same and they are three out of four. Used here and by the Worker.
  const NEED = 3, settled = (yes, no) => (yes >= NEED && yes >= (yes + no) * 0.75 ? "fits" : no >= NEED && no >= (yes + no) * 0.75 ? "no" : null);
  // What helping makes you. `at` counts confirmed answers, except the first step, which takes any answer. Kept low: most people own one or two trucks.
  const HELP = [["Scout", 0], ["Tester", 1], ["Expert", 3], ["Master Tech", 6]].map(([name, at]) => ({ name, at })), FIRST = 5; // only the first 5 owners who got it right count, so nobody gains by repeating a settled answer
  const api = { CHECKED, TRUCKS, PACKS, check, find, NEED, settled, HELP, FIRST };
  if (typeof module !== "undefined") module.exports = api; else root.Batteries = api;
})(this);
