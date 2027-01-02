// The factory game: plan a shift in the virtual line, run it for real, then see what was different.
import { open } from "./factory-scene.js";
const { STATIONS, N, TEST, SHIFT, STEP, CARE, SHOP, DAYS, BONUS, target, powered, ORDER, crew, minutes, testing, slowest, line, forecast, earned, drift, fresh, fits } = Factory;
const $ = (i) => document.getElementById(i), KEY = "rc-factory", sum = (l) => l.reduce((a, b) => a + b, 0), usd = (n) => "$" + Math.round(n).toLocaleString("en-US"), names = [...STATIONS.map((s) => s.name), "Test"], many = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
let g = fresh(1 + Math.floor(Math.random() * 1e9)), view = null, sim = null, going = false, fast = false, fc = null, quiet = false;
try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && o.day >= 1 && o.real?.length === N && o.known?.length === N && [...o.real, ...o.known].every((x) => x > 0.5 && x < 2) && o.money >= 0 && o.own && SHOP.every((u) => (o.own[u.id] || 0) <= u.most) && fits(o.plan, o.own)) g = { ...g, ...o }; quiet = localStorage.getItem(KEY + "-quiet") === "1"; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(g)); } catch {} };
let paint = 0; try { paint = JSON.parse(localStorage.getItem("rc-build"))?.b?.color; if (![0, 1, 2, 3, 4, 5].includes(paint)) paint = 0; } catch {}
const sounds = {}, play = (k, vol = 0.5) => { if (quiet) return; try { const a = (sounds[k] ??= new Audio(`sounds/${k}.mp3?v=2`)); a.volume = vol; a.currentTime = 0; a.play().catch(() => {}); } catch {} };

// The labels over the stations. During a shift a tap sends the foreman there.
$("tags").innerHTML = names.map((n, i) => `<button type="button" data-at="${i}"><b>${n}</b><span></span><i aria-hidden="true"><i></i></i></button>`).join("");
const tags = [...document.querySelectorAll("#tags button")];
const label = (i, text, full = 0, cls = "") => { const t = tags[i]; if (t.children[1].textContent !== text) t.children[1].textContent = text; t.lastChild.firstChild.style.width = Math.round(full * 100) + "%"; if (t.className !== cls) t.className = cls; };
const send = (i) => { if (!going) return; sim.help = sim.help === i ? null : i; play("bolt", 0.3); live(true); };
tags.forEach((t, i) => (t.onclick = () => send(i)));

const times = () => [...STATIONS.map((_, i) => minutes(g.plan, g.own, g.known, i)), testing(g.plan, g.own)];
function plan(said, focus) {
  going = false; document.body.dataset.step = "plan"; const t = times(), need = SHIFT / target(g.day), slow = slowest(g.plan, g.own, g.known), idle = crew(g.own) - sum(g.plan.men), top = Math.max(need * 1.5, ...t); fc = forecast(g.plan, g.own, g.known);
  const ok = fc.mid >= target(g.day), range = fc.low === fc.high ? fc.mid : `${fc.low} to ${fc.high}`;
  $("panel").innerHTML = `<h2 tabindex="-1">Day ${g.day}: build ${target(g.day)} trucks</h2>${said ? `<p class="said">${said}</p>` : ""}
<p role="status" id="guess">The virtual line builds <b>${range}</b>. ${ok ? "That should do it." : `The slowest job is ${names[slow]}.`}</p>
<div class="row"><button type="button" class="go" id="go">Start the shift</button>${idle ? `<span>${many(idle, "worker")} with nothing to do</span>` : ""}</div>
<p class="small">Each truck has to pass every station. To build ${target(g.day)}, no job may take longer than about ${Math.floor(need)} minutes. The yellow mark on each bar is that limit.</p>
<ul class="list jobs">${STATIONS.map((s, i) => `<li class="${i === slow ? "slow" : ""}"><div class="head"><span><b>${s.name}</b>${powered(g.own, i) ? " with power drivers" : ""}<span>${s.does}</span></span><span class="step"><button type="button" data-less="${i}" aria-label="One worker fewer at ${s.name}"${g.plan.men[i] < 2 ? " disabled" : ""}>−</button><b aria-label="${many(g.plan.men[i], "worker")}">${g.plan.men[i]}</b><button type="button" data-more="${i}" aria-label="One worker more at ${s.name}"${idle ? "" : " disabled"}>+</button></span></div>
${bar(t[i], need, top)}<div class="seg" role="group" aria-label="${s.name}: how carefully">${CARE.map((c, k) => `<button type="button" data-care="${i},${k}" aria-pressed="${g.plan.care[i] === k}">${c.name}</button>`).join("")}</div></li>`).join("")}
<li class="${slow === TEST ? "slow" : ""}"><div class="head"><span><b>Test</b><span>Checks every truck and repairs slips. Careful stations mean fewer.</span></span></div>${bar(t[TEST], need, top)}</li></ul>
<h3>Shop, ${usd(g.money)}</h3><ul class="list shop">${SHOP.map((u) => { const n = g.own[u.id] || 0, c = u.cost(n), all = n >= u.most; return `<li><span><b>${u.name}${u.most > 1 && n ? ` (${n} bought)` : ""}</b><span>${u.id === "driver" && !all ? `${STATIONS[ORDER[n]].name} works a quarter faster.` : u.does}</span></span><button type="button" data-buy="${u.id}"${all || g.money < c ? " disabled" : ""}>${all ? "Bought" : usd(c)}</button></li>`; }).join("")}</ul>
<p><button type="button" class="plain" id="over">Start over</button></p>`;
  const act = (sel, f) => $("panel").querySelectorAll(`[${sel}]`).forEach((x) => (x.onclick = () => { f(x.getAttribute(sel)); save(); plan("", `[${sel}="${x.getAttribute(sel)}"]`); }));
  act("data-less", (i) => g.plan.men[i]--); act("data-more", (i) => g.plan.men[i]++); act("data-care", (v) => { const [i, k] = v.split(","); g.plan.care[i] = +k; });
  act("data-buy", (id) => { const u = SHOP.find((x) => x.id === id), n = g.own[id] || 0; g.money -= u.cost(n); g.own[id] = n + 1; play("upgrade", 0.4); });
  $("go").onclick = run; $("over").onclick = (e) => { if (e.target.dataset.sure !== "1") { e.target.dataset.sure = "1"; e.target.textContent = "Lose this factory?"; return; } g = fresh(1 + Math.floor(Math.random() * 1e9)); save(); plan("A new factory."); };
  names.forEach((_, i) => label(i, `${Math.round(t[i])} min`, 0, i === slow ? "slow" : ""));
  view?.crew(g.plan.men, slow); sim = line(g.plan, g.own, g.known, 1); view?.clear(); view?.sync(sim, 0, true);
  if (focus) { const f = $("panel").querySelector(focus); (f && !f.disabled ? f : f?.parentElement.querySelector("button:not(:disabled)") || $("go")).focus({ preventScroll: true }); } else if (said !== undefined) $("panel").firstChild.focus({ preventScroll: true });
}
const bar = (t, need, top) => `<div class="time${t > need ? " over" : ""}"><i style="width:${(t / top) * 100}%"></i><i class="need" style="left:${(need / top) * 100}%"></i><span>${Math.round(t)} min a truck</span></div>`;

