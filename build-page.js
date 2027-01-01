// The steps of the build bench: pick a part, tighten it, set the gears, paint the body, race.
import { scene, COLORS } from "./build-scene.js";
const { PARTS, PART, PINIONS, SNUG, FEET, fresh, missing, grip, fit, race, ahead, cleanName, encode, decode } = Build;
const $ = (i) => document.getElementById(i), panel = $("panel"), KEY = "rc-build", COLOR_NAMES = ["Yellow", "Red", "Orange", "Teal", "White", "Purple"];
const HOUSE = decode("1_SHOP-TRUCK_4_17_58_66.74.62.78.66.72.80");
let b = fresh(), best = null, step = "bench", bench, rival = null;

try {
  const o = JSON.parse(localStorage.getItem(KEY)), f = fresh();
  if (o && o.b) b = { name: cleanName(o.b.name || ""), color: COLORS[o.b.color] ? +o.b.color : 0, pinion: PINIONS.includes(o.b.pinion) ? o.b.pinion : f.pinion, mesh: o.b.mesh >= 0 && o.b.mesh <= 100 ? +o.b.mesh : f.mesh, turns: Object.fromEntries(Build.TURNS.filter((t) => o.b.turns?.[t] >= 0 && o.b.turns[t] <= 120).map((t) => [t, +o.b.turns[t]])), on: [] };
  for (const p of PARTS) if (o?.b?.on?.includes(p.id) && !missing(b, p.id).length) b.on.push(p.id);
  if (o?.best > 0) best = o.best;
} catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ b, best })); } catch {} };
const fromLink = () => decode(new URLSearchParams(location.hash.slice(1)).get("r"));
rival = fromLink();

// Sounds are made on the spot, so there is nothing to download.
let audio = null, quiet = false;
const beep = (f, ms, type = "square", vol = 0.05, to = f) => {
  if (quiet) return;
  try { audio ??= new AudioContext(); audio.resume(); const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + ms / 1000); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + ms / 1000); } catch {}
};
const snap = () => { beep(190, 90, "triangle", 0.25, 70); navigator.vibrate?.(15); };
$("mute").onclick = () => { quiet = !quiet; $("mute").setAttribute("aria-pressed", quiet); };

