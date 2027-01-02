// The swipe game: one card at a time below the truck. Up keeps a part, down skips it. In the garage, sideways swaps.
import { scene, loadKit, COLORS } from "./build-scene.js";
const { ITEMS, ITEM, SLOTS, ROOM, SAME, ODDS, GRADES } = Swipe, $ = (i) => document.getElementById(i), KEY = "rc-swipe", still = matchMedia("(prefers-reduced-motion:reduce)").matches;
const PLACE = { arm: "Arms", shock: "Shocks", motor: "Motor", wheel: "Wheels", body: "Body", bumper: "Bumpers", power: "Power", top: "Roof", paint: "Paint" }, PLACES = Object.keys(PLACE), PAINT = ["Yellow", "Red", "Orange", "Teal", "White", "Purple"];
let s = Swipe.fresh(); try { s = Swipe.read(JSON.parse(localStorage.getItem(KEY))); } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }, rnd = Math.random;
let mode = "crate", place = "arm", at = {}, bench = null, busy = false, last = ""; // at: which part of a place the garage is showing
const say = (t) => { $("say").textContent = t; }, low = (t) => t[0].toLowerCase() + t.slice(1), n = (c, one, more = one + "s") => `${c} ${c === 1 ? one : more}`;

// Sounds: the recorded ones from the building game. Browsers allow them only after a tap or a swipe.
let audio = null, quiet = false; const LOUD = { bolt: 0.3, spring: 0.5, gear: 0.5, upgrade: 0.7 }, files = {}, clips = {};
for (const k in LOUD) files[k] = fetch(`sounds/${k}.mp3?v=2`).then((r) => (r.ok ? r.arrayBuffer() : null), () => null);
const wake = () => { try { audio ??= new AudioContext(); audio.resume(); for (const k in files) { const f = files[k]; delete files[k]; f.then((d) => d && audio.decodeAudioData(d)).then((c) => { if (!c) return; const x = c.getChannelData(0); let i = 0; while (i < x.length && Math.abs(x[i]) < 0.02) i++; clips[k] = { c, from: i / c.sampleRate }; }).catch(() => {}); } } catch {} };
const play = (k, rate = 1) => { if (quiet || !audio || !clips[k]) return; const o = audio.createBufferSource(), g = audio.createGain(); o.buffer = clips[k].c; o.playbackRate.value = rate; g.gain.value = LOUD[k]; o.connect(g).connect(audio.destination); o.start(0, clips[k].from); };
const tick = () => { if (quiet || !audio) return; const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime; o.type = "triangle"; o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(120, t + 0.07); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.09); };
$("mute").onclick = () => { quiet = !quiet; $("mute").setAttribute("aria-pressed", quiet); };

// The truck as the building game's scene knows it
const IDS = { arm: ["rear", "front"], shock: ["rshock", "fshock"], motor: ["motor", "pinion"], wheel: Build.WHEELS, body: ["body"], power: ["battery"] }, GRADED = ["arm", "shock", "motor", "wheel", "body", "bumper"];
const truck = { ...Build.fresh(), mesh: 50 };
const sync = () => { truck.on = Object.keys(IDS).filter((k) => s.fit[k]).flatMap((k) => IDS[k]); truck.up = GRADED.map((k) => ITEM[s.fit[k]]?.grade ?? 0); truck.cell = s.fit.power === "power1" ? 1 : 0; truck.topper = s.fit.top ? +s.fit.top.slice(3) : 0; truck.color = s.color; };
const LOOK = { arm: "front", shock: "front", motor: "cans", wheel: "tyres", body: "shell", bumper: "ends", power: "battery", top: "shell", paint: "shell" };
const hides = (slot) => ["arm", "shock", "motor", "power"].includes(slot); // the body covers these
function show(slot, flash) { // puts what is fitted on the 3D truck, and sparks where it changed
  sync(); if (!bench) return; if (slot === "motor") bench.load(truck); /* its small gear comes with it */ const k = GRADED.indexOf(slot);
  if (k >= 0 && s.fit[slot]) bench.upgrade(k); else if (slot === "power") bench.power(); else if (slot === "top" && s.fit.top && s.fit.body && flash) bench.hat(); bench.dress();
}
const front = () => bench?.near(Math.max(1, 1.5 / Math.min(1.5, $("bench").clientWidth / $("bench").clientHeight)) ** 0.5 * 1.08);
let back = 0; const visit = (slot, stay) => { clearTimeout(back); if (!bench) return; if (!s.fit[slot] && slot !== "paint") return front(); bench.focus(LOOK[slot]); if (!stay) back = setTimeout(() => mode === "crate" && front(), hides(slot) ? 1500 : 1100); };

