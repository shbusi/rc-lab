// Draws the decal sheet as SVG. All sizes are millimetres at 1/10 scale. Used by decals.html and decals.test.js.
(function (root) {
  const G = typeof module !== "undefined" ? require("./glyphs.js") : root.Glyphs;
  const PAGE = { w: 215.9, h: 279.4 }, EDGE = 1.3; // US Letter; outline around every sticker
  const STYLES = { speed: "Speed", stencil: "Stencil", burst: "Burst" };
  const n = (v) => +v.toFixed(2), poly = (pts) => "M" + pts.map((p) => p.map(n).join(" ")).join("L") + "Z";
  const color = (c, d) => (/^#[0-9a-f]{6}$/i.test(c) ? c : d);

  // Keeps only characters we can draw. bad lists the ones we can't.
  const clean = (style, s, max) => {
    const all = [...String(s).toUpperCase().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, " ").trim()], bad = [...new Set(all.filter((c) => !Object.hasOwn(G[style], c)))];
    return { text: all.filter((c) => Object.hasOwn(G[style], c)).slice(0, max).join("").trim(), bad };
  };
  // Lays out text and scales it to fill a box. slant leans the letters without leaving the box.
  const fit = (style, s, b, slant = 0) => {
    let x = 0, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; const put = [];
    for (const c of s) {
      const [adv, d, bb] = G[style][c];
      if (bb) { put.push([d, x]); x0 = Math.min(x0, x + bb[0]); x1 = Math.max(x1, x + bb[2]); y0 = Math.min(y0, bb[1]); y1 = Math.max(y1, bb[3]); }
      x += adv + 2;
    }
    if (!put.length) return [];
    const lean = slant * (y1 - y0), w = x1 - x0 + lean, h = y1 - y0, k = Math.min(b.w / w, b.h / h);
    const ox = b.x + (b.w - w * k) / 2, oy = b.y + (b.h - h * k) / 2;
    return put.map(([d, px]) => ({ d, k, t: `matrix(${[k, 0, -slant * k, k, ox + (px - x0) * k + slant * k * y1, oy - y0 * k].map((v) => +v.toFixed(4)).join(" ")})` }));
  };
  // Width of the text when it is h tall.
  const widthAt = (style, s, h, slant) => { const p = fit(style, s, { x: 0, y: 0, w: 1e6, h }, slant); if (!p.length) return 0; let lo = 0, hi = 1e4; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; fit(style, s, { x: 0, y: 0, w: m, h }, slant)[0].k < p[0].k - 1e-9 ? (lo = m) : (hi = m); } return hi; };
  const chamfer = (x, y, w, h, c) => poly([[x + c, y], [x + w, y], [x + w, y + h - c], [x + w - c, y + h], [x, y + h], [x, y + c]]);
  const star = (x, y, w, h, spikes) => poly(Array.from({ length: spikes * 2 }, (_, i) => {
    const a = (Math.PI * i) / spikes - Math.PI / 2, r = i % 2 ? 0.76 : [1, 0.9, 0.96][(i / 2) % 3];
    return [x + w / 2 + (w / 2) * r * Math.cos(a), y + h / 2 + (h / 2) * r * Math.sin(a)];
  }));
  // One sticker inside a w by h box. dir: which way the truck drives (-1 left, 1 right).
  const sticker = (o, text, w, h, dir = -1) => {
    const wide = w / h > 2.4, inH = h - 2 * EDGE;
    if (!wide || !text) return draw(o, text, w, h, dir, wide);
    // Banners shrink to the length of the name, then sit in the middle of their space.
    const extra = { speed: inH * 0.58, stencil: inH * 1.24, burst: inH * 0.6 }[o.style], high = { speed: 0.955, stencil: 0.74, burst: 0.68 }[o.style];
    const need = Math.min(w, widthAt(o.style, text, inH * high, { speed: 0.22, stencil: 0, burst: 0.08 }[o.style]) + extra + 2 * EDGE + inH * 0.05);
    return `<g transform="translate(${n((w - need) / 2)} 0)">${draw(o, text, need, h, dir, wide)}</g>`;
  };
  const draw = (o, text, w, h, dir, wide) => {
    const e = EDGE, W = w - 2 * e, H = h - 2 * e, parts = [], add = (fill, list) => parts.push(...[].concat(list).map((p) => (typeof p === "string" ? { d: p } : p)).map((p) => ({ ...p, fill })));
    if (!text) return "";
    if (o.style === "speed") {
      const bars = Math.min(W * 0.3, H * 0.8), lean = 0.22, body = { x: dir < 0 ? e : e + bars * 0.72, y: e, w: W - bars * 0.72, h: H };
      [0.12, 0.4, 0.68].forEach((at, i) => {
        const len = bars * [1.25, 1.6, 1.05][i], bh = H * 0.17, y = e + H * at, a = dir < 0 ? e + W - len : e, off = lean * bh;
        add(o.accent, poly([[a + off, y], [a + len, y], [a + len - off, y + bh], [a, y + bh]]));
      });
      const s = H * 0.045;
      add(o.accent, fit("speed", text, { x: body.x + s, y: body.y + s, w: body.w - s, h: body.h - s }, lean));
      add(o.main, fit("speed", text, { x: body.x, y: body.y, w: body.w - s, h: body.h - s }, lean));
    } else if (o.style === "stencil") {
      add(o.accent, chamfer(e, e, W, H, H * 0.16));
      const sw = H * (wide ? 0.2 : 0.11), pad = H * 0.13;
      const box = wide ? { x: e + H * 0.62, y: e + pad, w: W - H * 1.24, h: H - 2 * pad } : { x: e + pad * 1.3, y: e + pad, w: W - pad * 2.6, h: H * 0.62 };
      if (wide) for (const side of [0, 1]) for (const i of [0, 1]) { const x = (side ? e + W - H * 0.5 : e + H * 0.14) + i * sw * 1.1 - (side ? sw * 0.4 : 0), l = H * 0.2; add(o.main, poly([[x + l * 0.5, e + H * 0.22], [x + l * 0.5 + sw * 0.55, e + H * 0.22], [x + sw * 0.55, e + H * 0.78], [x, e + H * 0.78]])); }
      else for (let x = e + H * 0.13; x + sw * 1.5 < e + W - H * 0.16; x += sw * 1.7) add(o.main, poly([[x + sw * 0.6, e + H * 0.82], [x + sw * 1.5, e + H * 0.82], [x + sw * 0.9, e + H * 0.92], [x, e + H * 0.92]]));
      add(o.main, fit("stencil", text, box));
    } else {
      if (wide) { const teeth = Math.round(W / (H * 0.42)), top = [], bot = []; for (let i = 0; i <= teeth * 2; i++) { const x = e + (W * i) / (teeth * 2); top.push([x, e + (i % 2 ? 0 : H * 0.14)]); bot.unshift([x, e + H - (i % 2 ? 0 : H * 0.14)]); } add(o.accent, poly([...top, ...bot])); }
      else add(o.accent, star(e, e, W, H, 15));
      const px = wide ? H * 0.3 : W * 0.17, py = H * (wide ? 0.16 : 0.2);
      add(o.main, fit("burst", text, { x: e + px, y: e + py, w: W - 2 * px, h: H - 2 * py }, 0.08));
    }
    const tag = (p, more) => `<path d="${p.d}"${p.t ? ` transform="${p.t}"` : ""} ${more}/>`;
    const inner = o.style === "speed" ? "" : parts.filter((p) => p.k).map((p) => tag(p, `fill="${o.edge}" stroke="${o.edge}" stroke-width="${n((Math.min(EDGE, h * 0.03) * 2) / p.k)}" stroke-linejoin="round"`)).join("");
    const shapes = parts.filter((p) => !p.k), letters = parts.filter((p) => p.k);
    return (o.style === "speed" ? parts : shapes).map((p) => tag(p, `fill="${o.edge}" stroke="${o.edge}" stroke-width="${n((EDGE * 2) / (p.k || 1))}" stroke-linejoin="round"`)).join("") +
      shapes.map((p) => tag(p, `fill="${p.fill}"`)).join("") + inner + letters.map((p) => tag(p, `fill="${p.fill}"`)).join("");
  };
  const stripe = (o, w, h, dir) => {
    const e = EDGE, H = h - 2 * e, flip = dir < 0 ? "" : ` transform="translate(${w} 0) scale(-1 1)"`;
    const a = poly([[e, e + H], [e + H * 1.4, e], [w * 0.72, e], [w * 0.72 - H * 0.6, e + H]]), cut = (x, l) => poly([[x + H * 0.6, e], [x + H * 0.6 + l, e], [x + l, e + H], [x, e + H]]);
    const list = [[a, o.main], [cut(w * 0.73, w * 0.1), o.accent], [cut(w * 0.845, w * 0.06), o.accent], [cut(w * 0.92, w * 0.03), o.accent]];
    return `<g${flip}>` + list.map(([d]) => `<path d="${d}" fill="${o.edge}" stroke="${o.edge}" stroke-width="${EDGE * 2}" stroke-linejoin="round"/>`).join("") + list.map(([d, f]) => `<path d="${d}" fill="${f}"/>`).join("") + "</g>";
  };
  const options = (q) => {
    const style = Object.hasOwn(STYLES, q.style) ? q.style : "speed", name = clean(style, q.name, 14), number = clean(style, q.number, 3);
    return { style, name: name.text, number: number.text, bad: [...new Set([...name.bad, ...number.bad])], main: color(q.main, "#ffffff"), accent: color(q.accent, "#ffd400"), edge: color(q.edge, "#0a1230") };
  };
  // Every sticker on the sheet: [what, x, y, w, h, direction]
  const LAYOUT = [
    ["number", 10, 10, 94, 62, -1], ["number", 111.9, 10, 94, 62, 1],
    ["number", 10, 78, 94, 46, -1], ["number", 111.9, 78, 44, 20, -1], ["number", 161.9, 78, 44, 20, 1], ["number", 111.9, 104, 44, 20, -1], ["number", 161.9, 104, 44, 20, 1],
    ["name", 10, 130, 195.9, 26, -1], ["name", 10, 161, 195.9, 26, 1],
    ["name", 10, 193, 94, 16, -1], ["name", 111.9, 193, 94, 16, 1], ["name", 10, 214, 94, 16, -1], ["name", 111.9, 214, 94, 16, 1],
    ["stripe", 10, 236, 195.9, 12, -1], ["stripe", 10, 253, 195.9, 12, 1],
  ];
  const sheet = (q) => {
    const o = options(q);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${PAGE.w}mm" height="${PAGE.h}mm" viewBox="0 0 ${PAGE.w} ${PAGE.h}">` +
      LAYOUT.map(([what, x, y, w, h, dir]) => `<g transform="translate(${x} ${y})">${what === "stripe" ? stripe(o, w, h, dir) : sticker(o, o[what], w, h, dir)}</g>`).join("") + "</svg>";
  };
  const api = { PAGE, STYLES, LAYOUT, options, sticker, stripe, sheet };
  if (typeof module !== "undefined") module.exports = api; else root.Decals = api;
})(this);