const esc = (s) => s.replace(/[&<>"]/g, (c) => "&#" + c.charCodeAt(0) + ";"); // names are A-Z, 0-9 and spaces already
const sec = (t) => t.toFixed(3) + " s", feet = (r) => Math.round(FEET * r.stop) + " ft", score = (r) => (r.stop === null ? sec(r.time) : `stopped at ${feet(r)}`);
const low = (id) => PART[id].name.toLowerCase(), list = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a.at(-1));
const called = (x, none) => x.name || none;
// Shows a step and moves the keyboard and screen reader to its heading.
function show(name, html, quietly) { step = name; panel.innerHTML = html; const h = panel.querySelector("h2"); if (h && !quietly) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }

function home(note, quietly) {
  bench.tool(null); bench.whole();
  const left = PARTS.length - b.on.length; if (!left) return ready();
  const intro = rival && !b.on.length ? `${esc(called(rival, "Your friend"))} ${race(rival).stop === null ? "ran " + sec(race(rival).time) : score(race(rival))}. Build one to beat it.` : "Drag a part onto the truck, or tap it.";
  show("bench", `<h2>${left === PARTS.length ? intro : left === 1 ? "Only the body left" : left + " parts to go"}</h2><p role="status" id="note">${note || (left === PARTS.length ? "The arms go on before the shocks and wheels. Drag the bench to look around." : "Drag a part onto the truck, or tap it.")}</p>
<div class="row parts">${PARTS.filter((p) => !b.on.includes(p.id)).map((p) => `<button type="button" data-part="${p.id}"${missing(b, p.id).length ? ' class="wait"' : ""}>${p.name}</button>`).join("")}</div>${b.on.length ? '<p style="margin:12px 0 0"><button type="button" class="plain" id="over">Start over</button></p>' : ""}`, quietly);
  panel.querySelectorAll("[data-part]").forEach((x) => (x.onclick = () => put(x.dataset.part)));
  if ($("over")) $("over").onclick = restart;
}
const note = (t) => { if ($("note")) $("note").textContent = t; };
function restart() { if ($("over").dataset.sure !== "1") { $("over").dataset.sure = "1"; $("over").textContent = "Take everything off?"; return; } b = fresh(); save(); bench.home(); bench.load(b); home(); }

function put(id) {
  if (bench.busy || step !== "bench") return;
  const m = missing(b, id);
  if (m.length) { beep(120, 120, "square", 0.04); return note(id === "body" ? `The body goes on last. ${m.length} parts still to fit.` : `Fit the ${list(m.map(low))} first.`); }
  step = "moving"; inView(); b.on.push(id); bench.place(id, () => { snap(); save(); job(id); });
}
// On a phone the buttons can push the bench out of sight: bring it back before something happens there.
const inView = () => { if ($("game").getBoundingClientRect().top < 0) $("game").scrollIntoView(); };
function job(id, fixing) { inView(); if (id === "pinion") return gears(fixing); if (PART[id].turn) return tighten(id, fixing); if (id === "body") return paint(true); home(`${PART[id].name} on.`); }
const finish = (id, fixing) => { save(); if (fixing) { bench.lift(false); ready(`${PART[id].name} fixed.`); } else home(`${PART[id].name} on.`); };

const WORD = { loose: "Loose", snug: "Snug", tight: "Too tight" };
const ASK = { rear: "Tighten the rear arm screws", front: "Tighten the front arm screws", motor: "Tighten the motor screws" };
function tighten(id, fixing) {
  const t = PART[id].turn; let v = 0, run = null, last = 0, click = 0;
  bench.focus(t); bench.tool(t, 0);
  show("turn", `<h2>${ASK[t] || `Tighten the ${low(t)} nut`}</h2><p role="status" id="note">Hold the button, and let go in the white.</p>
<div class="gauge" aria-hidden="true"><b>Snug</b><i></i></div><div class="row"><button type="button" class="go" id="hold">Hold to tighten</button><span class="row" id="after"></span></div>`);
  const needle = panel.querySelector(".gauge i"), draw = () => { needle.style.left = `calc(${(v / 120) * 100}% - 3px)`; bench.tool(t, v); };
  const tick = (now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; v = Math.min(120, v + (26 + v * 0.55) * dt); if (v - click > 5) { click = v; beep(500 + v * 7, 25, "square", 0.035); navigator.vibrate?.(4); } draw(); run = v < 120 ? requestAnimationFrame(tick) : (stop(), null); };
  const start = () => { if (run || $("hold").disabled) return; $("after").innerHTML = ""; last = performance.now(); run = requestAnimationFrame(tick); };
  const stop = () => {
    if (run === null) return; cancelAnimationFrame(run); run = null; const g = grip(v); b.turns[t] = Math.round(v);
    if (g === "snug") { beep(660, 90, "triangle", 0.15); setTimeout(() => beep(990, 140, "triangle", 0.15), 80); $("hold").disabled = true; note("Snug."); setTimeout(() => finish(id, fixing), 450); return; }
    if (g === "tight") beep(160, 260, "sawtooth", 0.07, 60);
    note(g === "loose" ? "Loose. Hold again to add a bit more, or leave it and see what happens." : "Too tight. Back it out and go again, or leave it and see what happens.");
    $("hold").disabled = g === "tight";
    $("after").innerHTML = `${g === "tight" ? '<button type="button" id="redo">Back it out</button>' : ""}<button type="button" class="plain" id="keep">Leave it ${g === "loose" ? "loose" : "tight"}</button>`;
    if ($("redo")) { $("redo").onclick = () => { v = click = 0; draw(); $("hold").disabled = false; $("after").innerHTML = ""; note("Hold the button, and let go in the white."); $("hold").focus({ preventScroll: true }); }; $("redo").focus({ preventScroll: true }); }
    $("keep").onclick = () => finish(id, fixing);
  };
  const h = $("hold");
  h.onpointerdown = (e) => { if (e.button) return; h.setPointerCapture(e.pointerId); start(); };
  h.onpointerup = h.onpointercancel = h.onblur = stop; h.oncontextmenu = (e) => e.preventDefault();
  h.onkeydown = (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) start(); } }; h.onkeyup = (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); stop(); } };
}

