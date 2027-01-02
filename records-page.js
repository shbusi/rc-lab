// Checks a receipt step by step in the browser, and lists the daily files and this browser's own answers.
import { hex, sha256, unpack, inBitcoin, marks } from "./ots.js";
const $ = (i) => document.getElementById(i), when = (ms, o = { dateStyle: "medium", timeStyle: "short" }) => new Date(ms).toLocaleString("en-US", o), el = (tag, text, more) => Object.assign(document.createElement(tag), { textContent: text }, more);
const link = (text, href, file) => el("a", text, { href, ...(file && { download: file }) });
const get = async (url) => { const r = await fetch(url, { cache: "no-store" }); if (r.status === 404) return null; if (!r.ok) throw Error(); return r; };

let turn = 0;
async function check(text) {
  const me = ++turn, steps = $("steps"); $("out").hidden = false; steps.replaceChildren(); $("result").textContent = "Checking…";
  const step = (ok, say) => { if (me !== turn) return; const li = el("li", say); li.prepend(el("b", ok === true ? "Yes" : ok === false ? "No" : "Waiting")); steps.append(li); }, end = (say) => { if (me === turn) $("result").textContent = say; };
  try {
    const clean = text.replace(/\r\n?/g, "\n").trim() + "\n", hash = hex(await sha256(clean)), day = clean.match(/^Time: (\d{4}-\d\d-\d\d)T/m)?.[1];
    if (!clean.startsWith("RC Lab record\n") || !day) return end("This isn't an RC Lab receipt");
    const file = await get(`/proofs/${day}.txt`);
    if (!file) { if (day >= new Date().toISOString().slice(0, 10)) { step(null, "The file for this day is made after midnight UTC."); return end("Too early to check"); } step(false, `There is no daily file for ${day}.`); return end("No match"); }
    const body = await file.text();
    if (!body.split("\n").includes(hash)) { step(false, `Its fingerprint, ${hash}, is not in the file for ${day}. The text was changed, or it isn't ours.`); return end("No match"); }
    step(true, `Its fingerprint, ${hash}, is in the file for ${day}.`);
    const raw = await get(`/proofs/${day}.txt.ots`); if (!raw) { step(null, "The day's file hasn't been sent to OpenTimestamps yet."); return end("Waiting for its timestamp"); }
    const { digest, chain } = unpack(new Uint8Array(await raw.arrayBuffer())), sum = await sha256(body);
    if (hex(digest) !== hex(sum)) { step(false, "The timestamp belongs to a different version of this file."); return end("No match"); }
    step(true, "The timestamp belongs to exactly this file.");
    if (!(await marks(chain, digest)).some((m) => m.block !== undefined)) { step(null, "Bitcoin hasn't confirmed it yet. This usually takes a few hours."); return end("Waiting for Bitcoin"); }
    let b; try { b = await inBitcoin(chain, digest); } catch { step(null, "We couldn't reach a Bitcoin block explorer. Try again later."); return end("Not checked to the end"); }
    if (!b) { step(false, "The Bitcoin block doesn't contain it."); return end("No match"); }
    step(true, `Bitcoin block ${b.height.toLocaleString("en-US")} contains it.`); end(`Real, and unchanged since ${when(b.time)}`);
  } catch { end("The check stopped. Try again."); }
}
$("check").onsubmit = (e) => { e.preventDefault(); check($("text").value); };
$("file").onchange = async (e) => { const f = e.target.files[0]; if (!f) return; if (f.size > 5000) { $("out").hidden = false; $("steps").replaceChildren(); $("result").textContent = "This isn't an RC Lab receipt"; return; } $("text").value = await f.text(); check($("text").value); };

// A link from bodies.html, drawing.html or sims.html brings the receipt of a published design, or of a week's vote.
const q = new URLSearchParams(location.search), design = q.get("design"), week = q.get("week"), work = q.get("work"), one = /^[0-9a-f]{64}$/.test(design || "") ? `hash=${design}` : /^\d{4}-\d\d-\d\d$/.test(week || "") ? `week=${week}` : "";
if (one || /^[0-9a-f]{64}$/.test(work || "")) get(one ? `/designs?${one}` : `/work?hash=${work}`).then((r) => r.json()).then(({ list: [m] }) => { if (m) { $("text").value = m.text; check(m.text); } else { $("out").hidden = false; $("result").textContent = "This was taken back"; } }, () => {});

const name = (list, k, v) => list.find((x) => x[k] === v)?.name || v;
const STATE = { counts: "Confirmed. It counts toward your grade.", late: "Confirmed, but 5 owners said so before you.", other: "Most owners say the opposite.", waiting: "Waiting for more owners." };
Fits.ask().then(({ mine, help }) => {
  if (help.name) { $("grade").hidden = false; $("grade").textContent = Fits.grade(help); }
  $("none").hidden = mine.length > 0;
  $("mine").replaceChildren(...mine.map((m) => {
    const li = el("li", ""), s = el("span", `${name(Batteries.TRUCKS, "id", m.truck)}, ${when(m.at)}`), save = el("button", "Save receipt", { type: "button", onclick: () => Fits.receipt(m) }), test = el("button", "Check it", { type: "button", onclick: () => { $("text").value = m.text; check(m.text); $("out").scrollIntoView({ block: "center" }); } });
    s.prepend(el("b", `${name(Batteries.PACKS, "sku", m.pack)}: ${m.fits ? "it fit" : "it didn't fit"}`)); s.append(el("span", STATE[m.state], { className: "state" })); li.append(s, save, test); return li;
  }));
}, () => {});
get("/proofs").then((r) => r.json()).then(({ waiting, days }) => {
  if (waiting || !days.length) $("waiting").append(waiting ? ` ${waiting === 1 ? "1 fingerprint is" : waiting + " fingerprints are"} waiting for the next file.` : " There are none yet.");
  $("days").replaceChildren(...days.map((d) => {
    const li = el("li", ""), s = el("span", d.state === 2 ? `In Bitcoin block ${d.height.toLocaleString("en-US")}, ${when(d.time)}` : d.state ? "Sent, waiting for Bitcoin" : "Waiting to be sent"), f = `rc-lab-${d.day}.txt`;
    s.prepend(el("b", `${d.day}, ${d.n === 1 ? "1 fingerprint" : d.n + " fingerprints"}`)); li.append(s, link("File", `proofs/${d.day}.txt`, f)); if (d.state) li.append(link("Proof", `proofs/${d.day}.txt.ots`, f + ".ots")); return li;
  }));
}).catch(() => { $("waiting").textContent = "The list didn't load. Reload the page to try again."; });
