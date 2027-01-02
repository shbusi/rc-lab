// The body designer: choose a shape, details and paint, publish the design with a Bitcoin timestamp, and browse what others made.
import * as T from "./lib/three.js";
import { loadKit, studio, chassis, axle, shocks, motor, part, wheel, body, HOME, M } from "./build-scene.js";
const { COLORS, GROUPS, FIELDS, STARTERS, NAME, BY, MOST, VOTES, WIN, encode, decode, tidy, random, clean } = Bodies;
const $ = (i) => document.getElementById(i), KEY = "rc-design", el = (tag, text, more) => Object.assign(document.createElement(tag), { textContent: text }, more), many = (n, w) => `${n.toLocaleString("en-US")} ${w}${n === 1 ? "" : "s"}`;
let d = decode(STARTERS[0].code), base = { id: STARTERS[0].id, name: STARTERS[0].id, by: "RC Lab" }, wear = false, by = "", tab = 0, past = [];
try { const o = JSON.parse(localStorage.getItem(KEY)), x = decode(o?.code); if (x) { d = x; base = o.base && typeof o.base.id === "string" ? o.base : null; wear = !!o.wear; by = clean(o.by || "", BY); } } catch {}
const linked = decode(location.hash.slice(1)); if (linked) { d = linked; base = null; wear = false; }
// The game wears the saved code when `wear` is set.
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ code: encode(d), base, wear, by })); } catch {} };

// The stand: the whole truck, turned by dragging.
const canvas = $("stand"), still = matchMedia("(prefers-reduced-motion:reduce)").matches, view = { a: 0.62, e: 0.34 };
let gl, world, cam, now = null, drag = null, tall = false, drop = 0, last = 0, queued = false, ready = false;
const draw = () => { if (ready && !queued) { queued = true; requestAnimationFrame(step); } };
const aim = (a, e, r, y) => { const c = Math.cos(e) * r; cam.position.set(Math.sin(a) * c, y + Math.sin(e) * r, Math.cos(a) * c); cam.lookAt(0, y, 0); };
function step(t) { queued = false; const dt = Math.min(0.05, (t - last) / 1000); last = t; drop = still ? 0 : Math.max(0, drop - dt * 3.4); now.position.y = HOME.body.y + drop * drop * 9; aim(view.a, view.e, tall ? 104 : 96, tall ? 7 : 8); gl.render(world, cam); if (drop) draw(); }
const dress = (g, x) => { g.userData.extras(0); g.userData.topper(0); g.userData.dress(0, x.number ? String(x.number) : ""); return g; };
const swap = (x) => { if (now) { world.remove(now); now.userData.free(); } now = dress(body(0, x), x); now.position.copy(HOME.body); world.add(now); };
function size() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; gl.setPixelRatio(Math.min(2, devicePixelRatio)); gl.setSize(w, h, false); cam.aspect = w / h; tall = w / h < 1.3; cam.fov = tall ? 36 : 30; cam.updateProjectionMatrix(); draw(); }
async function stand() {
  await Promise.all([loadKit(), loadKit("models/body-parts.glb?v=1"), document.fonts?.load("800 40px Saira")]);
  gl = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: false }); gl.shadowMap.enabled = true; gl.toneMapping = T.NoToneMapping; studio(gl);
  world = new T.Scene(); world.background = new T.Color(0x0b3bd9); cam = new T.PerspectiveCamera(30, 1, 1, 1000); const sun = new T.DirectionalLight(0xffffff, 2.6); sun.position.set(-30, 90, 50); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, far: 220 }); sun.shadow.bias = -0.0006;
  const floor = new T.Mesh(new T.PlaneGeometry(900, 900), M(0x0b3bd9, 1)); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; world.add(new T.HemisphereLight(0xffffff, 0x8fa4ea, 1.9), sun, floor, chassis(), part("bumper0", 0));
  for (const [id, g] of [["rear", axle(false, 1)], ["front", axle(true, 1)], ["rshock", shocks(1)], ["fshock", shocks(1)], ["motor", motor(1)], ["fl", wheel(1)], ["fr", wheel(1)], ["rl", wheel(1)], ["rr", wheel(1)]]) { g.position.copy(HOME[id]); if (id === "fl" || id === "rl") g.rotation.y = Math.PI; g.userData.gold?.(false); world.add(g); }
  canvas.addEventListener("pointerdown", (e) => { if (e.button) return; drag = { x: e.clientX, y: e.clientY, a: view.a, e: view.e }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => { if (!drag) return; view.a = drag.a - (e.clientX - drag.x) * 0.009; if (e.pointerType === "mouse") view.e = Math.min(1.45, Math.max(0.08, drag.e + (e.clientY - drag.y) * 0.006)); draw(); });
  for (const k of ["pointerup", "pointercancel"]) canvas.addEventListener(k, () => (drag = null));
  ready = true; swap(d); new ResizeObserver(size).observe(canvas); size(); document.body.dataset.ready = "1"; snaps();
}
// Small pictures for the list, taken one at a time with the same camera.
const queue = []; let busy = false;
function snaps() {
  if (!ready || busy || !queue.length) return; busy = true;
  requestAnimationFrame(() => {
    const { c, x } = queue.shift();
    if (c.isConnected) {
      const keep = now, other = dress(body(0, x), x), W = 480, H = 300; world.remove(keep); other.position.copy(HOME.body); world.add(other); gl.setPixelRatio(1); gl.setSize(W, H, false); cam.aspect = W / H; cam.fov = 26; cam.updateProjectionMatrix(); aim(0.7, 0.42, 104, 8.5); gl.render(world, cam);
      c.width = W; c.height = H; c.getContext("2d").drawImage(canvas, 0, 0); world.remove(other); other.userData.free(); world.add(keep); size(); gl.setPixelRatio(Math.min(2, devicePixelRatio)); aim(view.a, view.e, tall ? 104 : 96, tall ? 7 : 8); gl.render(world, cam);
    }
    busy = false; snaps();
  });
}
const seen = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) { seen.unobserve(e.target); queue.push({ c: e.target, x: decode(e.target.dataset.code) }); } snaps(); }, { rootMargin: "200px" });
const picture = (code, name) => { const c = el("canvas", "", { width: 480, height: 300 }); c.dataset.code = code; c.setAttribute("role", "img"); c.setAttribute("aria-label", `${name}: ${words(decode(code))}`); seen.observe(c); return c; };
const words = (x) => `${COLORS[x.c1][0]} ${FIELDS[0].of[x.type].toLowerCase()}${x.pattern ? `, ${FIELDS.find((f) => f.id === "pattern").of[x.pattern].toLowerCase()} in ${COLORS[x.c2][0].toLowerCase()}` : ""}`;