const GAP = { tight: "Jammed together. Give them some room.", right: "About the thickness of paper. That's right.", loose: "Too wide. They'll skip under power." };
function gears(fixing) {
  bench.focus("motor"); bench.tool(null);
  show("gears", `<h2>Set the gears</h2><div class="cols"><fieldset><legend>Pinion teeth</legend><div class="row teeth">${PINIONS.map((p) => `<button type="button" data-p="${p}">${p}</button>`).join("")}</div><p style="margin:8px 0 0">More teeth, more top speed and more heat.</p></fieldset>
<div><label for="gap">Slide the motor to set the gap</label><input type="range" id="gap" min="0" max="100" aria-describedby="note"><p role="status" id="note"></p></div></div><p style="margin:12px 0 0"><button type="button" class="go" id="set">Next: motor screws</button></p>`);
  const draw = () => { panel.querySelectorAll("[data-p]").forEach((x) => x.setAttribute("aria-pressed", +x.dataset.p === b.pinion)); note(GAP[fit(b.mesh)]); };
  $("gap").value = b.mesh; draw();
  $("gap").oninput = (e) => { const was = fit(b.mesh); b.mesh = +e.target.value; bench.slide(b.mesh); if (fit(b.mesh) !== was) beep(fit(b.mesh) === "right" ? 700 : 220, 60, "triangle", 0.12); draw(); };
  panel.querySelectorAll("[data-p]").forEach((x) => (x.onclick = () => { b.pinion = +x.dataset.p; bench.pinion(); beep(420, 40); draw(); }));
  $("set").onclick = () => { save(); tighten("pinion", fixing); };
}

function paint(first) {
  bench.near();
  show("paint", `<h2>${first ? "Make it yours" : "Name and color"}</h2><div class="cols"><div><label for="name">Name on the door</label><input type="text" id="name" maxlength="10" autocomplete="off" spellcheck="false"></div>
<fieldset><legend>Color</legend><div class="row">${COLORS.map((c, i) => `<button type="button" class="sw" data-c="${i}" aria-label="${COLOR_NAMES[i]}" style="background:${c}"></button>`).join("")}</div></fieldset></div><p style="margin:16px 0 0"><button type="button" class="go" id="done">${first ? "Finish the build" : "Done"}</button></p>`);
  const draw = () => { panel.querySelectorAll("[data-c]").forEach((x) => x.setAttribute("aria-pressed", +x.dataset.c === b.color)); bench.dress(); };
  $("name").value = b.name; draw();
  $("name").oninput = (e) => { b.name = cleanName(e.target.value); if (e.target.value.toUpperCase() !== b.name) e.target.value = b.name; draw(); };
  panel.querySelectorAll("[data-c]").forEach((x) => (x.onclick = () => { b.color = +x.dataset.c; draw(); }));
  $("done").onclick = () => { b.name = b.name.trim(); save(); if (first) count("built", "build"); ready(); };
}

