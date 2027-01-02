// The steps of the build bench: pick a part, tighten it, set the gears, paint the body, race.
import { scene, loadKit, star, COLORS } from "./build-scene.js";
const { CELLS, PARTS, PART, PINIONS, FEET, KINDS, EXTRAS, GRADES, UPS, TRADES, MOST, pace, stretch, total, worth, TOPPERS, GIFTS, hat, RANKS, ALL, has, open, points, rank, perks, canMake, pay, course, fresh, missing, grip, fit, race, ahead, cleanName, encode, decode } = Build;
const $ = (i) => document.getElementById(i), panel = $("panel"), KEY = "rc-build", COLOR_NAMES = ["Yellow", "Red", "Orange", "Teal", "White", "Purple"];
const HOUSE = decode("1_SHOP-TRUCK_4_17_58_66.74.62.78.66.72.80");
const mineToo = (g) => !!g && helped >= g.need; // a topper for helping owners
let b = fresh(), best = null, stash = { bolt: 0, spring: 0, gear: 0 }, owned = 0, found = 0, wk = null, pid = null, king = null, helped = 0, lead = null, step = "bench", bench, rival = null;

try {
  const o = JSON.parse(localStorage.getItem(KEY)), f = fresh();
  if (o && o.b) b = { name: cleanName(o.b.name || ""), color: COLORS[o.b.color] ? +o.b.color : 0, pinion: PINIONS.includes(o.b.pinion) ? o.b.pinion : f.pinion, mesh: o.b.mesh >= 0 && o.b.mesh <= 100 ? +o.b.mesh : f.mesh, turns: Object.fromEntries(Build.TURNS.filter((t) => o.b.turns?.[t] >= 0 && o.b.turns[t] <= 120).map((t) => [t, +o.b.turns[t]])), on: [], extras: 0, up: f.up.map((x, i) => (GRADES[o.b.up?.[i]] ? +o.b.up[i] : 0)), topper: 0, rank: 0, cell: o.b.cell === 1 ? 1 : 0 };
  for (const p of PARTS) if (o?.b?.on?.includes(p.id) && !missing(b, p.id).length) b.on.push(p.id);
  if (o?.best > 0) best = o.best;
  for (const k of KINDS) if (o?.stash?.[k] > 0) stash[k] = Math.floor(o.stash[k]);
  if (o?.owned > 0) owned = o.owned & 15;
  if (o?.found > 0) found = o.found & ALL;
  if (o?.helped > 0) helped = Math.floor(o.helped);
  if (TOPPERS[o?.b?.topper - 1] ? has(found, o.b.topper) : mineToo(hat(o?.b?.topper))) b.topper = +o.b.topper;
  if (Array.isArray(o?.wk?.got)) wk = { week: o.wk.week, run: [o.wk.got] }; else if (Array.isArray(o?.wk?.run)) wk = o.wk;
  if (/^[0-9a-f-]{36}$/.test(o?.pid)) pid = o.pid;
  if (typeof o?.king === "string") king = o.king;
  if (o?.b?.extras) b.extras = o.b.extras & owned;
} catch {}
const tallyUp = () => points(b.up, found, owned, best), save = () => { b.rank = rank(tallyUp()); try { localStorage.setItem(KEY, JSON.stringify({ b, best, stash, owned, found, wk, pid, king, helped })); } catch {} };
b.rank = rank(tallyUp());
// A body from bodies.html. It changes how your own truck looks on this screen, and nothing else: races and the board stay the same.
let draft = null; try { draft = JSON.parse(localStorage.getItem("rc-design")); } catch {} const own = Bodies.decode(draft?.code); let worn = !!(own && draft.wear);
const wearing = async (on) => { if (on) await loadKit("models/body-parts.glb?v=1"); worn = on; bench.suit(on ? own : null); try { localStorage.setItem("rc-design", JSON.stringify({ ...draft, wear: on })); } catch {} };
const fromLink = () => decode(new URLSearchParams(location.hash.slice(1)).get("r"));
rival = fromLink();

// Small clicks are made on the spot. What you gain has a recorded sound, made with ElevenLabs.
let audio = null, quiet = false;
const beep = (f, ms, type = "square", vol = 0.05, to = f) => {
  if (quiet) return;
  try { audio ??= new AudioContext(); audio.resume(); const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + ms / 1000); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + ms / 1000); } catch {}
};
const SOUNDS = { bolt: 0.3, spring: 0.5, gear: 0.5, upgrade: 0.7, smash: 0.7, heart: 0.8 }, files = {}, clips = {}; // how loud each one plays
// Browsers keep a sound for a day: raise v when one changes.
for (const k in SOUNDS) files[k] = fetch(`sounds/${k}.mp3?v=2`).then((x) => (x.ok ? x.arrayBuffer() : null), () => null);
// Browsers allow sound only after a tap, so this runs on the button that starts something.
const tune = () => { try { audio ??= new AudioContext(); audio.resume(); for (const k in files) { const f = files[k]; delete files[k]; f.then((d) => d && audio.decodeAudioData(d)).then((c) => { if (!c) return; const x = c.getChannelData(0); let i = 0; while (i < x.length && Math.abs(x[i]) < 0.02) i++; clips[k] = { c, from: i / c.sampleRate }; }).catch(() => {}); } } catch {} };
const gain = (k, rate = 1, vol = 1) => {
  if (quiet) return; tune(); const clip = clips[k]; if (!clip) return beep({ bolt: 700, spring: 880, gear: 1175, upgrade: 1047, smash: 150, heart: 130 }[k] * rate, 120, "triangle", 0.12);
  const o = audio.createBufferSource(), g = audio.createGain(); o.buffer = clip.c; o.playbackRate.value = rate; g.gain.value = SOUNDS[k] * vol; o.connect(g).connect(audio.destination); o.start(0, clip.from);
};
// The heart beats faster and louder as more points are at stake, and the score beats with it for anyone playing without sound.
let risky = 0, beating = 0;
const heart = (points) => { risky = points; if (risky && !beating) thump(); };
const thump = () => {
  if (!risky || !document.body.classList.contains("racing")) { beating = 0; return; }
  const k = Math.min(1, risky / 360);
  if (!document.hidden) { gain("heart", 1, 0.45 + 0.55 * k); if (!matchMedia("(prefers-reduced-motion:reduce)").matches) $("clock").animate([{ transform: "scale(1)" }, { transform: `scale(${1.04 + 0.06 * k})` }, { transform: "scale(1)" }], 260); }
  beating = setTimeout(thump, 60000 / (72 + 88 * k));
};
let hits = 0; // rocks knocked away: the pitch changes each time, so no two in a row sound the same
const CLIMB = [0.66, 0.74, 0.88, 0.99, 1.11]; // bolts picked up in a row climb a scale: G A C D E
const snap = () => { beep(190, 90, "triangle", 0.25, 70); navigator.vibrate?.(15); };
$("mute").onclick = () => { quiet = !quiet; $("mute").setAttribute("aria-pressed", quiet); };