// The choices
const change = (x, keep) => { if (!keep) { past.push({ d, base }); if (past.length > 60) past.shift(); } d = x; save(); if (ready) { swap(d); drop = 0.55; draw(); } };
const MORE = [...GROUPS.map((g) => g.name), "Publish"];
function panel(focus) {
  $("tabs").replaceChildren(...MORE.map((n, i) => { const b = el("button", n, { type: "button", onclick: () => { tab = i; panel(); } }); b.setAttribute("aria-pressed", i === tab); return b; }));
  const box = $("choices"); if (tab === GROUPS.length) return publish(box);
  box.replaceChildren(...GROUPS[tab].fields.filter((f) => d.pattern || (f.id !== "c2" && f.id !== "size")).map((f) => {
    const s = el("fieldset", ""), row = el("div", "", { className: f.colors ? "row colors" : "row" }); s.append(el("legend", f.colors ? `${f.name}: ${COLORS[d[f.id]][0]}` : f.name), row);
    row.append(...f.of.map((n, i) => { const b = el("button", f.colors ? "" : n, { type: "button", onclick: () => { if (d[f.id] === i) return; const x = { ...d, [f.id]: i }; if (f.id === "pattern" && i && !d.pattern) { x.size = 1; x.c2 = x.c1 === 4 ? 6 : 4; } change(tidy(x)); panel(`[data-k="${f.id}${i}"]`); } }); b.dataset.k = f.id + i; if (f.colors) { b.style.background = COLORS[i][1]; b.setAttribute("aria-label", n); } b.setAttribute("aria-pressed", d[f.id] === i); return b; })); return s;
  }));
  if (tab === 2) { const l = el("label", "Racing number", { htmlFor: "number" }), i = el("input", "", { id: "number", inputMode: "numeric", maxLength: 2, value: d.number || "", placeholder: "None", autocomplete: "off" }); i.oninput = () => { i.value = i.value.replace(/\D/g, ""); change({ ...d, number: +i.value || 0 }, true); }; box.append(l, i); }
  code(); if (focus) box.querySelector(focus)?.focus({ preventScroll: true });
}
const from = () => (!base ? "" : `It builds on ${base.name}${base.by ? ` by ${base.by}` : ""}, and the record says so.`);
const code = () => { $("code").textContent = encode(d); $("undo").disabled = !past.length; $("wear").textContent = wear ? "On your truck in the game" : "Put it on my truck"; $("wear").setAttribute("aria-pressed", wear); };
$("undo").onclick = () => { const p = past.pop(); if (!p) return; base = p.base; change(p.d, true); panel(); };
$("random").onclick = () => { change(random()); base = null; save(); panel(); say(""); };
const say = (t, link) => { $("say").textContent = t; if (link) $("say").append(" ", link); };
$("wear").onclick = () => { wear = !wear; save(); code(); if (wear) { count("wear", "bodies"); say("Your truck in the game wears this body now.", el("a", "Go for a drive", { href: "build.html" })); } else say("Your truck has its standard body again."); };
$("link").onclick = async () => { const url = `${location.origin}${location.pathname}#${encode(d)}`; try { await navigator.clipboard.writeText(url); say("Link copied. It opens this design."); } catch { say(url); } };

