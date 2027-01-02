// The shared bumper as a solid you can turn. Built in the browser from the same numbers as the drawing and the print file (Bumper.solid).
// x runs across the truck, y up, z toward the front. Drag, pinch, arrow keys and + / - move the view; it only draws when something changes.
import * as T from "./lib/three.js";
const PI = Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// A slice of the bar between two x values: a flat shape with its openings, given thickness, then pushed back toward the ends.
function slice(pts, holes, t, back, seam) {
  const s = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y))); s.holes = holes; let g = new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 24 }); if (g.index) g = g.toNonIndexed();
  const p = g.attributes.position, out = [], cut = (i, x) => Math.abs(p.getX(i) - x) < 1e-4, wall = (i) => [-seam, seam].some((x) => cut(i, x) && cut(i + 1, x) && cut(i + 2, x));
  for (let i = 0; i < p.count; i += 3) if (!wall(i)) for (let j = i; j < i + 3; j++) out.push(p.getX(j), p.getY(j), p.getZ(j) - t - back(p.getX(j))); // no wall where two slices meet, or it shows as a dotted line
  g.dispose(); g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(out), 3)); g.computeVertexNormals(); return g;
}
export function build(s, d) {
  const g = new T.Group(), skin = new T.MeshStandardMaterial({ color: 0xffd400, roughness: 0.6 }), dark = new T.MeshStandardMaterial({ color: 0x0a1230, roughness: 0.9 }), add = (geo, m = skin) => { const o = new T.Mesh(geo, m); g.add(o); return o; };
  const r = d.w / 2, x = Math.min(s.flat, r), end = r - x, hole = ({ x, z, d }) => new T.Path().absarc(x, z, d / 2, 0, 2 * PI, true);
  const mid = []; if (s.slot && s.slot.w > 3) { const a = s.slot.w / 2 - 1.5, z = s.slot.z, p = new T.Path(); p.absarc(a, z, 1.5, PI / 2, -PI / 2, true); p.absarc(-a, z, 1.5, -PI / 2, -PI * 1.5, true); p.closePath(); mid.push(p); }
  add(slice([[-x, 0], [x, 0], [x, d.h], [-x, d.h]], mid, d.t, () => 0, end > 0.5 ? x : -1));
  if (end > 0.5) for (const k of [-1, 1]) { const pts = [[k * x, 0], [k * r, d.u], [k * r, d.h], [k * x, d.h]]; add(slice(k > 0 ? pts : pts.reverse(), end > 4 ? s.holes.filter((h) => h.x * k > 0).map(hole) : [], d.t, (v) => (d.e * (Math.abs(v) - x)) / end, x)); }
  for (const p of s.posts) { // the tip is chamfered, as in the print file
    const R = p.d / 2, n = Math.max(0.2, d.C - 0.6), rod = (a, b, len, z) => { const m = add(new T.CylinderGeometry(a, b, len, 40)); m.rotation.x = PI / 2; m.position.set(p.x, p.z, z); }; rod(R, R, n, p.from - n / 2); rod(R, R - 0.6, 0.6, p.from - n - 0.3);
    if (s.dimple) add(new T.CylinderGeometry(0.6, 0.6, 0.3, 20), dark).position.set(p.x, p.z + R - 0.13, s.dimple.y);
  }
  return g;
}
export function start(canvas) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true }), world = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, 1, 2000), key = new T.DirectionalLight(0xffffff, 2.4); gl.toneMapping = T.NoToneMapping;
  world.add(new T.HemisphereLight(0xffffff, 0x6f86d8, 1.5), key, cam); const home = { a: 0.55, e: 0.42, k: 1 }, v = { ...home }, touch = new Map(); let part = null, size = 40, mid = new T.Vector3(), queued = false, gap = 0;
  function paint() {
    queued = false; const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || !part) return; const ratio = Math.min(2, devicePixelRatio || 1); if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) { gl.setPixelRatio(ratio); gl.setSize(w, h, false); } cam.aspect = w / h;
    const half = Math.tan((cam.fov * PI) / 360), far = ((size * 1.06) / (half * Math.min(1.7, cam.aspect))) / v.k, at = (a, e, to) => to.position.set(mid.x + far * Math.sin(a) * Math.cos(e), mid.y + far * Math.sin(e), mid.z + far * Math.cos(a) * Math.cos(e)); at(v.a, v.e, cam); at(v.a - 0.6, clamp(v.e + 0.5, -1.4, 1.4), key); key.target.position.copy(mid); key.target.updateMatrixWorld(); cam.updateProjectionMatrix(); cam.lookAt(mid); gl.render(world, cam);
  }
  const draw = () => { if (!queued) { queued = true; requestAnimationFrame(paint); } }, turn = (a, e) => { v.a += a; v.e = clamp(v.e + e, -1.45, 1.45); draw(); }, zoom = (k) => { v.k = clamp(v.k * k, 0.7, 4); draw(); }, apart = () => { const [p, q] = [...touch.values()]; return Math.hypot(p.x - q.x, p.y - q.y); };
  canvas.addEventListener("pointerdown", (e) => { if (e.button) return; touch.set(e.pointerId, { x: e.clientX, y: e.clientY }); canvas.setPointerCapture(e.pointerId); if (touch.size === 2) gap = apart(); });
  canvas.addEventListener("pointermove", (e) => { const p = touch.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (touch.size === 1) turn(-dx * 0.01, dy * 0.008); else if (touch.size === 2) { const g = apart(); if (gap) zoom(g / gap); gap = g; } });
  for (const k of ["pointerup", "pointercancel"]) canvas.addEventListener(k, (e) => touch.delete(e.pointerId));
  canvas.addEventListener("wheel", (e) => { if (!e.ctrlKey) return; e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.01)); }, { passive: false }); // a trackpad pinch; a plain wheel still scrolls the page
  canvas.addEventListener("dblclick", () => { Object.assign(v, home); draw(); });
  canvas.addEventListener("keydown", (e) => { const go = { ArrowLeft: () => turn(-0.15, 0), ArrowRight: () => turn(0.15, 0), ArrowUp: () => turn(0, 0.12), ArrowDown: () => turn(0, -0.12), "+": () => zoom(1.15), "=": () => zoom(1.15), "-": () => zoom(1 / 1.15) }[e.key]; if (go) { e.preventDefault(); go(); } });
  new ResizeObserver(draw).observe(canvas);
  return { show(d, s) { if (part) { world.remove(part); part.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); } part = build(s, d); world.add(part); const deep = d.t + Math.max(d.e, d.C); mid.set(0, d.h / 2, -deep / 2); size = Math.hypot(d.w, d.h, deep) / 2; draw(); }, look(a, e = 0) { Object.assign(v, { a, e, k: 1 }); draw(); }, view: v };
}
