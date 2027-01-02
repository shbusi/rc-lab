// The 3D factory of factory.html: five stations and a test bench in a U, with the trucks moving through. Units are the game's centimeters.
import * as T from "./lib/three.js";
import { loadKit, studio, chassis, axle, shocks, motor, part, wheel, body, HOME, M, V, COLORS } from "./build-scene.js";
const AT = [[-68, -44], [0, -44], [68, -44], [68, 44], [0, 44], [-68, 44]], side = (i) => (i < 3 ? -1 : 1); // the rack stands outside the U, the crew inside it
// Everything in a group as one mesh with colors in its corners: a whole truck is then six draws, not sixty.
const flat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.05 });
function bake(group) {
  const pos = [], nor = [], col = [], v = V(0, 0, 0), m = new T.Matrix4(), n = new T.Matrix3(); group.updateMatrixWorld(true);
  const add = (geo, matrix, color) => { const p = geo.attributes.position, q = geo.attributes.normal, ix = geo.index, c = ix ? ix.count : p.count; n.getNormalMatrix(matrix); for (let i = 0; i < c; i++) { const k = ix ? ix.getX(i) : i; v.fromBufferAttribute(p, k).applyMatrix4(matrix); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(q, k).applyMatrix3(n).normalize(); nor.push(v.x, v.y, v.z); col.push(color.r, color.g, color.b); } };
  group.traverse((o) => { if (!o.isMesh || o.material.transparent || !o.visible) return; const c = o.material.color; if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); add(o.geometry, m.premultiply(o.matrixWorld), c); } else add(o.geometry, o.matrixWorld, c); });
  const g = new T.BufferGeometry(); for (const [k, l] of [["position", pos], ["normal", nor], ["color", col]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(l), 3)); return g;
}
// Trucks are tiny here, and there are many: a plain tire will do.
const tire = () => { const m = new T.Mesh(new T.LatheGeometry([[3, -2.7], [4.6, -2.9], [5.5, -2.2], [5.7, 0], [5.5, 2.2], [4.6, 2.9], [3, 2.7]].map(([r, y]) => new T.Vector2(r, y)), 24), M(0x1a1d26, 0.95)); m.rotation.x = Math.PI / 2; return m; };
const put = (...l) => { const g = new T.Group(); for (const [o, at, turn] of l) { o.position.copy(HOME[at]); if (turn) o.rotation.y = Math.PI; g.add(o); } return g; };