let last = 0, owed = 0, built = 0;
function run() {
  const day = g.day; sim = line(g.plan, g.own, g.real, g.seed + day * 7919 + (g.tries = (g.tries || 0) + 1)); save(); view?.crew(g.plan.men, -1); view?.clear(); view?.sync(sim, 0, true); going = true; built = owed = 0; document.body.dataset.step = "run";
  $("panel").innerHTML = `<h2 tabindex="-1" id="count"></h2><p id="clock"></p><div class="track" aria-hidden="true"><i id="done"></i><i id="past"></i></div><p>Tap a station to send the foreman. Your extra pair of hands works wherever it's needed most.</p><div class="sends" role="group" aria-label="Send the foreman">${names.map((n, i) => `<button type="button" data-send="${i}"><b>${n}</b><span></span></button>`).join("")}</div>
<div class="row"><button type="button" id="speed"></button><button type="button" id="skip">Skip to the end</button></div>`;
  $("panel").querySelectorAll("[data-send]").forEach((x) => (x.onclick = () => send(+x.dataset.send)));
  const speed = () => { $("speed").textContent = fast ? "Normal speed" : "Three times faster"; }; speed(); $("speed").onclick = () => { fast = !fast; speed(); }; $("skip").onclick = () => { while (!sim.over) sim.step(); view?.clear(); view?.sync(sim, 0, true); };
  live(true); $("count").focus({ preventScroll: true }); if (innerWidth <= 800) $("tool").scrollIntoView({ block: "start" }); last = performance.now(); requestAnimationFrame(frame);
}
function live(force) {
  const out = sim.out.length, goal = target(g.day), m = 480 + Math.floor(sim.time / 5) * 5, clock = `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, "0")} ${m < 720 ? "AM" : "PM"}`;
  if (out !== built || force) { if (out > built) play(out === goal ? "upgrade" : "bolt", out === goal ? 0.5 : 0.25); built = out; $("count").textContent = `${out} of ${goal} trucks`; }
  $("clock").textContent = `${clock}. The shift ends at 4:00 PM.`; $("done").style.width = Math.min(100, (out / goal) * 100) + "%"; $("past").style.left = (sim.time / SHIFT) * 100 + "%";
  sim.at.forEach((a, i) => { const q = a.queue.length, text = i === TEST && a.truck?.bad.length && !a.done ? "Repairing" : a.done ? "Blocked" : !a.truck ? "No trucks" : q ? `${q} waiting` : "Working", cls = (sim.help === i ? "here " : "") + (a.done ? "stuck" : !a.truck ? "idle" : ""); label(i, text, a.truck ? 1 - Math.max(0, a.left) / a.full : 0, cls.trim()); const b = $("panel").querySelector(`[data-send="${i}"]`); if (b.lastChild.textContent !== text) b.lastChild.textContent = text; b.setAttribute("aria-pressed", sim.help === i); });
}
function frame(now) {
  if (!going) return; const dt = Math.min(0.1, (now - last) / 1000); last = now; owed += dt * 12 * (fast ? 3 : 1); while (owed >= STEP && !sim.over) { sim.step(); owed -= STEP; }
  live(); view?.sync(sim, dt * (fast ? 2 : 1)); if (sim.over) { going = false; setTimeout(report, 500); } else requestAnimationFrame(frame);
}
const tip = (i) => i === TEST ? "Repairs held everything up. Make a station more careful, or buy torque gauges or a second bench." : `Give ${names[i]} another worker, or let it work quicker.`;
function report() {
  const n = sim.out.length, day = g.day, goal = target(day), won = n >= goal, pay = earned(sim, day), before = g.known, slips = sum(sim.slips); g.money = Math.max(0, g.money + pay); g.best = Math.max(g.best, n); g.known = [...g.real]; count("shift", "factory");
  const news = STATIONS.map((s, i) => [s.name, Math.round((g.real[i] / before[i] - 1) * 100)]).filter(([, d]) => Math.abs(d) >= 5), slow = slowest(g.plan, g.own, g.real), busiest = sim.at.map((a) => a.work).reduce((b, x, i, l) => (x > l[b] ? i : b), 0);
  let change = false; if (won) { g.day++; const d = drift(g.real, g.day, g.seed); g.real = d.real; change = d.changed !== null; } const first = won && day === DAYS.length && !g.won; if (first) g.won = true; save(); document.body.dataset.step = "report"; if (won) play("upgrade", 0.6);
  $("panel").innerHTML = `<h2 tabindex="-1">${first ? `All ${DAYS.length} days done` : won ? `${n} trucks. Day ${day} done` : `${n} trucks, ${goal - n} short`}</h2><p role="status">${first ? "You run a world-class little factory. From here, the target goes up by one truck a day. " : ""}You earned ${usd(pay)}${won ? `, with a ${usd(BONUS)} bonus` : ""}. ${slips ? `${many(slips, "slip")} got repaired at the test bench.` : "There wasn't a single slip."}</p>
<div class="twin"><h3>Virtual line: ${fc.mid}. Real line: ${n}.</h3><p>${news.length ? news.map(([s, d]) => `${s} took ${Math.abs(d)}% ${d > 0 ? "longer" : "less time"} than the virtual line thought.`).join(" ") + " We measured it, so the next forecast will be closer." : "Every job took about as long as the virtual line thought."}${sim.help !== null && n > fc.mid ? " Your foreman helped as well." : ""}</p></div>
<h3>Where the time went</h3><ul class="list shares">${sim.at.map((a, i) => { const p = [a.work, a.stuck, a.wait].map((x) => Math.round((x / SHIFT) * 100)); return `<li><b>${names[i]}</b><div role="img" aria-label="${names[i]}: working ${p[0]}%, blocked ${p[1]}%, no trucks ${p[2]}%"><i style="width:${p[0]}%">${p[0] > 14 ? p[0] + "%" : ""}</i><i style="width:${p[1]}%"></i></div></li>`; }).join("")}</ul><p class="key"><span><i></i>Working</span><span><i></i>Blocked by the next station</span><span><i></i>No trucks to work on</span></p>
<p>${names[busiest]} was busy the most, and that sets the pace of the whole line. ${tip(busiest)}</p>
<div class="row"><button type="button" class="go" id="next">${won ? `Plan day ${g.day}` : `Try day ${day} again`}</button></div>`;
  names.forEach((_, i) => label(i, `${Math.round((sim.at[i].work / SHIFT) * 100)}% busy`, 0, i === busiest ? "slow" : "")); view?.crew(g.plan.men, busiest); $("panel").firstChild.focus({ preventScroll: true }); if (innerWidth <= 800) $("tool").scrollIntoView({ block: "start" });
  $("next").onclick = () => { plan(change ? "Something on the line changed overnight. The virtual line doesn't know it yet, so leave some room." : ""); if (innerWidth <= 800) $("tool").scrollIntoView({ block: "start" }); };
}
const mute = () => { $("mute").textContent = quiet ? "Sound on" : "Mute"; }; mute(); $("mute").onclick = () => { quiet = !quiet; mute(); try { localStorage.setItem(KEY + "-quiet", quiet ? "1" : "0"); } catch {} };
plan();
const place = (l) => l.forEach(([x, y], i) => { tags[i].style.left = x + "px"; tags[i].style.top = y + "px"; });
open($("line"), { color: paint, tap: send, moved: place }).then((v) => { view = v; const s = sim; if (going) { view.crew(g.plan.men, -1); view.sync(s, 0, true); } else { view.crew(g.plan.men, slowest(g.plan, g.own, g.known)); view.sync(s, 0, true); } document.body.dataset.ready = "1"; }, (e) => { console.error(e); $("tags").hidden = true; $("flat").hidden = false; });
