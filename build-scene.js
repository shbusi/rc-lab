// The 3D bench and the drag strip for build.html. Units are centimetres at 1/10 scale: x is forward, y is up, +z is the truck's right side.
import * as T from "./lib/three.js";
import { shell } from "./body-scene.js";
const { TRAIL, PARTS, WHEELS, DRIVE, missing, perks, swerve } = Build;
export const COLORS = ["#ffd400", "#e0182d", "#ff6a13", "#00a3b0", "#f4f6fc", "#6b3fd4"];
const INK = 0x141b38, STEEL = 0xaab3c5, DARK = 0x11151f, GROUND = 0x262b38, CLAY = 0x86695a, RUT = 0x725849, PI = Math.PI;
const V = (x, y, z) => new T.Vector3(x, y, z), ease = (t) => 1 - (1 - t) ** 3;

const M = (color, rough = 0.6, metal = 0) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
const black = M(INK, 0.7), steel = M(STEEL, 0.35, 0.6), pale = M(0xdfe5f5, 0.5), orange = M(0xff6a13, 0.5), red = M(0xe0182d, 0.5), rim = M(0xf4f6fc, 0.45), brass = M(0xd9a93a, 0.35, 0.6), lamp = new T.MeshBasicMaterial({ color: 0xfff6c8 }), glass = M(0x10172f, 0.15, 0.2);
const mesh = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; return m; };
const box = (w, h, d, mat, ...at) => mesh(new T.BoxGeometry(w, h, d), mat, ...at);
const rod = (r, l, mat, ...at) => mesh(new T.CylinderGeometry(r, r, l, 20), mat, ...at); // along y
const group = (...kids) => { const g = new T.Group(); g.add(...kids); return g; };
const between = (a, b, r, mat) => { const m = rod(r, a.distanceTo(b), mat); m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); return m; };
function plate(points, depth, mat, holes = []) {
  const s = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
  for (const [x, y, r] of holes) { const p = new T.Path(); p.absarc(x, y, r, 0, 2 * PI, true); s.holes.push(p); }
  return mesh(new T.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.15, bevelThickness: 0.15, bevelSegments: 2, curveSegments: 20 }), mat);
}
function gear(teeth, width, mat, hole = 0.35) {
  const R = teeth * 0.075, pts = [];
  for (let i = 0; i < teeth; i++) for (const [o, r] of [[-0.32, -0.11], [-0.14, 0.11], [0.14, 0.11], [0.32, -0.11]]) { const a = ((i + o) * 2 * PI) / teeth; pts.push([(R + r) * Math.cos(a), (R + r) * Math.sin(a)]); }
  const s = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y))), h = new T.Path(); h.absarc(0, 0, hole, 0, 2 * PI, true); s.holes.push(h);
  return mesh(new T.ExtrudeGeometry(s, { depth: width, bevelEnabled: false }), mat, 0, 0, -width / 2);
}

// Graded parts and trail pieces, modelled with Bob by tools/bob/parts.py. A GLB is a short JSON list followed by raw numbers.
const kit = {};
export async function loadKit(file = "models/truck-parts.glb?v=9") {
  const res = await fetch(file); if (!res.ok) throw new Error("parts: " + res.status);
  const buf = await res.arrayBuffer(), size = new DataView(buf).getUint32(12, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, size)));
  const read = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], n = a.count * { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type]; return new { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType](buf, 28 + size + (v.byteOffset || 0) + (a.byteOffset || 0), n); };
  for (const n of j.nodes) kit[n.name] = j.meshes[n.mesh].primitives.map((p) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(read(p.attributes.POSITION), 3)); g.setAttribute("normal", new T.BufferAttribute(read(p.attributes.NORMAL), 3)); if ("COLOR_0" in p.attributes) g.setAttribute("color", new T.BufferAttribute(read(p.attributes.COLOR_0), 4, j.accessors[p.attributes.COLOR_0].normalized)); g.setIndex(new T.BufferAttribute(read(p.indices), 1)); return [g, j.materials[p.material].name]; });
}
// Metals need something to reflect. scene() fills this in.
let sky = null; const metals = [], metal = (color, rough, more) => { const m = new T.MeshPhysicalMaterial({ color, roughness: rough, metalness: 1, envMap: sky, ...more }); if (!sky) metals.push(m); return m; };
const shiny = metal(0xdfe4ef, 0.28);
const GRADE = [M(0xa3abc0, 0.75), metal(0xc3cad8, 0.3), metal(0xff3b4e, 0.32), metal(0xc98bff, 0.2, { iridescence: 0.4, iridescenceIOR: 1.7 })], ACCENT = [red, red, M(0xffd400, 0.45), metal(0xffc53a, 0.25)], GOLD = metal(0xffc02e, 0.24);
const BURNT = metal(0xffffff, 0.2, { vertexColors: true }), copper = metal(0xf0824a, 0.3); // titanium colored by heat: the colors come with the model
const fixed = {}, tint = (c) => (fixed[c] ??= M(c, 0.5)); // a material named #rrggbb keeps that color
const part = (name, g) => group(...kit[name].map(([geo, mat]) => mesh(geo, (typeof g === "object" && g[mat]) || { G: geo.attributes.color && g === 3 ? BURNT : GRADE[g], A: ACCENT[g], S: shiny, D: black, C: copper, P: black, W: glass, H: rim, T: red }[mat] || tint(mat))));

