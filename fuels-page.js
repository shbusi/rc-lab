// The fuels page: pick a fuel, fit its parts on the open truck, then compare all four.
import { open } from "./fuel-scene.js";
const { PARTS, FUELS, JOBS, ROWS, WHEELS } = Fuels, $ = (i) => document.getElementById(i), img = (shot, s) => `<img src="img/parts/${shot}.webp" alt="" width="${s}" height="${s}" loading="lazy">`;
const fitted = Object.fromEntries(FUELS.map((f) => [f.id, []])); let fuel = FUELS.find((f) => f.id === location.hash.slice(1)) || FUELS[0], covered = false, truck = null;
const link = ([text, url]) => (url ? `<a href="${url}" target="_blank" rel="noopener">${text}</a>` : text);

$("tabs").innerHTML = FUELS.map((f) => `<button type="button" data-fuel="${f.id}">${f.name}</button>`).join("");
$("jobs").innerHTML = JOBS.map((j) => `<section><h3>${j.name}</h3><ul class="list">${j.by.map((ids, i) => `<li><b>${FUELS[i].name}</b>${ids.length ? `<span class="pics">${ids.map((id) => img(PARTS[id].shot, 96)).join("")}</span><span>${ids.map((id, n) => (n ? PARTS[id].name.toLowerCase() : PARTS[id].name)).join(" and ")}</span>` : "<span>Nothing. A motor needs no air.</span>"}</li>`).join("")}</ul></section>`).join("");
$("table").innerHTML = `<thead><tr><td></td>${FUELS.map((f) => `<th scope="col">${f.name}</th>`).join("")}</tr></thead><tbody>${ROWS.map((r) => `<tr><th scope="row">${r.name}</th>${r.cells.map((c, i) => `<td data-fuel="${FUELS[i].name}">${link(c)}</td>`).join("")}</tr>`).join("")}</tbody>`;
$("bars").innerHTML = WHEELS.map((w) => `<li><b>${w.name}</b><span>${w.from} to ${w.to}%</span><i aria-hidden="true"><i style="width:${w.to}%"></i><i style="width:${w.from}%"></i></i></li>`).join("");

const set = (id, on) => { const l = fitted[fuel.id]; if (on !== l.includes(id)) { if (on) l.push(id); else l.splice(l.indexOf(id), 1); truck?.fit(id, on); } if (covered) cover(false); };
const cover = (yes) => { covered = yes; truck?.cover(yes); };
function pick(id) { const on = !fitted[fuel.id].includes(id); set(id, on); truck?.pop(id); draw(`${PARTS[id].name} ${on ? "fitted" : "off"}. ${PARTS[id].does}`); }
function draw(said) {
  const l = fitted[fuel.id], left = fuel.parts.filter((p) => !l.includes(p)), next = left[0], focus = document.activeElement?.id || document.activeElement?.dataset?.part;
  document.querySelectorAll("#tabs button").forEach((x) => x.setAttribute("aria-pressed", x.dataset.fuel === fuel.id));
  $("step").innerHTML = `<h2>${fuel.name}: ${left.length ? `${l.length} of ${fuel.parts.length} parts fitted` : "ready to start"}</h2><p role="status" id="said">${next ? "" : "Everything is on. "}${said || "These are the parts that change with the fuel. The rest of the truck stays the same."}</p>
<div class="row">${next ? `<button type="button" class="go" id="next">Fit the ${PARTS[next].name.toLowerCase()}</button>` : `<button type="button" class="go" id="body">${covered ? "Take the body off" : "Put the body on"}</button><button type="button" id="apart">Take it apart</button>`}</div>
${next ? "" : `<h3>To start it</h3><ol class="start">${fuel.start.map((s) => `<li>${s}</li>`).join("")}</ol>`}
<ul class="list parts">${fuel.parts.map((p) => `<li><button type="button" data-part="${p}" aria-pressed="${l.includes(p)}">${img(PARTS[p].shot, 64)}<span><b>${PARTS[p].name}</b><span>${PARTS[p].does}</span></span></button></li>`).join("")}</ul>`;
  $("step").querySelectorAll("[data-part]").forEach((x) => (x.onclick = () => pick(x.dataset.part)));
  if (next) $("next").onclick = () => pick(next); else { $("body").onclick = () => { cover(!covered); draw(said); }; $("apart").onclick = () => { for (const p of [...l]) set(p, false); draw(); }; }
  const back = ["next", "body", "apart"].includes(focus) ? $(focus) || $("next") || $("body") : focus && $("step").querySelector(`[data-part="${focus}"]`); back?.focus({ preventScroll: true });
}
const choose = (f) => { fuel = f; cover(false); history.replaceState(null, "", "#" + f.id); truck?.show(f.parts, fitted[f.id], f.color, f.name.toUpperCase()); draw(); };
document.querySelectorAll("#tabs button").forEach((x) => (x.onclick = () => choose(FUELS.find((f) => f.id === x.dataset.fuel))));
draw();
open($("truck"), pick).then((t) => { truck = t; t.show(fuel.parts, fitted[fuel.id], fuel.color, fuel.name.toUpperCase()); document.fonts?.ready.then(() => t.show(fuel.parts, fitted[fuel.id], fuel.color, fuel.name.toUpperCase())); document.body.dataset.ready = "1"; }, () => { $("said").textContent = "The 3D truck didn't load. The parts and the comparison below still work."; });