const esc = (s) => s.replace(/[&<>"]/g, (c) => "&#" + c.charCodeAt(0) + ";"); // names are A-Z, 0-9 and spaces already
const sec = (t) => t.toFixed(3) + " s", feet = (r) => Math.round(FEET * r.stop) + " ft", score = (r) => (r.stop === null ? sec(r.time) : `stopped at ${feet(r)}`);
const low = (id) => PART[id].name.toLowerCase(), list = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a.at(-1));
const called = (x, none) => x.name || none;
// Shows a step and moves the keyboard and screen reader to its heading.
function show(name, html, quietly) { step = name; document.body.dataset.step = name; panel.innerHTML = html; const h = panel.querySelector("h2"); if (h && !quietly) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }

function home(note, quietly) {
  bench.tool(null); bench.whole();
  bench.home(); const left = PARTS.length - b.on.length; if (!left) return ready();
  const intro = rival && !b.on.length ? `${esc(called(rival, "Your friend"))} ${race(rival).stop === null ? "ran " + sec(race(rival).time) : score(race(rival))}. Build one to beat it.` : "Drag a part onto the truck, or tap it.";
  show("bench", `<h2>${left === PARTS.length ? intro : left === 1 ? "Only the body left" : left + " parts to go"}</h2><p role="status" id="note">${note || (left === PARTS.length ? "The arms go on before the shocks and wheels. Drag the bench to look around, or pinch to zoom." : "Drag a part onto the truck, or tap it.")}</p>
${b.on.length ? "" : '<p><button type="button" class="alt2" id="drive">Or drive the shop truck first</button></p>'}<div class="row parts">${PARTS.filter((p) => !b.on.includes(p.id)).map((p) => `<button type="button" data-part="${p.id}"${missing(b, p.id).length ? ' class="wait"' : ""}>${p.name}</button>`).join("")}</div>${b.on.length ? '<p style="margin:12px 0 0"><button type="button" class="plain" id="over">Start over</button></p>' : ""}`, quietly);
  panel.querySelectorAll("[data-part]").forEach((x) => (x.onclick = () => put(x.dataset.part)));
  if ($("over")) $("over").onclick = restart; else $("drive").onclick = collect;
}
const note = (t) => { if ($("note")) $("note").textContent = t; };
function restart() { if ($("over").dataset.sure !== "1") { $("over").dataset.sure = "1"; $("over").textContent = "Take everything off?"; return; } b = { ...fresh(), extras: b.extras, up: b.up, topper: b.topper, rank: b.rank }; save(); bench.home(); bench.load(b); home(); }

function put(id) {
  if (bench.busy || step !== "bench") return;
  const m = missing(b, id);
  if (m.length) { beep(120, 120, "square", 0.04); return note(id === "body" ? `The body goes on last. ${m.length} parts still to fit.` : `Fit the ${list(m.map(low))} first.`); }
  step = "moving"; inView(); b.on.push(id); bench.place(id, () => { snap(); save(); job(id); });
}
// On a phone the buttons can push the bench out of sight: bring it back before something happens there.
const inView = () => { if ($("game").getBoundingClientRect().top < 0) $("game").scrollIntoView(); };
function job(id, fixing) { inView(); if (id === "pinion") return gears(fixing); if (id === "battery") return power(fixing); if (PART[id].turn) return tighten(id, fixing); if (id === "body") return paint(true); home(`${PART[id].name} on.`); }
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

const CELL = ["Faster and turns quicker. Best for extra stretches.", "Slower, but brings back more. Rocks cost more time."];
function power(fixing) {
  bench.focus("battery"); bench.tool(null);
  show("power", `<h2>Battery or hydrogen?</h2><div class="cells">${CELLS.map((c, i) => `<button type="button" data-cell="${i}"><img src="img/parts/power${i}.webp" alt="" width="96" height="96"><span><b>${c.name}, ${perks(b.up, i).seconds} s drives</b><span>${CELL[i]}</span></span></button>`).join("")}</div><p style="margin:12px 0 0"><button type="button" class="go" id="set">${fixing ? "Done" : "Next"}</button></p><p class="small" style="margin:12px 0 0">A fuel cell makes electricity from hydrogen and air, and only water comes out. Races are the same with both, and you can swap any time.</p>`);
  const draw = () => panel.querySelectorAll("[data-cell]").forEach((x) => x.setAttribute("aria-pressed", +x.dataset.cell === b.cell)); draw();
  panel.querySelectorAll("[data-cell]").forEach((x) => (x.onclick = () => { if (b.cell === +x.dataset.cell) return; b.cell = +x.dataset.cell; snap(); bench.power(); bench.dress(); save(); draw(); }));
  $("set").onclick = () => { save(); if (fixing) { bench.lift(false); ready(`It runs on ${b.cell ? "hydrogen" : "a battery"}.`); } else home(`${CELLS[b.cell].name} on.`); };
}

function paint(first) {
  bench.near();
  show("paint", `<h2>${first ? "Make it yours" : "Name and color"}</h2><div class="cols"><div><label for="name">Name on the door</label><input type="text" id="name" maxlength="10" autocomplete="off" spellcheck="false"></div>
<fieldset id="colors"><legend>Color</legend><div class="row">${COLORS.map((c, i) => `<button type="button" class="sw" data-c="${i}" aria-label="${COLOR_NAMES[i]}" style="background:${c}"></button>`).join("")}</div></fieldset></div><p style="margin:16px 0 0" class="row">${own ? '<button type="button" id="suit"></button>' : ""}<a class="btn" href="bodies.html">${own ? "Change your design" : "Design your own body"}</a></p><p style="margin:16px 0 0"><button type="button" class="go" id="done">${first ? "Finish the build" : "Done"}</button></p>`);
  const draw = () => { panel.querySelectorAll("[data-c]").forEach((x) => x.setAttribute("aria-pressed", +x.dataset.c === b.color)); bench.dress(); };
  $("name").value = b.name; draw(); const suit = () => { $("colors").hidden = worn; if (own) $("suit").textContent = worn ? "Use the standard body" : "Use the body you designed"; }; suit();
  if (own) $("suit").onclick = async () => { try { await wearing(!worn); snap(); suit(); } catch { $("suit").textContent = "It didn't load. Try again."; } };
  $("name").oninput = (e) => { b.name = cleanName(e.target.value); if (e.target.value.toUpperCase() !== b.name) e.target.value = b.name; draw(); };
  panel.querySelectorAll("[data-c]").forEach((x) => (x.onclick = () => { b.color = +x.dataset.c; draw(); }));
  $("done").onclick = () => { b.name = b.name.trim(); save(); if (first) count("built", "build"); ready(); };
}

function ready(said) {
  inView();  bench.home(); bench.tool(null); bench.near(); const foe = rival || HOUSE;
  show("ready", `<h2>${esc(called(b, "Your truck"))} is ready</h2><p role="status">${RANKS[b.rank].name}. ${said ? said + " " : ""}${rival ? `You're up against ${esc(called(rival, "your friend"))}${rival.rank ? `, ${RANKS[rival.rank].name}` : ""}.` : "You're up against the shop truck."}${best ? ` Your best is ${sec(best)}.` : ""}</p>
<div class="row"><button type="button" class="go" id="race">Race ${esc(called(foe, "your friend"))}</button><button type="button" class="go alt" id="drive">Collect parts</button><button type="button" id="box">Workshop</button><button type="button" id="shelf">Collection</button><button type="button" id="week">Weekly board</button><button type="button" id="regear">Change the gears</button><button type="button" id="repower">Battery or hydrogen</button><button type="button" id="repaint">Name and color</button><a class="btn" href="bodies.html">Design a body</a><a class="btn" href="factory.html">Run a truck factory</a><button type="button" class="plain" id="over">Start over</button></div>`);
  $("race").onclick = go; $("drive").onclick = collect; $("box").onclick = () => workshop(); $("shelf").onclick = () => shelf(); $("week").onclick = () => weekly(); $("regear").onclick = () => fix("pinion"); $("repower").onclick = () => fix("battery"); $("repaint").onclick = () => paint(false); $("over").onclick = restart;
}

// Collecting: the truck drives itself, one thumb (or the arrow keys) steers.
const MANY = { bolt: ["steel bolt", "steel bolts"], spring: ["aluminum spring", "aluminum springs"], gear: ["titanium gear", "titanium gears"] }, n = (k, v) => `${v} ${MANY[k][v === 1 ? 0 : 1]}`;
const tally = (o) => list(KINDS.filter((k) => o[k]).map((k) => n(k, o[k])));
const built = () => b.on.length === PARTS.length, back = () => (built() ? ready() : home());
function collect() {
  const car = built() ? b : HOUSE;
  const game = $("game"), clock = $("clock"), run = race(car); tune(); let crate = false, leg = 0, row = 0, lastBolt = -9, aim = 0, keys = 0, shown = "", beat = performance.now(); count("drive", "build"); bench.tool(null);
  document.body.classList.add("racing");
  let pad = null, knob = null; const put = (v) => { aim = Math.max(-1, Math.min(1, v)); knob.style.transform = `translateX(${aim * (pad.clientWidth / 2 - 44)}px)`; pad.setAttribute("aria-valuenow", Math.round(aim * 100)); };
  const wheel = (title) => { show("drive", `<h2>${title}</h2><div id="pad" role="slider" tabindex="0" aria-label="Steer" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0"><i></i><span>${matchMedia("(pointer:coarse)").matches ? "Slide your thumb anywhere here" : "Move the mouse, or use the arrow keys"}</span></div>`, true); inView(); pad = $("pad"); knob = pad.firstChild; hold = null; keys = 0; put(aim); beat = performance.now();
    for (const f of FEEL) game.addEventListener(f, touch); addEventListener("keydown", key); addEventListener("keyup", key); pad.focus({ preventScroll: true }); };
  const letGo = () => { for (const f of FEEL) game.removeEventListener(f, touch); removeEventListener("keydown", key); removeEventListener("keyup", key); };
  // A thumb steers by how far it slides, so it can land anywhere without the truck jumping. At full lock the start point follows, so turning back answers at once. A mouse points.
  let hold = null; const sweep = Math.min(150, game.clientWidth * 0.3);
  const touch = (e) => {
    if (e.type === "pointerdown") { pad.classList.add("used"); e.preventDefault(); }
    if (e.pointerType === "mouse") { const r = game.getBoundingClientRect(); return put(((e.clientX - r.left) / r.width - 0.5) * 2.5); }
    if (e.type === "pointerdown") { hold = { id: e.pointerId, x: e.clientX - aim * sweep }; return; }
    if (hold?.id !== e.pointerId) return;
    if (e.type !== "pointermove") { hold = null; return; }
    put((e.clientX - hold.x) / sweep); hold.x = e.clientX - aim * sweep;
  }, FEEL = ["pointerdown", "pointermove", "pointerup", "pointercancel"];
  const key = (e) => { const d = { ArrowLeft: -1, ArrowRight: 1, a: -1, d: 1 }[e.key]; if (!d) return; e.preventDefault(); keys = e.type === "keydown" ? d : keys === d ? 0 : keys; };
  const pots = [], stake = [], all = [], counts = (got) => KINDS.map((k) => got.filter((g) => g === k).length), atStake = () => stake.reduce((s, v, i) => s + worth(v) * (i + 2), 0);
  wheel("Slide to steer"); const sum = (got) => Object.fromEntries(KINDS.map((k) => [k, got.filter((g) => g === k).length]));
  bench.drive(car, run, course(Date.now()), () => { const now = performance.now(), dt = Math.min(0.1, (now - beat) / 1000); beat = now; if (keys) put(aim + keys * 2.7 * dt); return aim; }, (t, last, got, what) => {
    if (what === "crash") { beep(110, 420, "sawtooth", 0.11, 38); navigator.vibrate?.([80, 40, 120]); } else if (what === "rock") { row = 0; beep(90, 220, "sawtooth", 0.09, 45); navigator.vibrate?.(60); } else if (what === "smash") { gain("smash", [1, 0.9, 1.08][hits++ % 3]); navigator.vibrate?.(25); } else if (what === "crate") { crate = true; gain("upgrade", 1.12); navigator.vibrate?.([20, 30, 40]); } else if (what) { if (what === "bolt") { row = t - lastBolt < 1.2 ? Math.min(row + 1, CLIMB.length - 1) : 0; lastBolt = t; gain("bolt", CLIMB[row]); } else gain(what); navigator.vibrate?.(8); }
    const s = sum(got), text = leg ? `<div>Stretch ${leg}, points x${leg + 1}</div><div class="got"><span>${atStake() + worth(counts(got)) * (leg + 1)} at stake</span><span>${total(pots)} safe</span></div>` : `<div>${Math.ceil(perks(car.up, car.cell).seconds - t)} s</div><div class="got">${KINDS.map((k) => `<span>${n(k, s[k]).split(" ").filter((w, i) => i !== 1).join(" ")}</span>`).join("")}${crate ? "<span>1 crate</span>" : ""}</div>`;
    heart(what === "crash" || !leg ? 0 : atStake() + worth(counts(got)) * (leg + 1)); if (text !== shown) clock.innerHTML = shown = text;
  }, ended);
  // After the drive: the points so far are safe. Extra stretches pay more each time, but what they earn is only yours once you bank it.
  function ended(got, end) {
    letGo(); all.push(...got); const now = counts(got);
    if (!leg) pots.push(now); else if (!end.crash) stake.push(now);
    if (end.crash) { const lost = atStake() + worth(now) * (leg + 1); return finish(`You hit a rock and lost the ${lost} points at stake. The other ${total(pots)} are yours.`); }
    if (run.stop !== null) return finish("");
    if (leg === MOST) { pots.push(...stake); return finish("You cleared every stretch there is."); }
    const goal = pid && built() && lead !== null && king !== monday() ? (total(pots) + atStake() > lead ? ` ${leg ? "Banking" : "Stopping"} now would take the crown.` : ` The crown is at ${lead} points.`) : "";
    const left = leg ? end.left : perks(car.up).guard, risk = atStake(), safe = total(pots);
    beep(660, 110, "triangle", 0.12); setTimeout(() => beep(880, 160, "triangle", 0.12), 110);
    clock.innerHTML = shown = `<div>${safe + risk} points</div>`;
    show("choice", `<h2>${leg ? `${risk} points at stake` : `${safe} points, and they're safe`}</h2><p role="status">${leg ? `Bank them now, or go for x${leg + 2}. Hit a rock and the ${risk} are gone. Your first ${safe} are safe.` : "Want more? The next stretch is faster and full of rocks, and its points count double."}${left ? ` Your bumpers can take ${left} more ${left === 1 ? "rock" : "rocks"}.` : ""}${goal}</p>
<div class="row"><button type="button" class="go" id="more">One more for x${leg + 2}</button><button type="button" class="go alt" id="bank">${leg ? `Bank ${risk} points` : "Finish here"}</button></div>`); inView();
    $("bank").onclick = () => { const won = leg > 0; pots.push(...stake); if (won) { gain("upgrade"); navigator.vibrate?.([30, 40, 60]); } finish(won ? `You banked ${risk} extra points.` : ""); };
    $("more").onclick = () => { leg++; aim = 0; shown = ""; wheel(`Stretch ${leg}: points x${leg + 1}`); end.more(stretch(Date.now() % 1e9, leg), pace(leg), left); };
  }
  function finish(story) {
    heart(0); document.body.classList.remove("racing");
    const s = sum(all), record = built() && total(pots) > (wk?.week === monday() ? total(wk.run) : 0); if (record) wk = { week: monday(), run: pots }; for (const k of KINDS) stash[k] += s[k];
    const was = b.rank, prize = crate ? open(found, Math.random()) : null; if (prize) { found |= 1 << (prize.id - 1); b.topper = prize.id; count("found", "build"); } else if (crate) { stash.gear += 3; s.gear += 3; }
    save(); bench.dress(); const next = () => hauled(s, run, total(pots), record, story); if (prize) unbox(prize, was, next); else next();
  }
}
const howMany = () => TOPPERS.filter((t) => has(found, t.id)).length;
const risen = (was) => (b.rank > was ? `<p class="rise">You're a ${RANKS[b.rank].name} now.</p>` : "");
// The crate opens on the bench, and what was in it lands on the roof.
function unbox(t, was, next) {
  bench.home(); bench.lift(false); if (built()) bench.near(); else bench.whole();
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches, left = TOPPERS.length - howMany();
  show("unbox", `<div class="prize"><img src="img/parts/crate.webp" alt="" width="144" height="144" class="shake"><div><h2>Opening the crate</h2></div></div>`, true); inView();
  setTimeout(() => {
    if (step !== "unbox") return; bench.hat(); gain("upgrade"); navigator.vibrate?.([30, 40, 60]); if (b.rank > was) [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 180, "triangle", 0.13), 700 + i * 110));
    show("unbox", `<div class="prize"><img src="img/parts/top${t.id}.webp" alt="" width="144" height="144" class="new"><div><h2>${t.name}</h2>${risen(was)}<p role="status">${t.rare}. It's on your roof. ${left ? `You have ${howMany()} of ${TOPPERS.length}.` : "That's all twelve."}</p></div></div>
<div class="row"><button type="button" class="go" id="next">See what you collected</button><button type="button" id="card">Show it off</button></div>`);
    $("next").onclick = next; $("card").onclick = () => showOff(next);
  }, calm ? 0 : 900);
}
function shelf(said, quietly) {
  bench.home(); bench.lift(false); if (built()) bench.near(); else bench.whole();
  const p = tallyUp(), r = RANKS[b.rank], up = RANKS[b.rank + 1], full = up ? (p - r.at) / (up.at - r.at) : 1;
  show("shelf", `<h2>${r.name}</h2><div class="rank"><div aria-hidden="true"><i style="width:${Math.round(full * 100)}%"></i></div><p>${up ? `${up.at - p} more ${up.at - p === 1 ? "point" : "points"} to ${up.name}. Every grade, topper and extra is a point${best ? "" : ", and finishing a race is two"}.` : "That's the top rank."}</p></div>
<h3>Roof toppers, ${howMany()} of ${TOPPERS.length}</h3><p role="status">${said || (howMany() === TOPPERS.length ? "You have them all. Crates now hold 3 titanium gears." : "There's a yellow crate on every drive, and it always holds a new one.")}</p>
<ul class="tops">${TOPPERS.map((t) => `<li class="${t.rare.toLowerCase()}">${has(found, t.id) ? `<button type="button" data-top="${t.id}" aria-pressed="${b.topper === t.id}"><img src="img/parts/top${t.id}.webp" alt="" width="96" height="96"><b>${t.name}</b><span>${b.topper === t.id ? "On the roof" : t.rare}</span></button>` : `<div><img src="img/parts/top${t.id}.webp" alt="" width="96" height="96" class="hidden"><b>Not found yet</b><span>${t.rare}</span></div>`}</li>`).join("")}</ul>
<h3>For helping owners, ${GIFTS.filter(mineToo).length} of ${GIFTS.length}</h3><p>Say which battery fits your real truck. Your answer counts once 3 owners agree. <a href="battery-finder.html">Help other owners</a></p>
<ul class="tops">${GIFTS.map((t) => `<li class="legendary">${mineToo(t) ? `<button type="button" data-top="${t.id}" aria-pressed="${b.topper === t.id}"><img src="img/parts/top${t.id}.webp" alt="" width="96" height="96"><b>${t.name}</b><span>${b.topper === t.id ? "On the roof" : "Helper"}</span></button>` : `<div><img src="img/parts/top${t.id}.webp" alt="" width="96" height="96" class="hidden"><b>${t.name}</b><span>${t.need} confirmed ${t.need === 1 ? "answer" : "answers"}</span></div>`}</li>`).join("")}</ul>
<div class="row"><button type="button" class="go" id="drive">${howMany() < TOPPERS.length ? "Find the next one" : "Collect parts"}</button><button type="button" id="card">Show off your truck</button><button type="button" id="back">Done</button></div>`, quietly);
  panel.querySelectorAll("[data-top]").forEach((x) => (x.onclick = () => { const id = +x.dataset.top, on = b.topper !== id; b.topper = on ? id : 0; save(); if (on) { snap(); bench.hat(); } else bench.dress(); shelf(on ? `${hat(id).name} is on the roof.` : "Roof cleared.", true); panel.querySelector(`[data-top="${id}"]`).focus({ preventScroll: true }); }));
  $("drive").onclick = collect; $("card").onclick = () => showOff(() => shelf()); $("back").onclick = back;
}
// Asks how many of this browser's battery answers were confirmed, and hands over what that earned.
async function thanks() {
  const { help } = await Fits.ask(), t = GIFTS.findLast((g) => help.n >= g.need && !mineToo(g)); if (!(help.n > helped)) return;
  helped = help.n; const free = t && (step === "ready" || step === "bench"); if (free) b.topper = t.id; save(); if (!free) return;
  bench.lift(false); bench.hat(); if (built()) bench.near();
  show("unbox", `<div class="prize"><img src="img/parts/top${t.id}.webp" alt="" width="144" height="144" class="new"><div><h2>${t.name}</h2><p role="status">Other owners confirmed ${help.n === 1 ? "your battery answer" : `${help.n} of your battery answers`}. This is our thanks, and it's on your roof.</p></div></div>
<div class="row"><button type="button" class="go" id="next">Nice</button><button type="button" id="card">Show it off</button></div>`, true); $("next").onclick = () => home(); $("card").onclick = () => showOff(() => home());
}
// A picture of the truck, its rank and the collection, made in the browser. Nothing is uploaded.
async function showOff(then) {
  if (!built()) { show("card", `<h2>Finish your truck first</h2><p>Fit all ${PARTS.length} parts, and you can make a picture of it.</p><div class="row"><button type="button" class="go" id="bench2">Build it</button><button type="button" id="back">Back</button></div>`); $("bench2").onclick = () => home(); $("back").onclick = then; return; }
  show("card", "<h2>Taking the picture</h2>", true); bench.home(); bench.lift(false); await new Promise((f) => setTimeout(f, 500)); if (step !== "card") return;
  const c = document.createElement("canvas"); c.width = 1080; c.height = 1350; const x = c.getContext("2d"), font = (w, s) => (x.font = `${w} ${s}px Saira,sans-serif`);
  x.drawImage(bench.photo(1080, 900), 0, 0); x.fillStyle = "#181d2a"; x.fillRect(0, 900, 1080, 450);
  x.fillStyle = "#fff"; x.textBaseline = "alphabetic"; font(800, 120); x.fillText(called(b, "MY TRUCK"), 64, 1030); font(800, 60); x.fillStyle = "#ffd400"; x.fillText(RANKS[b.rank].name, 64, 1112);
  if (b.rank) star(x, 1016 - (b.rank - 1) * 36 - 30, 1090, 30, b.rank);
  x.fillStyle = "#fff"; font(600, 40); x.fillText(`${howMany()} of ${TOPPERS.length} toppers${best ? `, best run ${sec(best)}` : ""}`, 64, 1184); font(600, 36); x.fillText("Build yours at rc.trovanc.com/build.html", 64, 1286);
  const blob = await new Promise((f) => c.toBlob(f, "image/jpeg", 0.9)); if (step !== "card") return; const file = new File([blob], "my-rc-truck.jpg", { type: "image/jpeg" }), url = URL.createObjectURL(blob);
  const can = matchMedia("(pointer:coarse)").matches && navigator.canShare?.({ files: [file] });
  show("card", `<div class="prize wide"><img src="${url}" alt="${esc(called(b, "Your truck"))}, ${RANKS[b.rank].name}, ${howMany()} of ${TOPPERS.length} toppers" width="1080" height="1350"><div><h2>Show off your truck</h2><p id="said" role="status">${can ? "Send it to friends or post it." : "Save it, then post it anywhere."}</p><div class="row">${can ? '<button type="button" class="go" id="share">Share the picture</button>' : ""}<a class="btn${can ? "" : " go"}" id="keep" href="${url}" download="my-rc-truck.jpg">Save the picture</a><button type="button" id="back">Back</button></div></div></div>`); inView();
  if (can) $("share").onclick = async () => { count("card", "build"); try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== "AbortError") $("said").textContent = "Sharing didn't open. Save the picture instead."; } };
  $("keep").onclick = () => { count("card", "build"); $("said").textContent = "Picture saved."; }; $("back").onclick = () => { URL.revokeObjectURL(url); then(); };
}
const nextUp = (i) => GRADES[b.up[i] + 1], affordable = () => UPS.findIndex((u, i) => nextUp(i) && canMake(stash, nextUp(i)));
// The weekly board: the best single drive since Monday. Only players who join are on it.
const monday = () => { const d = Math.floor(Date.now() / 864e5); return new Date((d - ((d + 3) % 7)) * 864e5).toISOString().slice(0, 10); };
const nth = (v) => v + (v % 100 > 10 && v % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][v % 10] || "th");
const ask = async (method = "GET") => { const r = await fetch("/board", { method, headers: { ...(pid && { "x-player": pid }), ...(method === "POST" && b.topper > TOPPERS.length && Fits.key() && { "x-owner": Fits.key() }), ...(method === "POST" && { "content-type": "application/json" }) }, ...(method === "POST" && { body: JSON.stringify({ build: encode(b), run: wk.run }) }) }); return crown(await r.json()); };
// Every answer from the board says who leads it. Tells the truck to put the crown on or take it off.
const crown = (w) => {
  if (!w.top) return w; lead = w.top[0]?.score || 0; const on = w.me?.place === 1, had = king === w.week;
  bench.crown(on, on && !had); if (on !== had) { king = on ? w.week : null; save(); w.won = on; w.lost = !on && !!w.me; if (on) gain("upgrade"); } return w;
};
const beaten = (w) => `${w.top[0].name} took your crown with ${w.top[0].score} points.`;
const thisWeek = () => wk?.week === monday() && built(); // there is a drive from this week to send
const send = () => ask(thisWeek() ? "POST" : "GET");
function weekly(said) {
  bench.home(); bench.lift(false); if (built()) bench.near(); else bench.whole();
  show("board", '<h2>Weekly board</h2><p role="status">Getting the scores.</p>'); inView();
  (pid ? send() : ask()).then((w) => { if (step !== "board") return; if (w.error === "name") return join("That name can't go on the board. Pick another."); if (!w.top) throw w; drawBoard(w, said); })
    .catch(() => { if (step !== "board") return; panel.innerHTML = '<h2>Weekly board</h2><p role="status">The scores didn\'t load. Your drives are saved, so nothing is lost.</p><div class="row"><button type="button" class="go" id="retry">Try again</button><button type="button" id="back">Back</button></div>'; $("retry").onclick = () => weekly(); $("back").onclick = back; });
}
function drawBoard(w, said) {
  const left = w.ends - Date.now(), d = Math.floor(left / 864e5), h = Math.max(1, Math.round(left / 36e5)), ends = d >= 1 ? `${d} ${d === 1 ? "day" : "days"}` : `${h} ${h === 1 ? "hour" : "hours"}`;
  const row = (r, i) => `<li${r.me ? ' class="me"' : ""}><b>${i === 1 ? '<img src="img/parts/champ.webp" alt="1" width="34" height="34">' : i}</b>${r.topper ? `<img src="img/parts/top${r.topper}.webp" alt="" width="40" height="40">` : '<i></i>'}<span><b><i style="background:${COLORS[r.color] || COLORS[0]}"></i>${esc(r.name)}${r.me ? " (you)" : ""}</b><span>${RANKS[r.rank]?.name || ""}</span></span><b>${r.score}</b></li>`;
  const mine = w.me && !w.top.some((r) => r.me) ? `<li class="gap" aria-hidden="true"></li>${row({ ...b, name: called(b, "YOU"), me: true, score: w.me.score }, w.me.place)}` : "";
  const state = said || (w.lost ? esc(beaten(w)) + " Beat it to get it back." : w.me?.place === 1 ? "The crown is yours until someone beats your score." : w.me ? `You're ${nth(w.me.place)} of ${w.of}.` : pid ? "Go for a drive to get on this week's board." : w.of ? "Join with your best drive this week." : "Nobody is on it yet this week. The first place is open.");
  show("board", `<h2>Weekly board</h2><p role="status">${state}</p><p class="small">Your best drive counts, with every stretch you banked. Bolts are 1 point, springs 2 and gears 5. Ends in ${ends}.${w.lastMe ? ` You came ${nth(w.lastMe.place)} last week.` : ""}</p>
<div class="row" style="margin-bottom:12px">${pid ? "" : '<button type="button" class="go" id="join">Join the board</button>'}<button type="button" class="go${pid ? "" : " alt"}" id="drive">${built() ? "Go for a drive" : "Drive the shop truck"}</button><button type="button" id="back">Done</button></div>
${w.top.length ? `<ol class="board">${w.top.map((r, i) => row(r, i + 1)).join("")}${mine}</ol>` : ""}${w.last.length ? `<h3>Last week's top ${w.last.length === 1 ? "driver" : w.last.length}</h3><ol class="board">${w.last.map((r, i) => row(r, i + 1)).join("")}</ol>` : ""}
${pid ? '<button type="button" class="plain" id="leave">Leave the board</button>' : ""}`, true);
  $("drive").onclick = collect; $("back").onclick = back; if ($("join")) $("join").onclick = () => join();
  if ($("leave")) $("leave").onclick = async (e) => { if (e.target.dataset.sure !== "1") { e.target.dataset.sure = "1"; e.target.textContent = "Remove my scores?"; return; } try { if (!(await ask("DELETE")).left) throw 0; pid = king = null; bench.crown(false); save(); weekly("You're off the board, and your scores are deleted."); } catch { e.target.textContent = "That didn't work. Try again."; } };
}
function join(said) {
  if (!built()) { show("board", `<h2>Finish your truck first</h2><p>The board shows the truck you built. Fit all ${PARTS.length} parts, then come back.</p><div class="row"><button type="button" class="go" id="bench2">Build it</button><button type="button" id="back">Back</button></div>`); $("bench2").onclick = () => home(); $("back").onclick = () => weekly(); return; }
  show("join", `<h2>Join the weekly board</h2><p>Everyone can see your truck's name, color, topper, rank and best score. Don't use your real name.</p><label for="name">Name on the door</label><input type="text" id="name" maxlength="10" autocomplete="off" spellcheck="false" aria-describedby="note"><p id="note" role="status">${said || ""}</p><div class="row"><button type="button" class="go" id="yes">Join</button><button type="button" id="back">Not now</button></div>`);
  $("name").value = b.name; $("name").oninput = (e) => { b.name = cleanName(e.target.value); if (e.target.value.toUpperCase() !== b.name) e.target.value = b.name; bench.dress(); };
  $("back").onclick = back; $("yes").onclick = () => { b.name = b.name.trim(); if (!b.name) { note("Give your truck a name first."); return $("name").focus({ preventScroll: true }); } if (!pid) { pid = crypto.randomUUID(); count("join", "build"); } save(); weekly(); };
}
function hauled(s, run, points, top, story) {
  const i = affordable(), e = EXTRAS.find((x) => !(owned & x.bit) && canMake(stash, x)), f = run.stop === null ? null : run.faults[0];
  const tip = i >= 0 ? `That's enough for ${nextUp(i).name.toLowerCase()} ${UPS[i].name.toLowerCase()}.` : e ? `You have enough to make the ${e.name.toLowerCase()}.` : "A few more and you can upgrade your truck.";
  show("hauled", `<h2>${tally(s) ? `You brought back ${tally(s)}` : "Nothing this time"}</h2><p role="status" id="place">${story ? story + " " : ""}${points} points${top ? ", your best drive this week" : ""}.</p><p>${f ? `${f.text} That ended the run early.` : tip}</p>
<div class="row">${f ? '<button type="button" class="go" id="mend">Fix it</button>' : ""}<button type="button" class="go${f ? " alt" : ""}" id="box">${i >= 0 ? "Upgrade your truck" : "Open the workshop"}</button><button type="button" id="drive">Drive again</button><button type="button" id="shelf">Collection</button><button type="button" id="week">Weekly board</button><button type="button" id="back">Back to the bench</button></div>`);
  $("shelf").onclick = () => shelf(); $("week").onclick = () => weekly();
  if (pid && top) send().then((w) => { if (step === "hauled" && w.me) $("place").textContent += w.won ? " You took the crown!" : w.lost ? ` ${beaten(w)}` : w.me.place === 1 ? " The crown is still yours." : ` That puts you ${nth(w.me.place)} of ${w.of}. The crown is at ${lead}.`; }, () => {});
  if (f) $("mend").onclick = () => fix(f.part); $("box").onclick = () => workshop(); $("drive").onclick = collect; $("back").onclick = back;
}
const SHOTS = ["arm", "shock", "motor", "wheel", "body", "bumper"]; // pictures from tools/bob/cards.py
const grades = (k, fresh) => `<span class="grades" aria-hidden="true">${GRADES.map((_, i) => `<img src="img/parts/${SHOTS[k]}${i}.webp" alt="" width="72" height="72" class="${i === b.up[k] ? (fresh ? "on new" : "on") : i < b.up[k] ? "had" : "yet"}">`).join("")}</span>`;
const stock = () => `<ul class="stock">${KINDS.map((k) => `<li><img src="img/parts/${k}.webp" alt="" width="44" height="44">${n(k, stash[k])}</li>`).join("")}</ul>`;
function workshop(said, quietly) {
  bench.home(); if (built()) { bench.lift(false); bench.near(); } else bench.whole();
  const row = (name, sub, button, extra = "") => `<li><span><b>${name}</b>${extra}<span>${sub}</span></span>${button}</li>`;
  show("workshop", `<h2>Workshop</h2><p role="status">${said || ""}</p>${stock()}
<ul class="make">${UPS.map((u, i) => { const g = nextUp(i); return row(`${GRADES[b.up[i]].name} ${u.name.toLowerCase()}`, g ? `${u.does}. ${g.name} costs ${tally(g.cost)}.` : `${u.does}. Top grade.`, g ? `<button type="button" data-up="${i}"${canMake(stash, g) ? "" : " disabled"} aria-label="Upgrade ${u.name.toLowerCase()} to ${g.name.toLowerCase()}">Upgrade</button>` : "", grades(i)); }).join("")}</ul>
<h3>Trade up</h3><ul class="make">${TRADES.map((t, i) => row(n(t.to, 1).replace(/^1 (.)/, (_, c) => c.toUpperCase()), `Costs ${n(t.from, t.take)}.`, `<button type="button" data-trade="${i}"${stash[t.from] >= t.take ? "" : " disabled"} aria-label="Trade for one ${MANY[t.to][0]}">Trade</button>`)).join("")}</ul>
<h3>For looks</h3><ul class="make">${EXTRAS.map((e) => { const has = owned & e.bit, on = b.extras & e.bit; return row(e.name, has ? "Made" : `Costs ${tally(e.cost)}.`, `<button type="button" data-x="${e.bit}"${!has && !canMake(stash, e) ? " disabled" : ""} aria-label="${has ? (on ? "Take off" : "Put on") : "Make"} ${e.name.toLowerCase()}">${has ? (on ? "Take off" : "Put on") : "Make it"}</button>`); }).join("")}</ul>
<div class="row"><button type="button" class="go" id="drive">Collect parts</button><button type="button" id="back">Done</button></div>`, quietly);
  panel.querySelectorAll("[data-up]").forEach((x) => (x.onclick = () => upgrade(+x.dataset.up)));
  panel.querySelectorAll("[data-trade]").forEach((x) => (x.onclick = () => { const t = TRADES[x.dataset.trade]; stash[t.from] -= t.take; stash[t.to]++; gain(t.to); save(); workshop(`Traded for ${n(t.to, 1)}.`, true); panel.querySelector(`[data-trade="${x.dataset.trade}"]`).focus({ preventScroll: true }); }));
  panel.querySelectorAll("[data-x]").forEach((x) => (x.onclick = () => { const e = EXTRAS.find((i) => i.bit === +x.dataset.x), made = !(owned & e.bit); if (made) { stash = pay(stash, e); owned |= e.bit; b.extras |= e.bit; count("made", "build"); gain("upgrade"); } else b.extras ^= e.bit; save(); bench.dress(); workshop(made ? `${e.name} made, and it's on your truck.` : ""); inView(); }));
  $("drive").onclick = collect; $("back").onclick = back;
}
// An upgrade gets its own moment: the camera moves in, a short build-up, then the new part lands with sparks.
function upgrade(i) {
  const g = nextUp(i), u = UPS[i], low = u.name.toLowerCase(), gap = matchMedia("(prefers-reduced-motion:reduce)").matches ? 0 : 750; if (!g) return;
  tune(); const was = b.rank, before = grades(i); stash = pay(stash, g); b.up[i]++; save(); count("made", "build");
  if (built()) { bench.lift(!["shell", "ends"].includes(u.shot)); bench.focus(u.shot); } else bench.whole();
  show("upgrade", `<h2>${g.name} ${low}</h2>${before}<p>Working on it.</p>`, true); inView();
  for (let k = 0; k < 4 && gap; k++) setTimeout(() => { beep(240 + k * 90, 70, "square", 0.05); navigator.vibrate?.(10); }, k * 170);
  setTimeout(() => {
    if (step !== "upgrade") return; bench.upgrade(i); gain("upgrade", [1, 0.89, 1, 1.12][b.up[i]]); navigator.vibrate?.([30, 40, 60]);
    const more = affordable();
    show("upgrade", `<h2>${g.name} ${low}</h2>${grades(i, true)}${risen(was)}<p role="status">${u.does}.${nextUp(i) ? ` Next is ${nextUp(i).name.toLowerCase()}, for ${tally(nextUp(i).cost)}.` : " That's the top grade."}</p>
<div class="row">${more >= 0 ? `<button type="button" class="go" id="more">Next: ${nextUp(more).name.toLowerCase()} ${UPS[more].name.toLowerCase()}</button>` : '<button type="button" class="go" id="drive">Take it for a drive</button>'}<button type="button" id="box">Workshop</button></div>`);
    if (more >= 0) $("more").onclick = () => upgrade(more); else $("drive").onclick = () => { bench.lift(false); collect(); }; $("box").onclick = () => workshop();
  }, gap);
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
  const was = b.rank; if (record) { best = mine.time; save(); bench.dress(); } if (d > 0) [523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, 160, "triangle", 0.15), i * 110));
  const head = mine.stop !== null ? `You stopped at ${feet(mine)}` : d > 0 ? `You won in ${sec(mine.time)}` : d === 0 ? `Dead heat at ${sec(mine.time)}` : `${who} won. You ran ${sec(mine.time)}`;
  show("result", `<h2>${head}</h2>${risen(was)}<p>${who} ${theirs.stop === null ? "ran " + sec(theirs.time) : score(theirs)}.${record ? " That's your best run yet." : ""}${mine.faults.length ? "" : " Nothing broke. Small changes to the gears can still find time."}</p>
${mine.faults.length ? `<ul class="faults">${mine.faults.map((f) => `<li><span>${f.text}</span><button type="button" data-fix="${f.part}">Fix it</button></li>`).join("")}</ul>` : ""}
<div class="row"><button type="button" class="go" id="send">Challenge a friend</button><button type="button" id="again">Race again</button><button type="button" id="drive">Collect parts</button><button type="button" id="back">Back to the bench</button></div><p id="said" role="status" class="said" style="margin:12px 0 0"></p><p id="link" style="margin:4px 0 0"></p>`);
  panel.querySelectorAll("[data-fix]").forEach((x) => (x.onclick = () => fix(x.dataset.fix)));
  $("again").onclick = go; $("drive").onclick = collect; $("back").onclick = () => ready();
  $("send").onclick = async () => {
    const url = `${location.origin}${location.pathname}#r=${encode(b)}`; count("link", "build");
    if (navigator.share && matchMedia("(pointer:coarse)").matches) { try { await navigator.share({ title: "Build a truck. Beat mine.", text: mine.stop === null ? `I ran ${sec(mine.time)}. Build a truck and beat it.` : "Build a truck and beat mine.", url }); return; } catch (e) { if (e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(url); $("said").textContent = "Link copied. Send it to a friend."; } catch { $("said").textContent = "Copy this link and send it to a friend:"; $("link").textContent = url; }
  };
}

try {
  await loadKit();
  bench = scene($("bench"), { zoom: $("zoom"), free: () => step === "bench", pick: (id) => note(missing(b, id).length ? `Fit the ${id === "body" ? "other parts" : list(missing(b, id).map(low))} first.` : `Drop the ${low(id)} on the yellow shape.`), tap: put, place: put, miss: (id) => note(missing(b, id).length ? `The ${low(id)} can't go on yet.` : `Drop the ${low(id)} closer to the yellow shape.`), sized: () => { if (bench && step === "bench") bench.whole(); else if (bench && step === "shelf" && built()) bench.near(); } });
  bench.load(b); if (worn) try { await wearing(true); } catch { worn = false; } if (king && king !== monday()) king = null; bench.crown(!!king); home(null, true);
  // Someone may have taken the crown since the last visit.
  if (pid) ask().then((w) => { const p = panel.querySelector("[role=status]"); if (w.lost && (step === "ready" || step === "bench") && p) p.prepend(beaten(w) + " "); }, () => {});
  if (Fits.key()) thanks().catch(() => {});
  addEventListener("hashchange", () => { rival = fromLink(); if (step === "bench") home(); else if (step === "ready" || step === "result") ready(); });
} catch (e) { console.error(e); panel.innerHTML = "<h2>The bench couldn't start</h2><p>Check your connection and reload. If that does not help, this browser may have WebGL turned off: try another one, or turn on hardware acceleration.</p>"; }