// The pieces, each drawn around its own middle.
function axle(front, up) { // both arms, the tower and the hubs
  const g = group(box(5, 3.4, 5.4, black, 0, 0.4, 0), plate([[-5, 0], [5, 0], [3.4, 6.4], [1.6, 7.6], [-1.6, 7.6], [-3.4, 6.4]], 0.5, pale, [[0, 2.6, 1.1], [-3.2, 2, 0.5], [3.2, 2, 0.5]]));
  const tower = g.children[1]; tower.rotation.y = PI / 2; tower.position.set(front ? -2.9 : 2.3, 1.2, 0);
  for (const s of [-1, 1]) {
    const arm = part("arm" + up, up);
    arm.rotation.x = s * (PI / 2); arm.position.set(0, s > 0 ? 0.1 : -0.7, s * 2.6);
    g.add(arm, box(1.9, 3, 1.3, black, 0, 0.3, s * 10), rod(0.32, 3.4, steel, 0, 0.5, s * 11.4, PI / 2), mesh(new T.CylinderGeometry(0.75, 0.75, 0.6, 6), steel, 0, 0.5, s * 11.2, PI / 2));
    if (!front) g.add(rod(0.3, 8, steel, 0, 0.7, s * 6, PI / 2)); else g.add(rod(0.22, 7, steel, -1.9, 1.3, s * 6.2, PI / 2));
    for (const x of [-1.5, 1.5]) g.add(rod(0.35, 0.3, steel, x, 2.2, s * 1.8));
  }
  return g;
}
function shocks(up) {
  const g = new T.Group();
  for (const s of [-1, 1]) {
    const k = part("shock" + up, up);
    k.position.set(0, 0, s * 5.6); k.rotation.x = s * -0.52; g.add(k);
  }
  return g;
}
const motor = (up) => group(part("motor" + up, up), between(V(0.8, 0.6, -3), V(3.2, 1.6, -3.4), 0.25, red), between(V(-0.8, 0.6, -3), V(3.2, 2.2, -3.2), 0.25, black));
const pinion = (t) => group(gear(t, 1.3, brass, 0.28), mesh(new T.CylinderGeometry(0.72, 0.72, 0.9, 20), brass, 0, 0, 1, PI / 2));
// Rubber. Its grain is a bump map, its gloss is uneven, and dust lies in the grooves and in patches on the sidewall. Both pictures are drawn here, so there is nothing more to load.
let worn = null;
function rubbers() {
  if (worn) return worn;
  const cloud = (n, seed, low, parts, fine) => { let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, c = document.createElement("canvas"); c.width = c.height = n; const x = c.getContext("2d"), d = x.createImageData(n, n), e = (t) => t * t * (3 - 2 * t);
    const layers = parts.map(([q, k]) => [q, k, Array.from({ length: q * q }, r)]);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let v = low + fine * r(); for (const [q, k, a] of layers) { const u = (i * q) / n, w = (j * q) / n, i0 = Math.floor(u), j0 = Math.floor(w), p = e(u - i0), o = e(w - j0), at = (g, h) => a[(h % q) * q + (g % q)]; v += k * ((at(i0, j0) * (1 - p) + at(i0 + 1, j0) * p) * (1 - o) + (at(i0, j0 + 1) * (1 - p) + at(i0 + 1, j0 + 1) * p) * o); } const m = (j * n + i) * 4; d.data[m] = d.data[m + 1] = d.data[m + 2] = v; d.data[m + 3] = 255; }
    x.putImageData(d, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
  const grain = cloud(256, 7, 60, [[64, 35], [128, 70]], 60), gloss = cloud(128, 11, 100, [[8, 75], [16, 50], [64, 25]], 0);
  const make = (color, roughness) => { const m = M(color, roughness); Object.assign(m, { bumpMap: grain, bumpScale: 1.1, roughnessMap: gloss });
    m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = position;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;").replace("#include <color_fragment>", `#include <color_fragment>
        float far = length(vAt.xy) + 0.022 * vAt.z * vAt.z, side = smoothstep(2.45, 2.8, abs(vAt.z)), patchy = texture2D(roughnessMap, vAt.xy * 0.09 + vAt.z * 0.05).g;
        float dust = (1.0 - side) * (1.0 - smoothstep(5.3, 5.7, far)) * 0.75 + side * smoothstep(0.62, 0.78, patchy) * smoothstep(3.4, 5.0, far) * 0.3; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.19, 0.14, 0.1), dust);`); };
    return m; };
  for (const [g] of kit.tire) { const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const k = Math.abs(n.getZ(i)) > 0.7 ? 0 : 1; uv[2 * i] = p.getX(i) * 0.28 + k * p.getZ(i) * 0.11; uv[2 * i + 1] = p.getY(i) * 0.28 + k * p.getZ(i) * 0.28; } g.setAttribute("uv", new T.BufferAttribute(uv, 2)); } // where the grain goes
  return (worn = { R: make(0x1b1d22, 1.3), B: make(0x24262c, 1.1) });
}
function wheel(up, tire = part("tire", rubbers())) {
  const face = part("wheel" + up, up), plain = face.children.map((m) => m.material), g = group(tire, face);
  g.userData.gold = (on) => face.children.forEach((m, i) => { if (kit["wheel" + up][i][1] === "G") m.material = on ? GOLD : plain[i]; });
  return g;
}
// A row of stars for the rank, on the door and on the picture to share.
export function star(x, cx, cy, r, n) { for (let k = 0; k < n; k++) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * PI) / 5 - PI / 2, q = i % 2 ? r * 0.45 : r; x.lineTo(cx + (k - (n - 1) / 2) * r * 2.4 + q * Math.cos(a), cy + q * Math.sin(a)); } x.fill(); } }
function body(up, design) { // `design`: a body from bodies.html, in place of the model for this grade
  const own = design && shell(design, up, { part, M, metal, GRADE, hex: Bodies.COLORS.map((c) => c[1]) }), at = own?.at || { hat: [-1.4, [13.5, 13.7, 13.35, 13.15][up]], bar: [3, 13.6], rear: [-20, 8] };
  const paint = M(COLORS[0], 0.35), model = own ? own.g : part("body" + up, up), g = group(model); // the model; its P pieces take the player's paint
  if (!own) model.children.forEach((m, i) => { if (kit["body" + up][i][1] === "P") m.material = paint; });
  const c = document.createElement("canvas"); c.width = 512; c.height = 160; const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  for (const z of [-1, 1]) { const m = new T.Mesh(new T.PlaneGeometry(16, 5), new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.5 })); m.position.set(0.2, 5.3, z * 10.56); if (z < 0) m.rotation.y = PI; g.add(m); }
  // Extras made from collected pieces, in the order of their bits
  const flag = group(rod(0.16, 13, steel, 0, 6.5, 0), plate([[0, 0], [-7, 2.2], [0, 4.4]], 0.15, red)); flag.children[1].position.set(0, 8.4, 0); flag.position.set(own ? at.rear[0] + 2 : -20, at.rear[1], 7.5);
  const bar = group(box(1.2, 1.2, 15, black, 0, 1.1, 0), ...[-6, -3, 0, 3, 6].map((z) => mesh(new T.CylinderGeometry(1.15, 1.15, 0.7, 18), lamp, 0.7, 1.3, z, 0, 0, PI / 2))); bar.position.set(...at.bar, 0);
  const wing = group(box(5, 0.5, 21, black, 0, 5.4, 0), box(5.4, 2.6, 0.5, red, 0, 5.2, 10.6), box(5.4, 2.6, 0.5, red, 0, 5.2, -10.6), box(1.4, 5.4, 0.5, black, 0.6, 2.7, 5), box(1.4, 5.4, 0.5, black, 0.6, 2.7, -5)); wing.position.set(own ? at.rear[0] + 2 : -20, at.rear[1], 0); wing.children[0].rotation.z = 0.14;
  g.add(flag, bar, wing); g.userData.extras = (n) => [flag, bar, wing].forEach((o, i) => (o.visible = !!(n & (1 << i)))); g.userData.free = () => { own?.free(); tex.dispose(); };
  const hat = new T.Group(); hat.position.set(...at.hat, 0); g.add(hat);
  g.userData.topper = (n) => { if (hat.userData.n === n) return; hat.userData.n = n; hat.clear(); if (n) hat.add(part(n === CROWN ? "champ" : "top" + n, 3)); own?.clear(!!n); };
  g.userData.dress = (color, name, rank = 0, cell = 0) => { const row = rank || cell; // a second line for the stars and the hydrogen mark
    paint.color.set(COLORS[color]); const x = c.getContext("2d"); x.clearRect(0, 0, 512, 160);
    if (own && (name || row)) { x.fillStyle = "#f4f6fc"; x.beginPath(); x.roundRect(6, 4, 500, 152, 30); x.fill(); } // a plate, so the name can be read on any pattern
    x.fillStyle = own || [0, 2, 4].includes(color) ? "#0a1230" : "#ffffff"; x.textAlign = "center"; x.textBaseline = "middle";
    let size = row ? 112 : 130; do x.font = `800 ${(size -= 6)}px Saira,sans-serif`; while (x.measureText(name).width > 490); x.fillText(name, 256, row ? 62 : 84); if (rank) star(x, 256, 134, 18, rank); if (cell) { x.font = "800 58px Saira,sans-serif"; x.fillText("H2", rank ? 440 : 256, 134); } tex.needsUpdate = true;
  };
  return g;
}
function chassis() {
  const g = group(plate([[-19, -3], [-14, -4.6], [12, -4.6], [19, -2.6], [19, 2.6], [12, 4.6], [-14, 4.6], [-19, 3]], 0.6, black, [[-16, 0, 0.8], [2, 3.6, 0.35], [10, 3.6, 0.35], [2, -3.6, 0.35], [10, -3.6, 0.35]]));
  g.children[0].rotation.x = -PI / 2; g.children[0].position.y = 3.2;
  const spur = gear(56, 0.9, M(0xe9edf6, 0.6), 0.5); const sg = group(spur, rod(1.5, 1.3, steel, 0, 0, 0, PI / 2)); sg.position.set(-9.6, 8.4, 5.4); sg.name = "spur";
  g.add(sg, box(5.6, 6.6, 3, black, -10.2, 7, 2.6), plate([[-3, 0], [3.4, 0], [3.4, 6.4], [-3, 6.4]], 0.4, steel, [[0.1, 3.4, 1]]), box(5, 2.8, 4, black, 1.4, 5.2, -6.4), box(13.4, 0.5, 5.6, pale, 6.2, 4.3, 0.6));
  g.children[3].position.set(-3.5, 4, 2.55);
  for (const x of [19.6, -19.6]) g.add(box(2, 1.6, 12, black, x, 4.2, 0));
  return g;
}
// Where each piece sits on the truck, where it waits on the bench (wide and tall screens), and where its tool goes.
const AX = 15.5, MOTOR = V(-3.9, 7.4, 0.9);
const HOME = { rear: V(-AX, 5, 0), front: V(AX, 5, 0), motor: MOTOR, pinion: V(-3.9, 7.4, 5.4), rshock: V(-AX + 2.3 + 1.1, 8.9, 0), fshock: V(AX - 2.9 - 1, 8.9, 0), battery: V(6.2, 6.3, 0.6), fl: V(AX, 5.5, -13.2), fr: V(AX, 5.5, 13.2), rl: V(-AX, 5.5, -13.2), rr: V(-AX, 5.5, 13.2), body: V(0, 6.2, 0) };
const WIDE = { rear: [-43, 1.6, 2], front: [43, 1.6, 2], motor: [-30, 2.2, 22], pinion: [-20, 1.4, 27], rshock: [-31, 1.2, -14], fshock: [32, 1.2, -14], battery: [30, 1.8, 24], fl: [14, 3, 30], fr: [2, 3, 30], rl: [-10, 3, 30], rr: [45, 3, 22], body: [0, 0.6, -31] };
const TALL = { rear: [-14, 1.6, 30], front: [13, 1.6, 30], motor: [-20, 2.2, 47], pinion: [-9, 1.4, 48], rshock: [-14, 1.2, -22], fshock: [13, 1.2, -22], battery: [7, 1.8, 48], fl: [22, 3, 48], fr: [-21, 3, 60], rl: [-7, 3, 60], rr: [7, 3, 60], body: [0, 0.6, -38] };
const LIE = { rshock: [0, 0, PI / 2], fshock: [0, 0, PI / 2], fl: [-PI / 2, 0, 0], fr: [-PI / 2, 0, 0], rl: [-PI / 2, 0, 0], rr: [-PI / 2, 0, 0], pinion: [-PI / 2, 0, 0] };
const TOOL = { rear: [V(-AX + 1.5, 7.6, 1.8), V(0, 1, 0)], front: [V(AX + 1.5, 7.6, 1.8), V(0, 1, 0)], motor: [V(-3.9, 8.8, 4), V(0, 0, 1)], fl: [V(AX, 5.5, -16), V(0, 0, -1)], fr: [V(AX, 5.5, 16), V(0, 0, 1)], rl: [V(-AX, 5.5, -16), V(0, 0, -1)], rr: [V(-AX, 5.5, 16), V(0, 0, 1)] };

const CROWN = -1; let king = false, mine = null, out = null, suit = null; // the leader of the weekly board wears the crown, and only on their own screen
const trim = (at, b) => { at.body.userData.dress(b.color, b.name, b.rank, b.cell); at.body.userData.topper(king && b === mine ? CROWN : b.topper || 0); at.body.userData.extras(b.extras || 0); for (const w of WHEELS) at[w].userData.gold(!!(b.extras & 8)); };
function truck(b) { const t = new T.Group(), at = {}; t.add(chassis()); for (const p of PARTS) { at[p.id] = make(p.id, b); at[p.id].position.copy(HOME[p.id]); if (p.id === "fl" || p.id === "rl") at[p.id].rotation.y = PI; t.add(at[p.id]); } t.add(make("bumper", b)); t.userData.at = at; return t; }
const OWN = { body: 4, bumper: 5, rear: 0, front: 0, rshock: 1, fshock: 1, motor: 2, fl: 3, fr: 3, rl: 3, rr: 3 }; // which grade a part follows
function make(id, b) { const up = b.up[OWN[id]]; return id === "rear" || id === "front" ? axle(id === "front", up) : id === "motor" ? motor(up) : id === "pinion" ? pinion(b.pinion) : id === "battery" ? part("power" + (b.cell || 0), 3) : id === "body" ? body(up, b === mine ? suit : null) : id === "bumper" ? part("bumper" + up, up) : WHEELS.includes(id) ? wheel(up) : shocks(up); }

// A small studio for the metals to reflect: bright panels in a gray room.
export function studio(gl) {
  const room = new T.Scene(), glow = (c, k) => { const m = new T.MeshBasicMaterial({ color: c }); m.color.multiplyScalar(k); m.side = T.DoubleSide; return m; }, wall = (w, h, c, k, ...at) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), glow(c, k)); m.position.set(...at); m.lookAt(0, 0, 0); room.add(m); };
  room.background = new T.Color(0x3b4252); wall(14, 8, 0xffffff, 5, 0, 12, 4); wall(5, 12, 0xffffff, 3.2, -12, 3, 6); wall(4, 12, 0xffe2b0, 2.6, 12, 4, 5); wall(10, 4, 0xffffff, 2, 0, 3, -13); wall(30, 30, 0x12151c, 1, 0, -9, 0);
  const pm = new T.PMREMGenerator(gl), env = pm.fromScene(room, 0.03).texture; for (const m of metals) m.envMap = env; sky = env; pm.dispose();
}
export { chassis, axle, shocks, motor, part, wheel, body, HOME, M, V }; // for fuel-scene.js
export function scene(canvas, on, table = 72) { // table: how wide the round table is, from its middle to its edge
  const gl = new T.WebGLRenderer({ canvas, antialias: true }); gl.shadowMap.enabled = true; gl.toneMapping = T.NoToneMapping;
  const world = new T.Scene(); world.background = new T.Color(DARK); const haze = new T.Fog(DARK, 260, 900); // out on the track the ground fades into the dark
  const cam = new T.PerspectiveCamera(32, 1, 1, 2000), sun = new T.DirectionalLight(0xfff3e0, 3), edge = new T.DirectionalLight(0xbfd0ff, 1.5); sun.position.set(-30, 90, 50); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, far: 260 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.1;
  edge.position.set(40, 40, -80); world.add(new T.HemisphereLight(0xffffff, 0x3a4052, 1.15), edge, sun, sun.target);
  studio(gl);
  const bench = new T.Group(), strip = new T.Group(); strip.visible = false; world.add(bench, strip);
  // A dark, quiet room with a pool of light on a round table, so the truck has the color to itself.
  const pool = document.createElement("canvas"); pool.width = pool.height = 512; { const x = pool.getContext("2d"), g = x.createRadialGradient(256, 256, 20, 256, 256, 256); for (const [k, a] of [[0, 1], [0.25, 0.82], [0.5, 0.4], [0.75, 0.1], [1, 0]]) g.addColorStop(k, `rgba(104,112,132,${a})`); x.fillStyle = g; x.fillRect(0, 0, 512, 512); }
  const pt = new T.CanvasTexture(pool); pt.colorSpace = T.SRGBColorSpace;
  const floor = new T.Mesh(new T.PlaneGeometry(table * 8.6, table * 8.6), new T.MeshStandardMaterial({ map: pt, transparent: true, roughness: 1 })); floor.rotation.x = -PI / 2; floor.position.y = -0.95; floor.receiveShadow = true;
  bench.add(floor, mesh(new T.CylinderGeometry(table, table + 0.6, 0.9, 96), M(0x414a5e, 0.7, 0.1), 0, -0.45, 0), mesh(new T.CylinderGeometry(table + 0.25, table + 0.25, 0.18, 96), M(0xb9bfcc, 0.35, 0.5), 0, -0.18, 0), box(18, 2.6, 7, M(0x1b1f2b, 0.6), 0, 1.3, 0));
  const base = chassis(); bench.add(base);
  let parts = {}, build = Build.fresh(), tall = false, busy = false, dirty = true, hold = null, anim = [], loop = null, ghosts = new T.Group(), still = matchMedia("(prefers-reduced-motion:reduce)").matches, lifted = false, tidy = null;
  bench.add(ghosts);
  const ghostMat = new T.MeshBasicMaterial({ color: 0xffd400, transparent: true, opacity: 0.42, depthWrite: false });
  const driver = group(rod(0.35, 9, steel, 0, 4.5, 0), rod(1.3, 7, red, 0, 12, 0), rod(1.5, 1, black, 0, 15.6, 0), box(0.5, 6, 2.9, black, 0, 12, 0)); driver.visible = false; bench.add(driver);

  const laid = (id) => (tall ? TALL : WIDE)[id];
  const lay = (id) => { const g = parts[id]; g.position.set(...laid(id)); g.rotation.set(...(LIE[id] || [0, 0, 0])); };
  const seat = (id) => { const g = parts[id]; g.position.copy(HOME[id]); g.rotation.set(0, id === "fl" || id === "rl" ? PI : 0, 0); if (id === "motor" || id === "pinion") slide(build.mesh); };
  // The motor moves along its slot, so the gap between the gears is real.
  const slide = (v) => { const gap = (build.pinion + 56) * 0.075 + 0.02 + (v - 50) * 0.006; for (const id of ["motor", "pinion"]) if (build.on.includes(id)) parts[id].position.x = -9.6 + Math.sqrt(gap * gap - 1) ; dirty = true; };
  function setPinion() { const was = parts.pinion; const g = pinion(build.pinion); g.userData.id = "pinion"; if (was) { g.position.copy(was.position); g.rotation.copy(was.rotation); bench.remove(was); } parts.pinion = g; bench.add(g); }
  const remake = (id) => { const was = parts[id], g = make(id, build); g.userData.id = id; if (was) { g.position.copy(was.position); g.quaternion.copy(was.quaternion); bench.remove(was); } parts[id] = g; bench.add(g); };
  for (const p of PARTS) { if (p.id === "pinion") setPinion(); else remake(p.id); lay(p.id); }
  remake("bumper"); // always on the frame, so there is nothing to place
  // Sparks for an upgrade
  const spark = new T.InstancedMesh(new T.BoxGeometry(0.5, 0.5, 0.5), new T.MeshBasicMaterial({ color: 0xffffff }), 90); spark.visible = spark.frustumCulled = false; bench.add(spark);
  function burst(ids, color) {
    spark.material.color.set(color); spark.visible = true; const d = new T.Object3D(), bits = Array.from({ length: 90 }, (_, i) => ({ p: ids[0] === "bumper" ? V(i % 2 ? 26 : -26, 5, (Math.random() - 0.5) * 20) : parts[ids[i % ids.length]].position.clone(), v: V(Math.random() - 0.5, Math.random() * 0.9 + 0.1, Math.random() - 0.5).multiplyScalar(60) })); let t0 = null, prev = 0;
    anim.push((now) => { t0 ??= now; const t = (now - t0) / 1000, dt = Math.min(0.05, t - prev); prev = t;
      for (const id of ids) parts[id].scale.setScalar(t > 0.7 || still ? 1 : 1 + (OWN[id] > 3 ? 0.14 : 0.55) * Math.exp(-6 * t) * Math.cos(t * 17));
      bits.forEach((b, i) => { b.v.y -= 90 * dt; b.p.addScaledVector(b.v, dt); d.position.copy(b.p); d.rotation.set(t * 9 + i, i, 0); d.scale.setScalar(Math.max(0.001, 1.5 * (1 - t / 1.1))); d.updateMatrix(); spark.setMatrixAt(i, d.matrix); }); spark.instanceMatrix.needsUpdate = true; dirty = true;
      if (t < 1.1) return true; spark.visible = false; return false; });
  }

  // Camera: an orbit with a moving target
  const view = { a: 0.35, e: 0.72, r: 120, t: V(0, 4, 0) }, want = { a: 0.35, e: 0.72, r: 120, t: V(0, 4, 0) };
  // Zoom belongs to the shot: each view of the truck keeps its own, so the next part starts from its usual distance. It closes in on what is under the fingers, and zooming back out centers the truck again.
  const shots = new Map(); let shot = { z: 1, p: V(0, 0, 0) }, zoomed = 1; const panned = V(0, 0, 0), NEAREST = 32, WIDEST = 1.5, wideOpen = () => NEAREST / want.r;
  const marks = () => { if (!on.zoom) return; on.zoom.hidden = false; canvas.parentElement.classList.toggle("close", shot.z < 0.85); const [near, far] = on.zoom.children; near.setAttribute("aria-disabled", shot.z <= wideOpen() + 0.001); far.setAttribute("aria-disabled", shot.z >= WIDEST - 0.001); };
  const slip = (x, y) => { const h = Math.tan((cam.fov * PI) / 360) * want.r; shot.p.addScaledVector(V(1, 0, 0).applyQuaternion(cam.quaternion), x * h * cam.aspect).addScaledVector(V(0, 1, 0).applyQuaternion(cam.quaternion), y * h); };
  const zoomTo = (z, x = 0, y = 0, now) => { // x and y: the point to close in on, from -1 to 1
    if (!bench.visible) return; const was = shot.z; shot.z = Math.min(WIDEST, Math.max(wideOpen(), z)); slip(x * (was - shot.z), y * (was - shot.z));
    shot.p.clampLength(0, Math.max(0, 1 - shot.z) * table * 0.8); shot.p.y = Math.max(shot.p.y, 1 - want.t.y); if (now || still) { zoomed = shot.z; panned.copy(shot.p); } dirty = true; marks(); };
  const look = (a, e, r, t) => { const k = [a, r, t.x, t.z].join(); if (!shots.has(k)) shots.set(k, { z: 1, p: V(0, 0, 0) }); shot = shots.get(k); if (still) { zoomed = shot.z; panned.copy(shot.p); } queueMicrotask(marks); Object.assign(want, { a, e, r, t }); if (still) { Object.assign(view, { a, e, r }); view.t.copy(t); } dirty = true; };
  const whole = () => { parts.body.visible = true; (tall ? look(0.12, 0.98, 200, V(0, 0, 8)) : look(0.2, 0.8, 122 * Math.max(1, 1.7 / cam.aspect), V(1, 0, -1))); };
  const near = (k) => { if (!k) shots.clear(); /* a new screen starts from the usual distance */ parts.body.visible = true; look(tall ? 0.45 : 0.5, 0.42, (tall ? 112 : 82) * (k || 1), V(0, 7, 0)); };
  const SHOT = { battery: [0.35, 0.85, 50, V(6, 6, 0)], shell: [0.85, 0.42, 92, V(0, 9, 0)], ends: [1.05, 0.3, 84, V(6, 6, 0)], cans: [PI + 0.25, 0.62, 44, V(-3.5, 7, -1)], tyres: [0.42, 0.24, 48, V(AX - 2, 6, 10)], rear: [0.5, 0.75, 62, V(-AX, 6, 0)], front: [0.3, 0.75, 62, V(AX, 6, 0)], motor: [-0.05, 0.28, 46, V(-6, 8, 4)], fl: [PI - 0.35, 0.3, 66, V(AX, 6, -12)], rl: [PI + 0.35, 0.3, 66, V(-AX, 6, -12)], fr: [0.35, 0.3, 66, V(AX, 6, 12)], rr: [-0.35, 0.3, 66, V(-AX, 6, 12)] };
  const focus = (id) => { parts.body.visible = id === "shell" || id === "ends"; // it would block the view of anything inside
    const [a, e, r, t] = SHOT[id]; look(a, e, tall ? r * 1.25 : r, t); };

  const move = (g, pos, rot, ms, arc, done) => { if (still) ms = 1; const p0 = g.position.clone(), q0 = g.quaternion.clone(), q1 = new T.Quaternion().setFromEuler(new T.Euler(...rot)), t0 = performance.now(); anim.push((now) => { const k = Math.min(1, (now - t0) / ms), s = ease(k); g.position.lerpVectors(p0, pos, s); g.position.y += Math.sin(PI * s) * arc; g.quaternion.slerpQuaternions(q0, q1, s); dirty = true; if (k < 1) return true; done && done(); return false; }); };

  function showGhosts(id) {
    ghosts.clear(); dirty = true; if (!id) return;
    const spots = WHEELS.includes(id) ? WHEELS.filter((w) => !build.on.includes(w) && !missing(build, w).length) : missing(build, id).length ? [] : [id];
    for (const s of spots) { const g = make(s, build); g.traverse((o) => { if (o.isMesh) { o.material = ghostMat; o.castShadow = false; } }); g.position.copy(HOME[s]); g.userData.id = s; ghosts.add(g); }
  }
  // Pointer: drag a piece to its place, or drag the bench to look around.
  const ray = new T.Raycaster(), mouse = new T.Vector2(), ground = new T.Plane(V(0, 1, 0), -9), hitAt = V(0, 0, 0);
  const aim = (e) => { const r = canvas.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); ray.setFromCamera(mouse, cam); };
  const screen = (v) => { const p = v.clone().project(cam), r = canvas.getBoundingClientRect(); return [((p.x + 1) / 2) * r.width + r.left, ((1 - p.y) / 2) * r.height + r.top]; };
  const top = (o) => { while (o && !o.userData.id) o = o.parent; return o; };
  const grab = (e) => { aim(e); const loose = PARTS.map((p) => p.id).filter((i) => !build.on.includes(i)); const h = ray.intersectObjects(loose.map((i) => parts[i]), true)[0]; if (h) return top(h.object).userData.id;
    let best = null, d = e.pointerType === "touch" ? 30 : 14; for (const i of loose) { const [x, y] = screen(parts[i].position), k = Math.hypot(x - e.clientX, y - e.clientY); if (k < d) { d = k; best = i; } } return best; };
  // Two fingers: pinch to zoom, and move them together to look at another spot.
  const tips = new Map(); let pinch = null;
  const at = (x, y) => { const r = canvas.getBoundingClientRect(); return [((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2]; };
  const span = () => { const [a, b] = [...tips.values()]; return { d: Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])), m: at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) }; };
  const orbit = (p, x, y) => ({ id: null, x, y, a: want.a, e: want.e, p, moved: true });
  canvas.addEventListener("touchstart", (e) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false }); // or the page scrolls instead
  canvas.addEventListener("wheel", (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoomTo(shot.z * Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.008), ...at(e.clientX, e.clientY)); }, { passive: false }); // a trackpad pinch arrives as Ctrl and wheel; the wheel alone still scrolls the page
  if (on.zoom) [...on.zoom.children].forEach((b, i) => (b.onclick = () => zoomTo(shot.z * (i ? 1.3 : 1 / 1.3))));
  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch" && bench.visible && tips.size < 2) { tips.set(e.pointerId, [e.clientX, e.clientY]); if (tips.size === 2) { canvas.setPointerCapture(e.pointerId); if (hold?.id) { showGhosts(null); if (hold.moved) move(parts[hold.id], V(...laid(hold.id)), LIE[hold.id] || [0, 0, 0], 300, 3); } hold = null; pinch = span(); return; } }
    if (busy || hold || e.button) return; const id = on.free() ? grab(e) : null; hold = { id, x: e.clientX, y: e.clientY, a: want.a, e: want.e, p: e.pointerId, moved: false }; canvas.setPointerCapture(e.pointerId);
    if (id) { canvas.style.cursor = "grabbing"; showGhosts(id); on.pick(id); }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (tips.has(e.pointerId)) tips.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch) { const n = span(); slip((pinch.m[0] - n.m[0]) * shot.z, (pinch.m[1] - n.m[1]) * shot.z); zoomTo((shot.z * pinch.d) / n.d, ...n.m, true); pinch = n; return; }
    if (!hold) { if (!busy && e.pointerType === "mouse") canvas.style.cursor = on.free() && grab(e) ? "grab" : ""; return; }
    if (e.pointerId !== hold.p) return; if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 6) hold.moved = true;
    if (!hold.id) { view.a = want.a = hold.a - (e.clientX - hold.x) * 0.008; view.e = want.e = Math.min(1.45, Math.max(0.12, hold.e + (e.clientY - hold.y) * 0.006)); dirty = true; return; }
    aim(e); if (hold.moved && ray.ray.intersectPlane(ground, hitAt)) { const g = parts[hold.id]; g.position.copy(hitAt); g.rotation.set(0, 0, 0); dirty = true; }
  });
  const drop = (e) => {
    if (tips.delete(e.pointerId) && pinch) { pinch = null; const [[p, [x, y]]] = tips; hold = orbit(p, x, y); return; } // the finger that stays turns the truck
    if (!hold || e.pointerId !== hold.p) return; const { id, moved } = hold; hold = null; canvas.style.cursor = ""; if (!id) return;
    let best = null, d = Math.max(64, canvas.clientWidth * 0.11);
    for (const g of ghosts.children) { const [x, y] = screen(g.position), k = Math.hypot(x - e.clientX, y - e.clientY); if (k < d) { d = k; best = g.userData.id; } }
    showGhosts(null);
    if (!moved) return on.tap(id);
    if (best && e.type === "pointerup") { if (best !== id) { const a = parts[id]; parts[id] = parts[best]; parts[best] = a; parts[id].userData.id = id; parts[best].userData.id = best; lay(id); } on.place(best, true); }
    else { move(parts[id], V(...laid(id)), LIE[id] || [0, 0, 0], 300, 3); on.miss(id); }
  };
  canvas.addEventListener("pointerup", drop); canvas.addEventListener("pointercancel", drop);

  // The strip: 132 ft is drawn shorter than life, or the finish would be out of sight.
  const LONG = 900, cars = [];
  { const clay = new T.Mesh(new T.PlaneGeometry(LONG + 1600, 130), M(CLAY, 1)); clay.rotation.x = -PI / 2; clay.position.set(LONG / 2, 0, 0); clay.receiveShadow = true; const grass = new T.Mesh(new T.PlaneGeometry(4000, 3000), M(GROUND, 1)); grass.rotation.x = -PI / 2; grass.position.set(LONG / 2, -0.3, 0); strip.add(grass, clay);
    const dash = new T.InstancedMesh(new T.BoxGeometry(14, 0.2, 1.6), M(0xf4f6fc), 64), post = new T.InstancedMesh(new T.ConeGeometry(3.4, 10, 18), M(0xffd400), 96), d = new T.Object3D(); post.castShadow = true;
    for (let i = 0; i < 64; i++) { d.position.set(-300 + i * 26, 0.05, 0); d.updateMatrix(); dash.setMatrixAt(i, d.matrix); }
    for (let i = 0; i < 96; i++) { d.position.set(-300 + Math.floor(i / 2) * 36, 5, i % 2 ? 60 : -60); d.updateMatrix(); post.setMatrixAt(i, d.matrix); } strip.add(dash, post);
    const line = (x, n) => { const g = new T.Group(); for (let i = 0; i < 26; i++) for (let j = 0; j < 2; j++) g.add(box(4.6, 0.25, 5, (i + j) % 2 ? rim : black, x + j * 4.6, 0.1, -62.5 + i * 5)); strip.add(g); if (n) for (const z of [-66, 66]) strip.add(rod(1.6, 70, rim, x, 35, z)); if (n) { const c = document.createElement("canvas"); c.width = 1024; c.height = 128; const q = c.getContext("2d"); q.fillStyle = "#ffd400"; q.fillRect(0, 0, 1024, 128); q.fillStyle = "#0a1230"; q.font = "800 92px Saira,sans-serif"; q.textAlign = "center"; q.fillText("FINISH", 512, 98); const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; const b = new T.Mesh(new T.PlaneGeometry(134, 17), new T.MeshBasicMaterial({ map: tx, side: T.DoubleSide })); b.position.set(x, 64, 0); b.rotation.y = -PI / 2; strip.add(b); } };
    line(28, false); line(LONG, true);
    strip.add(mesh(new T.CylinderGeometry(60, 60, 128, 40, 1, false), M(RUT, 1), LONG * 0.55, -55.5, 0, PI / 2)); }
  const jump = (x) => { const c = LONG * 0.55, a = (x - c) / 22; return Math.abs(a) < 1 ? (1 - a * a) * 4.4 : x > c && x < c + 110 ? Math.sin(((x - c - 22) / 88) * PI) * 15 * (x > c + 22 ? 1 : 0) : 0; };
  const puff = new T.InstancedMesh(new T.SphereGeometry(1, 10, 8), new T.MeshBasicMaterial({ color: 0xd8dcea, transparent: true, opacity: 0.55, depthWrite: false }), 40); puff.frustumCulled = false; strip.add(puff);

  function raceOn(list, tick, done) { // list: [{build, result}], the player first
    for (const c of cars.splice(0)) strip.remove(c.g);
    bench.visible = trail.visible = false; strip.visible = true; busy = true; world.fog = haze;
    list.forEach(({ build: b, result: r }, i) => { const g = truck(b); trim(g.userData.at, b); g.position.z = list.length > 1 ? (i ? -27 : 27) : 0; strip.add(g); const sag = {}; for (const f of r.faults) sag[f.part] = f; cars.push({ g, b, r, sag, at: g.userData.at, off: null, end: r.stop === null ? LONG : LONG * r.stop }); });
    const SLOW = 1.5, last = Math.max(...cars.map((c) => c.r.time)) * SLOW * 1000, puffs = [], d = new T.Object3D(); let t0 = null, prev = 0;
    const reach = (c, s) => { const k = s / c.r.time; return LONG * (k < 1 ? 0.35 * k + 0.65 * k * k : 1 + (k - 1) * 1.65); };
    const side = innerWidth < 700;
    anim.push((now) => {
      t0 ??= now + (still ? 0 : 900); const ms = now - t0, s = Math.max(0, ms / 1000 / SLOW), dt = Math.min(0.05, (now - (prev || now)) / 1000); prev = now;
      for (const c of cars) {
        const before = c.g.position.x; let x = reach(c, s);
        if (c.r.stop !== null && x > c.end) { c.hit ??= s; const q = Math.min(1, (s - c.hit) / 0.8); x = c.end + 70 * (1 - (1 - q) ** 2); } else if (x > LONG) { const q = Math.min(1, (x - LONG) / 500); x = LONG + 150 * (1 - (1 - q) ** 2); }
        const y = jump(x); c.g.position.set(x, y, c.g.position.z); const spin = (x - before) / 5.5; for (const w of WHEELS) if (c.at[w] !== c.off) c.at[w].rotation.z -= spin * (w === "fl" || w === "rl" ? -1 : 1); c.g.getObjectByName("spur").rotation.z -= spin * 2; c.at.pinion.rotation.z += spin * 5;
        let pitch = (jump(x + 4) - jump(x - 4)) / 16, roll = 0;
        const front = c.sag.front, rear = c.sag.rear, landed = x > LONG * 0.55 + 110;
        if (front && (landed || /loose/.test(front.text))) pitch -= 0.06 + 0.03 * Math.sin(now / 45); if (rear && (landed || /loose/.test(rear.text))) pitch += 0.06 + 0.03 * Math.sin(now / 50);
        if (c.hit !== undefined) { const f = c.r.faults[0]; if (WHEELS.includes(f.part)) { if (!c.off) { c.off = c.at[f.part]; strip.attach(c.off); c.v = V(150, 70, f.part.endsWith("r") ? 9 : -9); } roll = (f.part.endsWith("r") ? 1 : -1) * 0.11; pitch += f.part[0] === "f" ? -0.09 : 0.09; } }
        if (c.off) { c.v.y -= 260 * dt; c.off.position.addScaledVector(c.v, dt); if (c.off.position.y < 5.5) { c.off.position.y = 5.5; c.v.y = Math.abs(c.v.y) * 0.55; c.v.x *= 0.985; } c.off.rotateZ(-c.v.x * dt * 0.18); }
        c.g.rotation.set(roll, 0, pitch);
        const hot = c.r.faults.some((f) => f.part === "pinion" && !/short/.test(f.text)); if (hot && s > 0.8 && Math.random() < 0.5) puffs.push({ p: V(x - 6, y + 14, c.g.position.z), v: V(-8, 16, 0), k: 0 });
      }
      if (puffs.length > 40) puffs.splice(0, puffs.length - 40); for (let i = 0; i < 40; i++) { const p = puffs[i]; if (p) { p.k += dt; p.p.addScaledVector(p.v, dt); d.position.copy(p.p); d.scale.setScalar(Math.max(0.001, 2 + p.k * 5 - Math.max(0, p.k - 1) * 12)); } else d.scale.setScalar(0.001); d.updateMatrix(); puff.setMatrixAt(i, d.matrix); } puff.instanceMatrix.needsUpdate = true;
      const me = cars[0].g.position, mid = cars.length > 1 ? (me.x * 2 + Math.max(me.x - 90, Math.min(me.x + 90, cars[1].g.position.x))) / 3 : me.x;
      cam.position.set(mid + (side ? 62 : 46), side ? 62 : 42, side ? 190 : 128); cam.lookAt(mid + (side ? 4 : 14), 12, 0); sun.position.set(mid - 30, 90, 50); sun.target.position.set(mid, 0, 0); dirty = true;
      tick(s, cars.map((c) => Math.min(1, c.g.position.x / LONG)));
      if (ms < last + 1500) return true; busy = false; done(); return false;
    });
  }
  // The trail: the truck drives itself, `steer` gives where it should be from -1 (left) to 1 (right).
  const trail = new T.Group(); trail.visible = false; world.add(trail);
  { const end = TRAIL + 1500, flat = (w, d, mat, y) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), mat); m.rotation.x = -PI / 2; m.position.set(end / 2 - 500, y, 0); m.receiveShadow = true; trail.add(m); }; flat(end + 2000, 3000, M(GROUND, 1), -0.3); flat(end, 2 * DRIVE.half + 28, M(CLAY, 1), 0);
    const n = Math.floor(end / 60), post = new T.InstancedMesh(new T.ConeGeometry(3, 9, 14), M(0xffd400), 2 * n), rut = new T.InstancedMesh(new T.BoxGeometry(26, 0.15, 1.2), M(RUT, 1), 2 * n), d = new T.Object3D(); post.frustumCulled = rut.frustumCulled = false;
    for (let i = 0; i < 2 * n; i++) { d.position.set(Math.floor(i / 2) * 60 - 400, 4.5, (i % 2 ? 1 : -1) * (DRIVE.half + 15)); d.updateMatrix(); post.setMatrixAt(i, d.matrix); d.position.set(Math.floor(i / 2) * 60 - 380 + (i % 2) * 30, 0.05, (i % 2 ? 1 : -1) * 12); d.updateMatrix(); rut.setMatrixAt(i, d.matrix); } trail.add(post, rut); }
  const stone = new T.MeshStandardMaterial({ color: 0xa3abba, roughness: 1, flatShading: true }), load = new T.Group(); trail.add(load);
  const ITEM = {
    bolt: () => { const g = part("bolt", 1); g.scale.setScalar(1.05); return g; },
    spring: () => part("spring", 2),
    gear: () => { const g = group(part("gear", 3)); g.children[0].position.y = 6.4; g.scale.setScalar(1.15); return g; },
    crate: () => { const g = part("crate", 3); g.scale.setScalar(1.2); return g; },
    rock: () => { const m = mesh(new T.SphereGeometry(8, 6, 5), stone, 0, 2, 0, 0.3, Math.random() * 6, 0.2); m.scale.y = 0.75; return group(m); },
  };
  // A fuel cell leaves only water: drops and mist behind the truck.
  const mist = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({ color: 0xe6f4ff, transparent: true, opacity: 0.6, depthWrite: false }), 26), drop1 = new T.Object3D(); mist.frustumCulled = mist.visible = false; trail.add(mist);
  const breathe = (time, x, y, z, speed) => { for (let i = 0; i < 26; i++) { const k = (time * 1.5 + i / 26) % 1, side = ((i * 7) % 13) / 6 - 1; drop1.position.set(x - 25 - k * speed * 0.3, y + 4 + Math.sin(k * 2.6) * (3 + (i % 4) * 1.6), z + side * (1.5 + k * 8)); drop1.scale.setScalar(Math.max(0.001, (0.7 + (i % 3) * 0.35) * (1 - k) * Math.min(1, k * 8) * 2)); drop1.updateMatrix(); mist.setMatrixAt(i, drop1.matrix); } mist.instanceMatrix.needsUpdate = true; };
  let sharp = true; const ease01 = (k) => k * k * (3 - 2 * k);
  function drive(b, result, items, steer, tick, done) {
    for (const o of [...load.children]) load.remove(o);
    bench.visible = strip.visible = false; trail.visible = true; busy = true; world.fog = haze;
    const g = truck(b), at = g.userData.at; trim(at, b); load.add(g); out = () => trim(at, b); for (const id of ["motor", "pinion", "battery", "rshock", "fshock"]) at[id].visible = false; // the body hides these
    g.traverse((m) => { if (metals.includes(m.material)) m.castShadow = false; }); // tires and body make the shadow
    const can = perks(b.up, b.cell), put = (a) => a.map((i) => { const o = ITEM[i.kind](); o.position.set(i.x, 0, i.z); load.add(o); return { ...i, o }; }); let list = put(items), got = [], goal = Infinity, quick = 1, crash = false, prev = null, time = 0, x = 0, z = 0, vz = 0, pace = 0, look = 0, smash = can.smash, beat = 0, beats = 0, slow = 0, hop = 0, off = null, v = null, ended = 0;
    mist.visible = !!b.cell && !still; const last = can.seconds * (result.stop ?? 1), fault = result.faults[0];
    // An extra stretch: the same truck rolls on over new ground, which ends after its last rock or at the first rock the bumpers can't take.
    const more = (next, faster, take) => { for (const i of list) load.remove(i.o); x %= 60; list = put(next); got = []; goal = Math.max(...next.map((i) => i.x)) + 30; quick = faster; smash = take; prev = null; time = ended = pace = slow = hop = beat = beats = 0; crash = false; busy = true; anim.push(step); };
    for (const i of list) i.o.visible = true; gl.compile(world, cam); // ready every material now, so nothing stutters when a piece first shows up
    const step = (now) => {
      const real = (now - (prev ?? now)) / 1000, dt = Math.min(0.1, real), ease = (k) => 1 - Math.exp(-k * dt); prev = now; time += dt;
      // A phone that can't keep up gets a slightly softer picture instead of a jerky one.
      if (time > 0.5 && real < 0.25) { beat += real; if (++beats === 24) { const res = gl.getPixelRatio(); if (beat / beats > 0.021 && res > 1.3) { gl.setPixelRatio(Math.max(1.3, res - 0.35)); sharp = false; } beat = beats = 0; } }
      slow = Math.max(0, slow - dt); hop = Math.max(0, hop - dt);
      const extra = goal < Infinity, over = extra ? crash || x >= goal : time >= last; if (over) ended += dt;
      pace += ((slow ? 0.45 : 1) - pace) * ease(slow ? 14 : 5); const speed = (extra ? can.rush * quick : can.speed) * pace * Math.max(0, 1 - ended / 0.9), want = over ? z : steer() * (DRIVE.half - 4);
      x += speed * dt; [z, vz] = swerve(z, vz, want, can.turn, dt * Math.min(1, speed / 60)); look += (z - look) * ease(7);
      g.position.set(x, Math.sin((hop / 0.4) * PI) * 6, z); for (const w of WHEELS) if (at[w] !== off) at[w].rotation.z -= ((speed * dt) / 5.5) * (w === "fl" || w === "rl" ? -1 : 1);
      if (over && !extra && result.stop !== null && WHEELS.includes(fault.part) && !off) { off = at[fault.part]; load.attach(off); v = V(speed + 60, 60, fault.part.endsWith("r") ? 30 : -30); }
      if (off) { v.y -= 240 * dt; off.position.addScaledVector(v, dt); if (off.position.y < 5.5) { off.position.y = 5.5; v.y = Math.abs(v.y) * 0.5; } v.x *= 1 - dt; off.rotateZ(-v.x * dt * 0.18); }
      g.rotation.set(off ? (fault.part.endsWith("r") ? 0.11 : -0.11) : vz * 0.0009, -vz * 0.0026, hop ? 0.1 : 0); if (crash && !still) { const k = Math.min(1, ended / 0.8); g.position.y = Math.sin(k * PI) * 13; g.rotation.x = -2 * PI * ease01(k); } // a full roll, back onto its wheels
      for (const i of list) { i.o.visible = i.x > x - 60 && i.x < x + 620 && !i.took; if (!i.o.visible) continue; if (i.fly) { i.fly.y -= 200 * dt; i.o.position.addScaledVector(i.fly, dt); i.o.rotateX(dt * 9); i.o.rotateZ(-dt * 7); continue; } if (i.kind !== "rock") i.o.rotation.y += dt * 2.6;
        if (over || Math.abs(i.x - x) > 22) continue; const side = Math.abs(i.z - z);
        if (i.kind === "rock") { if (side < 15 && !i.hit && smash > 0) { smash--; i.hit = true; i.fly = V(speed * 1.5, 75, (i.z >= z ? 1 : -1) * 95); tick(time, last, got, "smash"); } else if (side < 15 && !i.hit && extra) { i.hit = crash = true; tick(time, last, got, "crash"); break; } else if (side < 15 && !i.hit) { i.hit = true; slow = can.slow; hop = 0.4; if (can.lose) got.splice(-can.lose); tick(time, last, got, "rock"); } } else if (side < (i.kind === "crate" ? 24 : can.reach)) { i.took = true; i.o.visible = false; if (i.kind !== "crate") got.push(i.kind); tick(time, last, got, i.kind); } }
      if (mist.visible) breathe(time, x, g.position.y, z, speed);
      const side = cam.aspect < 1.15; cam.position.set(x - (side ? 128 : 100), side ? 92 : 56, look * 0.6); cam.lookAt(x + (side ? 40 : 52), 4, look * 0.45); sun.position.set(x - 30, 90, 50); sun.target.position.set(x + 20, 0, 0); dirty = true;
      tick(Math.min(time, last), last, got, null); if (ended < (extra ? 1 : 1.3)) return true; busy = false; done(got, { crash, left: smash, more }); return false;
    };
    anim.push(step);
  }
  function home() { world.fog = null; strip.visible = trail.visible = false; bench.visible = true; if (!sharp) { sharp = true; gl.setPixelRatio(Math.min(2, devicePixelRatio)); } sun.position.set(-30, 90, 50); sun.target.position.set(0, 0, 0); dirty = true; }

  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; const was = tall; tall = w / h < 1.15; if (sharp) gl.setPixelRatio(Math.min(2, devicePixelRatio)); gl.setSize(w, h, false); cam.aspect = w / h; cam.fov = tall ? 36 : 32; cam.updateProjectionMatrix(); if (was !== tall) { for (const p of PARTS) if (!build.on.includes(p.id)) lay(p.id); } on.sized(); dirty = true; };
  function frame(now) {
    loop = requestAnimationFrame(frame);
    if (anim.length) { const run = anim; anim = []; anim = [...run.filter((f) => f(now)), ...anim]; }
    if (bench.visible) { let d = Math.abs(want.a - view.a) + Math.abs(want.e - view.e) + Math.abs(want.r - view.r) / 50 + want.t.distanceTo(view.t) / 20 + Math.abs(shot.z - zoomed) + shot.p.distanceTo(panned) / 20; if (d > 0.002) { zoomed += (shot.z - zoomed) * 0.16; panned.lerp(shot.p, 0.16); for (const k of ["a", "e", "r"]) view[k] += (want[k] - view[k]) * 0.13; view.t.lerp(want.t, 0.13); dirty = true; }
      if (dirty) { const r = view.r * zoomed, c = Math.cos(view.e) * r, t = view.t.clone().add(panned); cam.position.set(t.x + Math.sin(view.a) * c, t.y + Math.sin(view.e) * r, t.z + Math.cos(view.a) * c); cam.lookAt(t); } }
    if (dirty) { dirty = false; if (tidy) for (const id in parts) if (id !== "body" || !tidy(id)) parts[id].visible = tidy(id); gl.render(world, cam); }
  }
  const api = {
    load(b) { mine = build = b; lifted = false; driver.visible = false; setPinion(); for (const id in OWN) remake(id); remake("battery"); for (const p of PARTS) b.on.includes(p.id) ? seat(p.id) : lay(p.id); api.dress(); dirty = true; },
    tidy(shown) { tidy = shown; dirty = true; }, // for swipe.html: shows only the parts that `shown(id)` allows
    dress() { trim(parts, build); dirty = true; },
    suit(design) { suit = design; remake("body"); if (build.on.includes("body") && !lifted) seat("body"); api.dress(); }, // your own design, or null for the standard body
    power() { remake("battery"); if (build.on.includes("battery")) seat("battery"); dirty = true; },
    pinion() { setPinion(); if (build.on.includes("pinion")) slide(build.mesh); dirty = true; },
    upgrade(k) { const ids = Object.keys(OWN).filter((i) => OWN[i] === k); ids.forEach(remake); api.dress(); for (const i of ids) if (build.on.includes(i)) seat(i); burst(ids, ["#a3abc0", "#ffffff", "#ff5b6b", "#c9b8ff"][build.up[k]]); },
    crown(on, show) { if (king === on) return; king = on; trim(parts, build); out?.(); dirty = true; if (show) burst(["body"], "#ffd400"); },
    hat() { trim(parts, build); burst(["body"], "#ffd400"); }, // a topper lands on the roof
    photo(w, h) { // the truck from its best side, for the picture to share
      const was = gl.getPixelRatio(), c = document.createElement("canvas"); c.width = w; c.height = h; gl.setPixelRatio(1); gl.setSize(w, h, false); cam.aspect = w / h; cam.fov = 32; cam.updateProjectionMatrix();
      spark.visible = false; cam.position.set(62, 34, 72); cam.lookAt(1, 9.5, 0); gl.render(world, cam); c.getContext("2d").drawImage(canvas, 0, 0); gl.setPixelRatio(was); size(); return c; },
    slide, whole, near, focus, home, race: raceOn, drive,
    place(id, done) { busy = true; const g = parts[id], flip = id === "fl" || id === "rl"; move(g, HOME[id], [0, flip ? PI : 0, 0], 420, g.position.y > 6 ? 0 : 12, () => { seat(id); busy = false; done(); }); },
    lift(up) { if (up === lifted) return; lifted = up; if (build.on.includes("body")) move(parts.body, up ? V(...laid("body")) : HOME.body, [0, 0, 0], 420, 14); },
    tool(id, turn) { driver.visible = !!id; if (id) { const [p, n] = TOOL[id]; driver.position.copy(p); driver.quaternion.setFromUnitVectors(V(0, 1, 0), n); driver.rotateY(-(turn || 0) * 0.16); } dirty = true; },
    spot(id) { return screen(build.on.includes(id) ? HOME[id] : parts[id].position); }, goal: (id) => screen(HOME[id]), get busy() { return busy || anim.length > 0; },
  };
  size(); new ResizeObserver(size).observe(canvas); loop = requestAnimationFrame(frame);
  document.addEventListener("visibilitychange", () => { cancelAnimationFrame(loop); if (!document.hidden) { dirty = true; loop = requestAnimationFrame(frame); } });
  document.fonts?.ready.then(() => api.dress());
  return api;
}
