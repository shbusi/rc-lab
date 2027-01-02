// Makes a truck body from a design (bodies.js): a shell drawn from the chosen shape, painted in its pattern, with pieces modelled with Bob.
// Axes are the body's own: x forward, y up, z to the side. `kit` brings what build-scene.js already has, so neither file loads the other twice.
import * as T from "./lib/three.js";
const PI = Math.PI, V = (x, y, z) => new T.Vector3(x, y, z), WIDE = 10.5, lean = (y) => 1 - Math.max(0, y - 8.7) * 0.045; // the cab leans in above the doors
// The outline of each shape. Whatever is chosen, the hood stays above the shock towers (7.6 high, 12.6 to 13.2 from the middle) and the tires stay clear.
export function outline(d) {
  const ny = [6.4, 5.6, 4.7][d.nose], hy = [8.4, 9.2, 10.1][d.hood], ry = [12.6, 13.7, 15.2][d.roof], open = d.type === 3, run = [2.4, 5.6, 8.4][d.rake] * ((ry - hy) / 5.3), bed = d.type === 0;
  const knee = [13.8, Math.max(8, ny + (hy - ny) * 0.72)], cowl = [10, hy], front = [cowl[0] - run, ry], back = [[-4.6, ry], [-20.3, ry], [-3.4, ry - 0.1], [-5, ry]][d.type], deck = bed ? 7.7 : d.type === 2 ? 9.4 : 8.9;
  const top = [[23.4, 0.3], [23.9, ny * 0.68], [22.6, ny], knee, cowl];
  if (open) top.push([8.6, hy], [7.4, 8], [-9.6, 8], [-10.8, 9.2]); else top.push(front, back); // an open top has a cockpit, not a cab
  if (bed) top.push([-6.6, deck]); else if (d.type === 2) top.push([-19.5, deck + 0.3]);
  top.push([-23.2, deck], [-23.2, 0.2]);
  const mid = (front[0] + back[0]) / 2;
  return { top, ny, hy, ry, knee, cowl, front, back, deck, open, bed, roofMid: open ? [-1.4, ry + 0.3] : [mid, ry], rear: d.type === 1 ? [-20.3, ry] : [-22.3, bed ? 9.3 : deck] };
}
// The pattern, drawn on one picture: the side in the upper part (x forward, y up) and the top below it (x forward, z across).
const W = 1024, SX = W / 50, SIDE = 360, px = (x) => (x + 25) * SX, sy = (y) => SIDE - (y + 1) * (SIDE / 17), tz = (z) => SIDE + 12 + (z + 12) * 26;
function picture(d, hex, o) {
  const c = document.createElement("canvas"); c.width = c.height = W; const x = c.getContext("2d"), [a, b, t] = [hex[d.c1], hex[d.c2], hex[d.c3]], k = d.size, H = W;
  x.fillStyle = a; x.fillRect(0, 0, W, H); const poly = (col, ...p) => { x.fillStyle = col; x.beginPath(); p.forEach(([u, v]) => x.lineTo(u, v)); x.fill(); }, band = (z0, z1, col) => { x.fillStyle = col; x.fillRect(0, tz(z0), W, tz(z1) - tz(z0)); };
  // A shape in x and height carries on over the top as a straight band, so the two parts meet at the edge.
  const slant = (x0, x1, s, col) => { const q = (y) => s * (y - 8); poly(col, [px(x0 + q(-1)), sy(-1)], [px(x1 + q(-1)), sy(-1)], [px(x1 + q(16)), sy(16)], [px(x0 + q(16)), sy(16)]); x.fillStyle = col; x.fillRect(px(x0), SIDE, px(x1) - px(x0), W - SIDE); };
  if (d.pattern === 1) { const w = [1.6, 2.7, 4][k]; band(-w - 0.5, w + 0.5, t); band(-w, w, b); }
  if (d.pattern === 2) { const w = [0.9, 1.5, 2.2][k]; for (const s of [-1, 1]) { const m = s * (w + 0.8); band(m - w, m + w, b); } }
  if (d.pattern === 3) { const y = [2.6, 4.2, 5.8][k]; x.fillStyle = b; x.fillRect(0, sy(y), W, SIDE - sy(y)); x.fillStyle = t; x.fillRect(0, sy(y + 0.5), W, sy(y) - sy(y + 0.5)); }
  if (d.pattern === 4) { const w = [1.6, 2.8, 4.4][k]; slant(-13 - w, -13 + w, 0.7, b); slant(-13 + w + 0.9, -13 + w + 2.1, 0.7, b); slant(-13 - w - 1.5, -13 - w - 0.7, 0.7, t); }
  if (d.pattern === 5) { const w = [1.5, 2.3, 3.2][k]; for (let i = 0; i < 4; i++) { const u = -19 + i * w * 2.6, arrow = (m, half, q) => poly(i === 3 ? t : b, [px(u), q(-half)], [px(u + w), q(-half)], [px(u + w + 4), q(0)], [px(u + w), q(half)], [px(u), q(half)], [px(u + 4), q(0)]); arrow(0, 12, tz); arrow(0, 4.6, (v) => sy(v + 4.4)); } }
  if (d.pattern === 6) { const s = [1.3, 1.9, 2.7][k]; for (let i = 0; i * s < 17; i++) { const u = -25 + i * s; for (let j = 0; j < 14; j++) { if ((i + j) % 2) continue; x.fillStyle = b; if (sy(j * s - 1 + s) > -20) x.fillRect(px(u), Math.max(0, sy(j * s - 1 + s)), s * SX + 0.5, Math.min(SIDE, sy(j * s - 1)) - Math.max(0, sy(j * s - 1 + s))); } for (let j = 0; j * s < 24; j++) if ((i + j) % 2) { x.fillStyle = b; x.fillRect(px(u), tz(-12 + j * s), s * SX + 0.5, s * 26 + 0.5); } } }
  if (d.pattern === 7) { let n = 7; const r = () => ((n = (n * 16807) % 2147483647) / 2147483647), many = [46, 26, 15][k], g = [2.6, 3.8, 5.6][k]; for (let i = 0; i < many; i++) for (const q of [sy, tz]) { const u = -24 + r() * 48, v = q === sy ? r() * 9 : -11 + r() * 22, p = () => [px(u + (r() - 0.5) * 2.6 * g), q(v + (r() - 0.5) * 1.5 * g)]; x.save(); x.beginPath(); x.rect(0, q === sy ? 0 : SIDE, W, q === sy ? SIDE : W); x.clip(); poly(i % 4 ? b : t, p(), p(), p()); x.restore(); } }
  if (d.pattern === 8) { const u = [-10, -2, 7][k]; slant(-60, u, 0.5, b); slant(u, u + 0.9, 0.5, t); }
  const room = o.open ? 3.1 : Math.min(3.9, (o.front[0] - o.back[0]) / 2 - 0.3);
  if (d.number && room > 1.8) { // on the roof, to be read from behind; an open top wears it on the hood, and a very short roof goes without
    const at = o.open ? 17.4 : o.roofMid[0], r = room; x.save(); x.translate(px(at), tz(0)); x.rotate(PI / 2); x.fillStyle = "#f4f6fc"; x.beginPath(); x.ellipse(0, 0, r * 26, r * SX, 0, 0, 2 * PI); x.fill(); x.fillStyle = "#0a1230"; x.font = `800 ${Math.round(26 * r)}px Saira,sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(d.number, 0, 8); x.restore();
  }
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4; return tex;
}
const uv = (geo) => { // each face takes the side or the top of the picture, by the way it points
  geo.computeVertexNormals(); const p = geo.attributes.position, n = geo.attributes.normal, out = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const side = Math.abs(n.getZ(i - (i % 3))) > 0.72; out[i * 2] = px(p.getX(i)) / W; out[i * 2 + 1] = 1 - Math.min(W, side ? Math.min(SIDE - 2, Math.max(1, sy(p.getY(i)))) : tz(p.getZ(i))) / W; }
  geo.setAttribute("uv", new T.BufferAttribute(out, 2)); return geo;
};
const block = (pts, z0, z1, bevel, bend) => { // an outline across the truck, with soft edges
  const s = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y))), g = new T.ExtrudeGeometry(s, { depth: z1 - z0 - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 1 }), q = g.attributes.position;
  for (let i = 0; i < q.count; i++) { const y = q.getY(i), z = q.getZ(i) + z0 + bevel; q.setZ(i, bend ? z * lean(y) : z); } return uv(g);
};
const pane = (pts) => { const g = new T.BufferGeometry(), v = []; for (let i = 1; i < pts.length - 1; i++) v.push(...pts[0], ...pts[i], ...pts[i + 1]); g.setAttribute("position", new T.BufferAttribute(new Float32Array(v), 3)); g.computeVertexNormals(); return g; };
const GLASS = [[0x10172f, 0.15, 0.2], [0x2f7fe0, 0.1, 0.5], [0xe08a1e, 0.12, 0.45], [0xdfe6f5, 0.06, 1]];

export function shell(d, up, { part, M, metal, GRADE, hex }) {
  const o = outline(d), g = new T.Group(), map = picture(d, hex, o), F = [[0.28, 0], [0.92, 0], [0.34, 0.65], [0.24, 0.35]][d.finish], sheen = d.finish === 3 ? { iridescence: 1, iridescenceIOR: 1.8 } : {};
  const made = [map], coat = (more) => { const m = metal(0xffffff, F[0], { ...sheen, ...more }); m.metalness = F[1]; if (d.finish === 1) m.envMapIntensity = 0.2; else if (!F[1]) m.envMapIntensity = 0.35; made.push(m); return m; };
  const paint = coat({ map }), one = coat({}), trim = up ? GRADE[up] : M(hex[d.c3], 0.5), glass = metal(GLASS[d.glass][0], GLASS[d.glass][1], { side: T.DoubleSide }); one.color.set(hex[d.c1]); glass.metalness = GLASS[d.glass][2]; made.push(glass); if (!up) made.push(trim);
  const add = (geo, mat) => { const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); made.push(geo); return m; };
  // The shell, with the wheel arches cut out
  const arch = (cx) => Array.from({ length: 25 }, (_, i) => { const a = PI * (0.97 - (0.94 * i) / 24); return [cx + 6.6 * Math.cos(a), -0.6 + 6.6 * Math.sin(a)]; });
  add(block([...arch(-15.5), ...arch(15.5), ...o.top], -WIDE, WIDE, 0.5, true), paint);
  const dark = M(0x141b38, 0.7); made.push(dark); const slab = (x0, x1, y0, y1, z0, z1, m = dark) => { const b = add(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return b; };
  if (o.bed) { const wall = [[-23.2, 7.5], [-6.2, 7.5], [-6.6, 9.4], [-23.2, 9.4]]; add(block(wall, 9.1, WIDE, 0.3), paint); add(block(wall, -WIDE, -9.1, 0.3), paint); add(block([[-23.2, 7.5], [-22.2, 7.5], [-22.2, 9.4], [-23.2, 9.4]], -9.3, 9.3, 0), paint); slab(-22.2, -6.7, 7.5, 7.76, -9.1, 9.1); }
  // Windows sit just proud of the cab
  const { cowl, front, back } = o, slope = (y) => cowl[0] + ((front[0] - cowl[0]) * (y - cowl[1])) / (front[1] - cowl[1]), y0 = Math.max(9, o.hy + 0.4), y1 = o.ry - 0.7, w = (y, k) => WIDE * lean(y) * k, n = V(o.ry - o.hy, cowl[0] - front[0], 0).normalize().multiplyScalar(0.08);
  if (o.open) { // a low glass in a frame
    const t = Math.min(o.ry - 1, o.hy + 3.4), lo = o.hy; add(pane([[9.6, lo, -8.8], [9.6, lo, 8.8], [slope(t), t, 8], [slope(t), t, -8]]), glass); const bar = slab(slope(t) - 0.3, slope(t) + 0.3, t - 0.2, t + 0.4, -8.2, 8.2, trim); bar.castShadow = true;
  } else {
    add(pane([[y0, 0.88], [y0, -0.88], [y1, -0.9], [y1, 0.9]].map(([y, k]) => [slope(y) + n.x, y + n.y, w(y, k)])), glass);
    const low = d.type === 1 ? 9.2 : o.bed ? 9.2 : 10.2, end = d.type === 1 ? [-23.2, 8.9] : o.bed ? [-6.6, o.deck] : [-19.5, 9.7], bx = (y) => back[0] + ((end[0] - back[0]) * (y - back[1])) / (end[1] - back[1]), post = d.type === 1 ? [slope(y1) * 0.5 - 2.2, -11.6] : [(slope(y1) + back[0]) / 2 - 0.5], rearX = d.type === 2 ? -9.5 : null;
    for (const s of [-1, 1]) {
      const z = (y) => s * (w(y, 1) + 0.07), put = (...p) => { const q = p.map(([x, y]) => [x, y, z(y)]); add(pane(s > 0 ? q : q.reverse()), glass); }, sill = Math.max(8.95, o.hy - 0.2); let from = null;
      put([slope(sill) - 1.5, sill], [slope(y1) - 1.1, y1], [post[0] + 0.4, y1], [post[0] + 0.4, sill]); from = post[0] - 0.4;
      if (post[1]) { put([from, sill], [from, y1], [post[1] + 0.4, y1], [post[1] + 0.4, sill]); from = post[1] - 0.4; }
      if (rearX) put([from, Math.max(sill, 10.2)], [from, y1], [Math.min(from - 0.3, bx(y1) + 0.9), y1], [bx(Math.max(sill, 10.2)) + 2.2, Math.max(sill, 10.2)]); else put([from, sill], [from, y1], [bx(y1) + 1, y1], [bx(sill) + 1.2, sill]);
      for (const x of post) slab(x - 2.2, x - 0.7, 7.9, 8.2, s > 0 ? 10.45 : -10.75, s > 0 ? 10.75 : -10.45);
    }
    const m = V(back[1] - end[1], back[0] - end[0], 0).normalize().multiplyScalar(0.1), lo = low + 0.5; add(pane([[lo, -0.78], [lo, 0.78], [y1, 0.78], [y1, -0.78]].map(([y, k]) => [bx(y) - Math.abs(m.x), y + Math.abs(m.y), w(y, k)])), glass);
  }
  // The pieces modelled with Bob
  const piece = (name, x = 0, y = 0, turn = 0, tall = 1) => { const q = part("b_" + name, { P: one, G: trim }); q.position.set(x, y, 0); q.rotation.z = turn; q.scale.y = tall; g.add(q); return q; };
  if (d.flare) piece("flare" + (d.flare - 1));
  const [kx, ky] = o.knee, a = Math.atan2(ky - o.ny, 22.6 - kx), onHood = (x) => ky - Math.tan(a) * (x - kx);
  if (d.top) piece("hood" + (d.top - 1), 17.5, onHood(17.5), -a);
  piece("face" + d.face, 23.5, 0, 0, o.ny / 6.4); piece("rear"); if (d.tail) piece("tail" + (d.tail - 1), ...o.rear);
  if (o.bed) piece("bed"); if (o.open) { piece("cage", 0, 8, 0, (o.ry - 8) / 6); piece("seats", 0, 8); }
  const rack = d.rack && (d.rack === 2 ? piece("roof1", 11, o.hy - 1.4, 0, (o.ry - o.hy + 2.6) / 8.3) : piece("roof" + (d.rack - 1), o.roofMid[0], o.ry + (o.open ? 0.4 : 0)));
  return { g, at: { hat: [o.roofMid[0], o.ry + (o.open ? 0.4 : -0.05)], bar: [Math.min(o.front[0], 5) - 1, o.ry], rear: o.rear }, clear: (on) => { if (rack && d.rack !== 2) rack.visible = !on; }, free: () => made.forEach((m) => m.dispose()) };
}