export async function open(canvas, { color = 0, tap, moved }) {
  await loadKit();
  const gl = new T.WebGLRenderer({ canvas, antialias: true }); gl.shadowMap.enabled = true; gl.toneMapping = T.NoToneMapping; studio(gl);
  const world = new T.Scene(); world.background = new T.Color(0x0b3bd9); const cam = new T.PerspectiveCamera(30, 1, 10, 2000), sun = new T.DirectionalLight(0xffffff, 2.4); sun.position.set(-60, 200, 90); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 130, bottom: -130, far: 500 }); sun.shadow.bias = -0.001;
  const floor = new T.Mesh(new T.PlaneGeometry(1600, 1600), M(0x0b3bd9, 1)); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; world.add(new T.HemisphereLight(0xffffff, 0x8fa4ea, 1.9), sun, floor);
  const slab = (w, h, d, c, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), c); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; world.add(m); return m; };
  const plain = M(0xdfe5f5, 0.7), hot = M(0xffd400, 0.6), rack = M(0x06206f, 0.6), pads = AT.map(([x, z], i) => { slab(62, 2, 13, rack, x, 1, z + side(i) * 31); return slab(58, 3, 38, plain, x, 1.5, z); });
  for (const [x, z, w, d] of [[-34, -44, 10, 12], [34, -44, 10, 12], [68, 0, 12, 48], [34, 44, 10, 12], [-34, 44, 10, 12]]) slab(w, 1, d, rack, x, 0.5, z);
  // Six layers: the bare chassis, then what each station adds.
  const shell = body(0); shell.userData.dress(color, ""); shell.userData.extras(0); shell.userData.topper(0); const base = chassis();
  const layers = [base, put([axle(false, 0), "rear"], [axle(true, 0), "front"]), put([shocks(0), "rshock"], [shocks(0), "fshock"]), put([motor(0), "motor"], [part("power0", 0), "battery"]), put(...["fl", "fr", "rl", "rr"].map((k) => [wheel(0, tire()), k, k === "fl" || k === "rl"])), put([shell, "body"])];
  for (const l of layers) l.traverse((o) => o.userData.gold?.(false)); const geos = layers.map(bake);
  const robot = bake(part("top9", 3)), boss = bake(part("top10", 3)), figure = (geo, size) => { const m = new T.Mesh(geo, flat); m.scale.setScalar(size); m.castShadow = true; m.visible = false; world.add(m); return m; };
  const men = AT.map(() => Array.from({ length: 11 }, () => figure(robot, 1.9))), chief = figure(boss, 2.6);
  const still = matchMedia("(prefers-reduced-motion:reduce)").matches, trucks = new Map(), spare = [];
  const truck = () => spare.pop() || (() => { const g = new T.Group(); for (const geo of geos) { const m = new T.Mesh(geo, flat); m.castShadow = true; g.add(m); } world.add(g); return g; })();
  const spot = (i, x, z) => V(AT[i][0] + x, 0, AT[i][1] + z), slot = (i, k) => spot(i, -21 + k * 14, side(i) * 31).setY(2);
  let crew = [], where = null, clock = 0, hotAt = -1;
  const figures = () => men.forEach((l, i) => l.forEach((m, k) => { const n = crew[i] || 0; m.visible = k < n; const row = Math.min(6, n), a = k % 6; m.position.set(AT[i][0] + (a - (Math.min(row, n - (k > 5 ? 6 : 0)) - 1) / 2) * 9.5, 0, AT[i][1] - side(i) * (24 + (k > 5 ? 8 : 0))); m.rotation.y = side(i) < 0 ? Math.PI / 2 : -Math.PI / 2; }));
  const render = () => gl.render(world, cam);
  const api = {
    crew(list, slow) { crew = list; figures(); if (slow !== hotAt) { hotAt = slow; pads.forEach((p, i) => (p.material = i === slow ? hot : plain)); } render(); },
    // Puts every truck where the shift says it is. `now` skips the movement.
    sync(s, dt, now) {
      const k = now || still ? 1 : 1 - Math.exp(-7 * dt), seen = new Set(), want = [];
      s.at.forEach((a, i) => { a.queue.slice(0, 4).forEach((t, q) => want.push([t, slot(i, q), 0.4, i, 0])); if (a.truck) want.push([a.truck, spot(i, 0, 0).setY(3), 1, a.done ? i + 1 : i, a.done || i > 4 ? 0 : 1 - a.left / a.full]); });
      for (const t of s.out.slice(-3)) want.push([t, V(-330, 0, 44), 1, 5, 0]);
      for (const [t, goal, size, done, part] of want) {
        seen.add(t.id); let g = trucks.get(t.id); if (!g && goal.x < -200) continue; if (!g) { g = truck(); trucks.set(t.id, g); g.visible = true; g.position.copy(goal); g.scale.setScalar(size); g.rotation.y = 0; }
        const far = g.position.distanceTo(goal), slow = goal.x < -200 ? k * 0.35 : k; g.position.lerp(goal, slow); if (far > 12 && goal.x > -200 && !now && !still) g.position.y = goal.y + Math.min(16, far * 0.3); g.scale.setScalar(g.scale.x + (size - g.scale.x) * k);
        const turn = size < 1 ? Math.PI / 2 : g.position.z > 20 ? Math.PI : 0; g.rotation.y += (turn - g.rotation.y) * k;
        g.children.forEach((m, i) => { const on = i <= Math.min(done, 5), next = i === done + 1 && part > 0.35; m.visible = on || next; m.position.y = next ? (1 - part) * 26 : 0; });
      }
      for (const [id, g] of trucks) if (!seen.has(id)) { g.visible = false; trucks.delete(id); spare.push(g); }
      clock += dt; men.forEach((l, i) => l.forEach((m, n) => { const a = s.at[i]; m.position.y = m.visible && a.truck && !a.done && !still && !now ? Math.abs(Math.sin(clock * 9 + n * 1.7)) * 1.6 : 0; }));
      chief.visible = s.help !== null; if (chief.visible) { const goal = spot(s.help, 36, -side(s.help) * 21), jump = where === null || still; if (jump) chief.position.copy(goal); else chief.position.lerp(goal, k); chief.position.y = still ? 0 : Math.abs(Math.sin(clock * 7)) * 2; chief.rotation.y = s.help < 3 ? Math.PI * 0.75 : -Math.PI * 0.75; } where = s.help;
      render();
    },
    clear() { for (const [, g] of trucks) { g.visible = false; spare.push(g); } trucks.clear(); where = null; },
  };
  // The camera backs off until the whole U is in view, with room for the labels.
  const dir = V(0.05, 1.1, 1).normalize(), box = [-1, 1].flatMap((x) => [0, 22].flatMap((y) => [-82, 82].map((z) => V(x * 99, y, z)))), p = V(0, 0, 0);
  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; gl.setPixelRatio(Math.min(2, devicePixelRatio)); gl.setSize(w, h, false); cam.aspect = w / h;
    for (let r = 200; r < 1400; r += 10) { cam.position.copy(dir).multiplyScalar(r); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); if (box.every((c) => { p.copy(c).project(cam); return Math.abs(p.x) < 0.98 && p.y < (w < 600 ? 0.5 : 0.66) && p.y > -0.78; })) break; }
    moved(AT.map(([x, z], i) => { p.set(x, 0, z + side(i) * 40).project(cam); return [((p.x + 1) / 2) * w, ((1 - p.y) / 2) * h]; })); render();
  };
  const ray = new T.Raycaster(), mouse = new T.Vector2();
  canvas.addEventListener("click", (e) => { const r = canvas.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); ray.setFromCamera(mouse, cam); const hit = ray.intersectObject(floor)[0]?.point; if (!hit) return; const i = AT.findIndex(([x, z]) => Math.abs(hit.x - x) < 34 && Math.abs(hit.z - z) < 40); if (i >= 0) tap(i); });
  new ResizeObserver(size).observe(canvas); size(); return api;
}