function ready(said) {
  bench.home(); bench.tool(null); bench.near(); const foe = rival || HOUSE;
  show("ready", `<h2>${esc(called(b, "Your truck"))} is ready</h2><p role="status">${said ? said + " " : ""}${rival ? `You're up against ${esc(called(rival, "your friend"))}.` : "You're up against the shop truck."}${best ? ` Your best is ${sec(best)}.` : ""}</p>
<div class="row"><button type="button" class="go" id="race">Race ${esc(called(foe, "your friend"))}</button><button type="button" id="regear">Change the gears</button><button type="button" id="repaint">Name and color</button><button type="button" class="plain" id="over">Start over</button></div>`);
  $("race").onclick = go; $("regear").onclick = () => fix("pinion"); $("repaint").onclick = () => paint(false); $("over").onclick = restart;
}
function fix(part) { bench.home(); bench.lift(true); job(part, true); }

function go() {
  const foe = rival || HOUSE, mine = race(b), theirs = race(foe), clock = $("clock"); count("race", "build");
  document.body.classList.add("racing");
  show("race", `<h2>Go</h2><p>132 feet, one jump.</p>`, true); inView();
  [0, 300, 600].forEach((t, i) => setTimeout(() => beep(i === 2 ? 880 : 440, i === 2 ? 300 : 120, "square", 0.05), t));
  let hum = 0;
  const line = (x, r, s, at) => `<div><i style="background:${COLORS[x.color]}"></i>${esc(called(x, x === b ? "You" : "Friend"))} ${r.stop !== null && at >= r.stop ? "stopped" : r.stop === null && s >= r.time ? sec(r.time) : s.toFixed(1) + " s"}</div>`;
  bench.race([{ build: b, result: mine }, { build: foe, result: theirs }], (s, at) => {
    clock.innerHTML = line(b, mine, s, at[0]) + line(foe, theirs, s, at[1]);
    if (s > hum && (mine.stop === null ? s < mine.time : at[0] < mine.stop)) { hum = s + 0.05; beep(90 + 260 * Math.min(1, s / 2.5), 110, "sawtooth", 0.02); }
  }, () => { document.body.classList.remove("racing"); result(foe, mine, theirs); });
}
function result(foe, mine, theirs) {
  const d = ahead(mine, theirs), who = esc(called(foe, "Your friend")), record = mine.stop === null && (!best || mine.time < best);
  if (record) { best = mine.time; save(); } if (d > 0) [523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, 160, "triangle", 0.15), i * 110));
  const head = mine.stop !== null ? `You stopped at ${feet(mine)}` : d > 0 ? `You won in ${sec(mine.time)}` : d === 0 ? `Dead heat at ${sec(mine.time)}` : `${who} won. You ran ${sec(mine.time)}`;
  show("result", `<h2>${head}</h2><p>${who} ${theirs.stop === null ? "ran " + sec(theirs.time) : score(theirs)}.${record ? " That's your best run yet." : ""}${mine.faults.length ? "" : " Nothing broke. Small changes to the gears can still find time."}</p>
${mine.faults.length ? `<ul class="faults">${mine.faults.map((f) => `<li><span>${f.text}</span><button type="button" data-fix="${f.part}">Fix it</button></li>`).join("")}</ul>` : ""}
<div class="row"><button type="button" class="go" id="send">Challenge a friend</button><button type="button" id="again">Race again</button><button type="button" id="back">Back to the bench</button></div><p id="said" role="status" class="said" style="margin:12px 0 0"></p><p id="link" style="margin:4px 0 0"></p>`);
  panel.querySelectorAll("[data-fix]").forEach((x) => (x.onclick = () => fix(x.dataset.fix)));
  $("again").onclick = go; $("back").onclick = () => ready();
  $("send").onclick = async () => {
    const url = `${location.origin}${location.pathname}#r=${encode(b)}`; count("link", "build");
    if (navigator.share && matchMedia("(pointer:coarse)").matches) { try { await navigator.share({ title: "Build a truck. Beat mine.", text: mine.stop === null ? `I ran ${sec(mine.time)}. Build a truck and beat it.` : "Build a truck and beat mine.", url }); return; } catch (e) { if (e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(url); $("said").textContent = "Link copied. Send it to a friend."; } catch { $("said").textContent = "Copy this link and send it to a friend:"; $("link").textContent = url; }
  };
}

try {
  bench = scene($("bench"), { free: () => step === "bench", pick: (id) => note(missing(b, id).length ? `Fit the ${id === "body" ? "other parts" : list(missing(b, id).map(low))} first.` : `Drop the ${low(id)} on the yellow shape.`), tap: put, place: put, miss: (id) => note(missing(b, id).length ? `The ${low(id)} can't go on yet.` : `Drop the ${low(id)} closer to the yellow shape.`), sized: () => { if (bench && step === "bench") bench.whole(); } });
  bench.load(b); home(null, true);
  addEventListener("hashchange", () => { rival = fromLink(); if (step === "bench") home(); else if (step === "ready" || step === "result") ready(); });
} catch (e) { console.error(e); panel.innerHTML = "<h2>The bench couldn't start</h2><p>It needs WebGL, which this browser has turned off or doesn't support. Try another browser, or turn on hardware acceleration.</p>"; }