const pic = (id) => `<img src="img/parts/${id}.webp" alt="" width="288" height="288" draggable="false">`;
const copies = (i) => { const c = s.own[i.id] || 0; if (i.tier > 2) return ""; return s.own[i.slot + 3] ? "" : `${c} of ${SAME} toward ${low(GRADES[i.grade + 1])}`; };
function card(cls, html) { const d = document.createElement("div"); d.className = "card " + cls; d.innerHTML = html; $("pile").replaceChildren(d); return d; }
const keys = (...list) => $("keys").replaceChildren(...list.map(([text, go, cls = ""]) => Object.assign(document.createElement("button"), { type: "button", textContent: text, className: cls, onclick: () => { wake(); go(); } })));

function draw() {
  const garage = mode === "garage"; $("crate").setAttribute("aria-pressed", !garage); $("garage").setAttribute("aria-pressed", garage); $("garage").textContent = `Garage ${Swipe.found(s)}/${ITEMS.length}`; $("slots").hidden = !garage;
  job(); garage ? shelf() : crate();
}
function job() {
  const box = $("job"); if (!s.job) { box.innerHTML = `<p>${s.crates > 1 ? "All jobs done." : "Open a crate to find your first parts."}</p>`; return; }
  const ready = Swipe.ready(s); box.innerHTML = `<p>${ready ? "That's the truck they wanted." : `Job ${s.jobs + 1}: build a truck with exactly these.`}</p>` + s.job.map((id) => { const on = s.fit[ITEM[id].slot] === id, has = s.own[id]; return `<button type="button" data-id="${id}" class="${on ? "ok" : has ? "" : "no"}" aria-label="${ITEM[id].name}: ${on ? "fitted" : has ? "in your garage" : "not found yet"}" title="${ITEM[id].name}">${pic(id)}</button>`; }).join("");
  box.onclick = (e) => { const id = e.target.closest("button")?.dataset.id; if (!id || busy) return; wake(); place = ITEM[id].slot; at[place] = list(place).findIndex((i) => i.id === id); mode = "garage"; if (s.own[id] && s.fit[place] !== id) { s.fit[place] = id; play("bolt"); show(place, true); save(); } visit(place, true); draw(); finish(); }; // a part you have goes on with one tap
}
function crate() {
  const d = s.deal;
  if (!d) {
    const all = Swipe.found(s) === ITEMS.length;
    if (all) { card("gold", `${pic("champ")}<b>You found every part</b><span>${n(s.crates, "crate")}, ${n(s.jobs, "job")}. Swap parts in the garage as long as you like.</span>`); keys(["Start a new collection", again, "wide"]); return; }
    card(s.gold ? "gold" : "", `${pic("crate")}<b>${s.gold ? "Gold crate" : "Crate " + (s.crates + 1)}</b><span>${s.gold ? "Nothing below aluminum in this one." : last || `Ten parts. You can keep ${ROOM}.`}</span>`); keys(["Open", () => fling(-1), "main wide"]); if (!s.crates) say("Swipe the crate up to open it."); return;
  }
  const i = ITEM[d.cards[d.at]], c = copies({ ...i }), need = Swipe.wanted(s, i.slot) === i.id && !s.own[i.id];
  card("t" + i.tier, `${pic(i.id)}<b>${i.name}</b><span>${need ? "The job needs this." : !s.own[i.id] ? "New" : c ? `You have ${c}` : "You have this"}</span><div class="mark yes"><i>Keep</i></div><div class="mark no"><i>Skip</i></div>`);
  keys(["Skip", () => fling(1)], ["Keep", () => fling(-1), "main"]); say(s.crates === 1 && d.at < 2 ? "Up keeps it. Down skips it." : `Part ${d.at + 1} of ${d.cards.length}. Room for ${ROOM - d.kept.length} more.`);
}
const list = (slot) => (slot === "paint" ? PAINT.map((name, i) => ({ paint: i, name })) : [...ITEMS.filter((i) => i.slot === slot), ...(slot === "top" ? [{ none: true, name: "Nothing on the roof" }] : [])]);
const isOn = (i) => (i.none ? !s.fit.top : i.id ? s.fit[i.slot] === i.id : s.color === i.paint);
function shelf() {
  $("slots").innerHTML = PLACES.map((p) => `<button type="button" data-p="${p}" aria-pressed="${p === place}">${PLACE[p]}</button>`).join(""); $("slots").querySelector("[aria-pressed=true]").scrollIntoView({ block: "nearest", inline: "center" });
  const all = list(place); at[place] ??= Math.max(0, all.findIndex(isOn)); const i = all[at[place]], own = !i.id || s.own[i.id];
  const d = card(i.id ? (own ? "t" + i.tier : "lost") : i.none ? "" : "paint", i.id ? `${pic(i.id)}<b>${own ? i.name : i.tier === 5 ? "Not found yet" : i.name}</b><span>${!own ? (i.tier === 5 ? "It's in a crate somewhere." : "Not found yet.") : isOn(i) ? "On your truck" + (copies(i) ? `. ${copies(i)}` : "") : copies(i)}</span>` : `<b style="margin:auto">${i.name}</b>`);
  if (!i.id && !i.none) { d.style.background = COLORS[i.paint]; d.style.color = [1, 3, 5].includes(i.paint) ? "#fff" : "#0a1230"; }
  keys(["‹ Swap", () => swap(-1)], ["Swap ›", () => swap(1)]); [...$("keys").children].forEach((b, k) => (b.ariaLabel = (k ? "Next" : "Previous") + " " + PLACE[place].toLowerCase())); say(`${at[place] + 1} of ${all.length}`);
}
$("slots").onclick = (e) => { const p = e.target.closest("button")?.dataset.p; if (p && !busy) { wake(); place = p; visit(p, true); draw(); } };
$("crate").onclick = () => { if (busy) return; mode = "crate"; say(""); front(); draw(); }; $("garage").onclick = () => { if (busy) return; mode = "garage"; visit(place, true); draw(); };

