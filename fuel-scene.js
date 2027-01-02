// The open truck on fuels.html. Parts that aren't fitted yet hang above their place. Units are the game's: centimeters at 1/10 scale.
import * as T from "./lib/three.js";
import { loadKit, studio, chassis, axle, shocks, motor, part, wheel, body, HOME, M, V, COLORS } from "./build-scene.js";
// Where each part sits, and which material grade colors it. The engine and the motor share a mount, so their gear meets the same spur.
const SPOT = {
  motor: [-4.12, 7.4, 0.9], esc: [1.4, 5.2, -6.4], battery: [6.2, 6.3, 0.6],
  nengine: [-4.12, 7.4, 0.9, 2], gengine: [-4.12, 7.4, 0.9, 1], clutch: [-4.12, 7.4, 5.4], nfilter: [-1.1, 10.2, 0.9], gfilter: [-1.1, 10.2, 0.9], npipe: [3, 8.6, -5.6], gpipe: [3, 8.6, -5.6], servo: [-0.4, 5.4, 0.6], ntank: [6.4, 6.3, 0.6], gtank: [5.9, 6.3, 0.6], radio: [1.6, 5.2, -6.4],
  h2tanks: [6.2, 6.3, 0.6], h2cell: [6.2, 6.3, 0.6], h2pack: [8, 5, -5.9],
};
const LIFT = { battery: 9, h2tanks: 9, h2cell: 13, ntank: 9, gtank: 9, nfilter: 15, gfilter: 15, clutch: 6, servo: 4, esc: 8, radio: 8, h2pack: 9 }, lift = (id) => V(0, LIFT[id] ?? 11, ["npipe", "gpipe", "esc", "radio", "h2pack"].includes(id) ? -5 : id === "clutch" ? 7 : 0);
export async function open(canvas, tap) {
  await loadKit("models/fuel-parts.glb?v=1");
  const gl = new T.WebGLRenderer({ canvas, antialias: true }); gl.shadowMap.enabled = true; gl.toneMapping = T.NoToneMapping; studio(gl);
  const world = new T.Scene(); world.background = new T.Color(0x0b3bd9); const cam = new T.PerspectiveCamera(30, 1, 1, 1000), sun = new T.DirectionalLight(0xffffff, 2.6); sun.position.set(-30, 90, 50); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, far: 220 }); sun.shadow.bias = -0.0006;
  const floor = new T.Mesh(new T.PlaneGeometry(600, 600), M(0x0b3bd9, 1)); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; world.add(new T.HemisphereLight(0xffffff, 0x8fa4ea, 1.9), sun, floor);
  const base = chassis(); base.children[4].visible = false; world.add(base); // the chassis' own electronics box: here it is a part
  for (const [id, make] of [["rear", () => axle(false, 1)], ["front", () => axle(true, 1)], ["rshock", () => shocks(1)], ["fshock", () => shocks(1)], ["fl", () => wheel(1)], ["fr", () => wheel(1)], ["rl", () => wheel(1)], ["rr", () => wheel(1)]]) { const g = make(); g.position.copy(HOME[id]); if (id === "fl" || id === "rl") g.rotation.y = Math.PI; world.add(g); if (g.userData.gold) g.userData.gold(false); }
  world.add(part("bumper1", 1)); const shell = body(1); shell.userData.extras(0); shell.userData.topper(0); shell.visible = false; world.add(shell);
  const still = matchMedia("(prefers-reduced-motion:reduce)").matches; let on = [], view = { a: 0.55, e: 0.62 }, covered = false, drag = null, tall = false, queued = false;
  const made = {}, build = (id) => (made[id] ??= (() => { const g = id === "motor" ? motor(1) : part(id === "battery" ? "power0" : "x_" + id, SPOT[id][3] ?? 1); g.userData.id = id; g.visible = false; world.add(g); return g; })());
  const draw = () => { if (!queued) { queued = true; requestAnimationFrame(step); } };
  let last = 0;
  function step(now) {
    queued = false; const dt = Math.min(0.05, (now - last) / 1000); last = now; let busy = false; const k = still ? 1 : 1 - Math.exp(-9 * dt);
    for (const p of on) { const d = p.goal.clone().sub(p.g.position); if (d.length() > 0.02) { p.g.position.addScaledVector(d, k); busy = true; } else p.g.position.copy(p.goal); if (p.pop > 0) { p.pop = still ? 0 : Math.max(0, p.pop - dt * 2.2); p.g.scale.setScalar(1 + 0.22 * Math.sin(p.pop * Math.PI)); busy = true; } }
    const top = covered ? 0 : 30, d = top - shell.userData.up; if (shell.visible || covered) { shell.visible = true; shell.userData.up = Math.abs(d) < 0.05 ? top : shell.userData.up + d * k; shell.position.copy(HOME.body); shell.position.y += shell.userData.up; if (Math.abs(d) >= 0.05) busy = true; else if (!covered) shell.visible = false; }
    const r = (tall ? 86 : 90) * (covered ? 1.05 : 1), c = Math.cos(view.e) * r; cam.position.set(Math.sin(view.a) * c, 9 + Math.sin(view.e) * r, Math.cos(view.a) * c); cam.lookAt(0, tall ? 6.5 : 9, 0); gl.render(world, cam); if (busy) draw();
  }
  shell.userData.up = 30;
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; gl.setPixelRatio(Math.min(2, devicePixelRatio)); gl.setSize(w, h, false); cam.aspect = w / h; tall = w / h < 1.25; cam.fov = tall ? 38 : 30; cam.updateProjectionMatrix(); draw(); };
  const ray = new T.Raycaster(), mouse = new T.Vector2(), top = (o) => { while (o && !o.userData.id) o = o.parent; return o?.userData.id; };
  // Drag sideways to look around; a tap picks a part. Dragging up or down still scrolls the page.
  canvas.addEventListener("pointerdown", (e) => { if (e.button) return; drag = { x: e.clientX, y: e.clientY, a: view.a, e: view.e, moved: false }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => { if (!drag) return; const x = e.clientX - drag.x, y = e.clientY - drag.y; if (Math.hypot(x, y) > 6) drag.moved = true; if (drag.moved) { view.a = drag.a - x * 0.009; if (e.pointerType === "mouse") view.e = Math.min(1.4, Math.max(0.15, drag.e + y * 0.006)); draw(); } });
  canvas.addEventListener("pointercancel", () => (drag = null));
  canvas.addEventListener("pointerup", (e) => { const d = drag; drag = null; if (!d || d.moved || covered) return; const r = canvas.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); ray.setFromCamera(mouse, cam); const hit = ray.intersectObjects(on.map((p) => p.g), true)[0]; if (hit) tap(top(hit.object)); });
  new ResizeObserver(size).observe(canvas); size();
  const goal = (id, fitted) => { const v = V(...SPOT[id].slice(0, 3)); return fitted ? v : v.add(lift(id)); };
  return {
    show(ids, fitted, color, name) { for (const p of on) p.g.visible = false; on = ids.map((id) => { const g = build(id), fit = fitted.includes(id); g.visible = true; g.scale.setScalar(1); g.position.copy(goal(id, fit)); return { id, g, goal: goal(id, fit), pop: 0 }; }); shell.userData.dress(color, name); draw(); },
    fit(id, fitted) { const p = on.find((x) => x.id === id); p.goal = goal(id, fitted); draw(); },
    pop(id) { const p = on.find((x) => x.id === id); p.pop = 1; draw(); },
    cover(yes) { covered = yes; draw(); }, redraw: draw, turn(a, e) { Object.assign(view, { a, e }); draw(); },
  };
}