// Publishing and the list
async function ask(method = "GET", q = "", b, path = "/designs") {
  const k = b ? Fits.own() : Fits.key(), r = await fetch(path + q, { method, headers: { ...(k && { "x-player": k }), ...(b && { "content-type": "application/json" }) }, ...(b && { body: JSON.stringify(b) }) }), o = await r.json();
  if (!r.ok) throw Object.assign(Error({ name: "Pick another name. Use letters and numbers, without rude words or phone numbers.", close: `That's too close to ${o.to?.name} by ${o.to?.by}. Change at least three things besides the number.`, same: `You've already published this look as ${o.to?.name}.`, base: "The design you started from was taken back. Press Publish again to go on without it.", many: `You've reached ${MOST} designs. Take one back to add another.`, slow: "That's a lot at once. Try again in ten minutes.", blocked: "Designs from this browser aren't accepted.", full: "The list is full for now. Try again tomorrow.", spent: `You've used all ${VOTES} votes this week. Take one back to vote for this.`, net: "Your network already gave this design two votes this week.", own: "You can't vote for your own design.", won: "This one has already won a week.", gone: "This design was taken back." }[o.error] || "That didn't save. Try again."), { why: o.error }); return o;
}
function publish(box) {
  const f = el("form", ""), name = el("input", "", { id: "name", maxLength: NAME, autocomplete: "off", spellcheck: false, required: true }), who = el("input", "", { id: "by", maxLength: BY, autocomplete: "off", spellcheck: false, required: true, value: by }), out = el("p", "", { className: "said" }), go = el("button", "Publish and stamp", { className: "go" }); out.setAttribute("role", "status");
  name.oninput = () => (name.value = clean(name.value, NAME)); who.oninput = () => (who.value = by = clean(who.value, BY));
  f.append(el("p", `Everyone will see the design, both names and its receipt, and may remix it with credit to you. ${from()}`), el("label", "Name of the design", { htmlFor: "name" }), name, el("label", "Your designer name, not your real one", { htmlFor: "by" }), who, go, out, el("p", "Its fingerprint goes into Bitcoin within a day. You can take the design back later, but the fingerprint stays.", { className: "small" }));
  f.onsubmit = async (e) => {
    e.preventDefault(); go.disabled = true; out.textContent = "Publishing…"; save();
    try {
      const { added } = await ask("POST", "", { code: encode(d), name: name.value, by: who.value, base: base?.id || "" }); base = { id: added.hash, name: added.name, by: added.by }; save();
      count("publish", "bodies");
      box.replaceChildren(el("h3", `${added.name} is published`), el("p", "Save the receipt. It holds the whole design, and proves it existed when the Bitcoin block was made.", { role: "status" }), el("button", "Save receipt", { type: "button", className: "go", onclick: () => receipt(added) }), el("p", "Go on changing it and the next version will build on this one.", { className: "small" })); load(true);
    } catch (x) { out.textContent = x.message; go.disabled = false; if (x.why === "base") { base = null; save(); } }
  };
  box.replaceChildren(f); code();
}
// Body of the week
let left = VOTES; const week = (w) => `the week of ${new Date(w + "T00:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}`, tally = (n) => `${many(n, "vote")} this week`;
const votesLeft = () => ($("left").textContent = left ? `You have ${left} of ${VOTES} votes left this week.` : "You've used all your votes this week. You can still move them.");
function voting(m) { // the button and the count under a design
  const s = el("span", "", { className: "tally" }), b = el("button", "", { type: "button", className: "vote" }), note = el("span", "", { className: "note" }); note.setAttribute("role", "status");
  const draw = () => { s.textContent = m.won ? "" : tally(m.votes); b.textContent = m.voted ? "Voted" : "Vote"; b.setAttribute("aria-pressed", m.voted); b.setAttribute("aria-label", `${m.voted ? "Take back your vote for" : "Vote for"} ${m.name}`); }; draw();
  b.onclick = async () => { b.disabled = true; note.textContent = ""; try { const o = await ask(m.voted ? "DELETE" : "POST", "", { hash: m.hash }, "/votes"); m.voted = !m.voted; m.votes = o.votes; left = o.left; if (m.voted) count("vote", "bodies"); votesLeft(); draw(); } catch (x) { note.textContent = x.message; } b.disabled = false; b.focus({ preventScroll: true }); };
  return { s, b: m.mine || m.won ? null : b, note };
}
function winners({ ends, left: l, won }) {
  left = l; votesLeft(); $("ends").textContent = `Voting ends ${new Date(ends).toLocaleString("en-US", { weekday: "long", hour: "numeric", minute: "2-digit" })}, your time.`;
  const [last, ...past] = won; $("winner").hidden = !last; $("nowinner").hidden = !!last;
  if (last) { const d = last.design; $("winner").replaceChildren(...(d ? [card(d, last)] : [el("li", `The winner of ${week(last.week)} was taken back by its designer.`)])); }
  $("past").replaceChildren(...past.map((p) => { const li = el("li", ""); li.append(el("b", p.design ? p.design.name : "Taken back"), ` ${p.design ? `by ${p.design.by}, ` : ""}${week(p.week)}, ${many(p.votes, "vote")}`); if (p.design) { const a = el("a", "Open it", { href: "#" + p.design.code }); a.setAttribute("aria-label", `Open ${p.design.name}`); li.append(" ", a); } return li; })); $("pastbox").hidden = !past.length;
}
const receipt = (m) => Fits.receipt({ pack: m.name.toLowerCase().replace(/ /g, "-"), at: m.at, text: m.text });
const start = (c, b) => { change(decode(c)); base = b; save(); tab = 0; panel(); say(`You're remixing ${b.name}. Change at least three things to publish it.`); $("tool").scrollIntoView({ behavior: still ? "auto" : "smooth" }); };
function card(m, win) {
  const li = el("li", ""), t = el("div", "", { className: "what" }), r = el("div", "", { className: "row" });
  if (win) t.append(el("span", `Winner of ${week(win.week)}, with ${many(win.votes, "vote")}`, { className: "crown" })); t.append(el("b", m.name), el("span", `by ${m.by}${m.base ? `, remix of ${m.base.name ? `${m.base.name} by ${m.base.by}` : "a design since taken back"}` : ""}`));
  if (m.hash) t.append(el("span", `${m.block ? `In Bitcoin block ${m.block.toLocaleString("en-US")}` : "Waiting for Bitcoin"}${m.remixes ? `. ${m.remixes === 1 ? "1 remix" : m.remixes + " remixes"}` : ""}`));
  const v = m.hash && !win ? voting(m) : null; if (v) { if (m.won) t.append(el("span", `Body of the week, ${week(m.won)}`, { className: "crown" })); else t.append(v.s); if (v.b) r.append(v.b); }
  r.append(el("button", "Remix", { type: "button", onclick: () => start(m.code, { id: m.hash || m.name, name: m.name, by: m.by }) })); r.lastChild.setAttribute("aria-label", `Remix ${m.name}`);
  if (m.hash) { const a = el("a", "Check record", { href: win ? `records.html?week=${win.week}` : `records.html?design=${m.hash}` }); a.setAttribute("aria-label", win ? `Check the record of the vote for ${m.name}` : `Check the record of ${m.name}`); r.append(a); }
  if (m.mine && !win) r.append(el("button", "Receipt", { type: "button", onclick: () => receipt(m) }), el("button", "Take back", { type: "button", onclick: async (e) => { const b = e.target; if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Really take it back?"; return; } b.disabled = true; try { await ask("DELETE", "", { hash: m.hash }); load(true); } catch { b.disabled = false; b.textContent = "Try again"; } } }));
  li.append(picture(m.code, m.name), t, r); if (v) li.append(v.note); return li;
}
let mode = "all", next = 0;
async function load(fresh) {
  if (fresh) next = 0; $("more").hidden = true;
  try {
    const o = await ask("GET", `?${{ own: "mine=1&", top: "top=1&", all: "" }[mode]}before=${next}`); if (o.vote && fresh) winners(o.vote); if (fresh) $("list").replaceChildren(); $("list").append(...o.list.map((m) => card(m))); next = o.list.at(-1)?.id || 0; $("more").hidden = !o.more;
    $("count").textContent = mode === "top" ? (o.of ? "Most votes first. A tie goes to whoever got there first." : "No votes yet this week. Yours could be the first.") : o.of ? `${many(o.of, "design")}${mode === "own" ? " by you" : ""}, newest first.` : mode === "own" ? "Nothing published from this browser yet." : "Nobody has published one yet. Yours could be the first.";
  } catch (e) { console.error(e); $("count").textContent = "The list didn't load. Reload the page to try again."; }
}
for (const id of ["all", "top", "own"]) $(id).onclick = () => { mode = id; for (const k of ["all", "top", "own"]) $(k).setAttribute("aria-pressed", k === id); load(true); };
$("more").onclick = () => load(); $("starters").replaceChildren(...STARTERS.map((s) => card({ name: s.id, by: "RC Lab", code: s.code })));
addEventListener("hashchange", () => { const x = decode(location.hash.slice(1)); if (x) { base = null; change(x); panel(); } });
panel(); load(true); stand().catch((e) => { console.error(e); $("flat").hidden = false; });