// Moves the card out the way it was swiped, then answers it.
const leave = async (x, y, scale = 1) => { const c = $("pile").firstElementChild; busy = true; if (!still) await c.animate([{ transform: c.style.transform || "none", opacity: 1 }, { transform: `translate(${x}px,${y}px) scale(${scale})`, opacity: scale < 1 ? 0.2 : 0 }], { duration: 210, easing: "ease-in", fill: "forwards" }).finished.catch(() => {}); busy = false; };
const enter = (x, y) => { if (!still) $("pile").firstElementChild.animate([{ transform: `translate(${x}px,${y}px) scale(.94)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 170, easing: "ease-out" }); };
async function fling(way) { // in a crate: -1 is up, 1 is down
  if (busy) return; const d = s.deal;
  if (!d) { if (Swipe.found(s) === ITEMS.length) return settle(); tick(); await leave(0, -260, 0.6); Swipe.open(s, rnd); save(); count("crate", "swipe"); last = ""; draw(); enter(0, 40); return; }
  const keep = way < 0, h = $("game").clientHeight; await leave(0, keep ? -h * 0.55 : h * 0.4, keep ? 0.3 : 1);
  const r = Swipe.take(s, keep), i = ITEM[r.id]; let note = "";
  if (keep) { const top = ITEM[r.made.at(-1)] || i; play(r.made.length || top.tier > 2 ? "upgrade" : top.tier === 2 ? "gear" : top.tier === 1 ? "spring" : "bolt"); navigator.vibrate?.(r.made.length ? [20, 40, 30] : 15);
    if (r.fitted.length) { const slot = ITEM[r.fitted.at(-1)].slot; show(slot, true); visit(slot); }
    if (r.made.length) note = `Three the same! You made ${low(ITEM[r.made.at(-1)].name)}.`; } else tick();
  if (r.over) { last = d.kept.length ? `You kept ${d.kept.map((id) => low(ITEM[id].name)).join(", ")}.` + (d.made.length ? ` You also made ${d.made.map((id) => low(ITEM[id].name)).join(", ")}.` : "") : "You let them all go."; s.deal = null; if (!s.job || !s.job.length) Swipe.newJob(s, rnd); if (Swipe.found(s) === ITEMS.length) count("all", "swipe"); say(""); }
  save(); draw(); enter(0, 40); if (note) say(note); finish();
}
function finish() { // a job is done as soon as the truck matches it
  if (!Swipe.ready(s)) return; const did = s.jobs + 1; Swipe.deliver(s, rnd); save(); count("job", "swipe"); busy = true; $("job").innerHTML = `<p>Job ${did} done.${Swipe.found(s) === ITEMS.length ? "" : s.deal ? " The crate after this one is gold." : " Your next crate is gold."}</p>${pic("crate").replace("<img", '<img style="width:48px;height:48px"')}`; play("upgrade", 1.12); front();
  setTimeout(() => { busy = false; draw(); }, still ? 900 : 1700);
}
async function swap(step) { // the next part for this place; one you have goes straight onto the truck
  if (busy) return; const all = list(place); await leave(step * -260, 0); at[place] = (at[place] + step + all.length) % all.length; const i = all[at[place]];
  if (i.id ? s.own[i.id] && !isOn(i) : !isOn(i)) { if (i.none) delete s.fit.top; else if (i.id) s.fit[place] = i.id; else s.color = i.paint; play("bolt"); show(place, true); visit(place, true); } else tick();
  save(); draw(); enter(step * 120, 0); finish();
}
async function turnTo(step) { if (busy) return; await leave(0, step * -200); place = PLACES[(PLACES.indexOf(place) + step + PLACES.length) % PLACES.length]; tick(); visit(place, true); draw(); enter(0, step * 60); }
function again() { card("", `<b style="margin:auto 0 8px">Start over?</b><span style="margin-bottom:auto">Your parts and jobs are cleared. Your truck's color stays.</span>`); keys(["Keep my parts", draw, "main"], ["Start over", () => { const c = s.color; s = Swipe.fresh(); s.color = c; last = ""; at = {}; save(); sync(); bench?.load(truck); front(); draw(); }]); }

// One finger: the card follows it, and goes if it was moved far enough or fast enough.
const pile = $("pile"); let hold = null; const settle = () => { const c = pile.firstElementChild; c.style.transition = still ? "" : "transform .18s ease-out"; c.style.transform = ""; c.querySelectorAll(".mark").forEach((m) => (m.style.opacity = 0)); setTimeout(() => (c.style.transition = ""), 200); };
pile.addEventListener("pointerdown", (e) => { if (busy || hold || e.button) return; hold = { p: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }; pile.setPointerCapture(e.pointerId); });
pile.addEventListener("pointermove", (e) => {
  if (e.pointerId !== hold?.p) return; let x = e.clientX - hold.x, y = e.clientY - hold.y; if (mode === "crate") x *= 0.25; else Math.abs(x) > Math.abs(y) ? (y = 0) : (x = 0);
  const c = pile.firstElementChild; c.style.transform = `translate(${x}px,${y}px) rotate(${x * 0.04}deg)`; const k = Math.min(1, Math.abs(y) / 70); c.querySelector(".yes")?.style.setProperty("opacity", y < 0 ? k : 0); c.querySelector(".no")?.style.setProperty("opacity", y > 0 ? k : 0);
});
const drop = (e) => {
  if (e.pointerId !== hold?.p) return; const x = e.clientX - hold.x, y = e.clientY - hold.y, ms = performance.now() - hold.t, far = (v) => Math.abs(v) > 64 || (Math.abs(v) > 24 && Math.abs(v) / ms > 0.45); hold = null; wake();
  if (e.type !== "pointerup") return settle();
  if (mode === "crate") return far(y) && Math.abs(y) > Math.abs(x) * 0.8 && (s.deal || y < 0) ? fling(Math.sign(y)) : settle();
  if (Math.abs(x) > Math.abs(y)) return far(x) ? swap(-Math.sign(x)) : settle(); far(y) ? turnTo(-Math.sign(y)) : settle();
};
pile.addEventListener("pointerup", drop); pile.addEventListener("pointercancel", drop);
addEventListener("keydown", (e) => {
  const k = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]; if (!k || e.altKey || e.ctrlKey || e.metaKey || $("game").getBoundingClientRect().bottom < innerHeight * 0.4) return; e.preventDefault(); if (busy || e.repeat) return; wake();
  if (mode === "crate") { if (k[1] && (s.deal || k[1] < 0)) fling(k[1]); } else k[0] ? swap(k[0]) : turnTo(k[1]);
});

$("odds").innerHTML = [...GRADES.map((g) => g + " part"), "Hydrogen cell", "Roof topper"].map((t, i) => `<tr><th scope="row">${t}</th><td>${ODDS[i]}%</td></tr>`).join("");
if (!s.job && s.crates && !s.deal) Swipe.newJob(s, rnd);
draw(); document.body.dataset.ready = 1;
try { await loadKit(); bench = scene($("bench"), { free: () => false, pick() {}, place() {}, miss() {}, tap() {}, sized() {}, zoom: $("zoom") }, 33); bench.tidy((id) => (id === "bumper" ? !!s.fit.bumper : truck.on.includes(id))); sync(); bench.load(truck); mode === "crate" ? front() : visit(place, true); document.body.dataset.truck = 1; }
catch (e) { console.warn(e); $("bench").hidden = true; } // without 3D the cards still work
