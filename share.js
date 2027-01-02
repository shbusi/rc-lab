// Talks to the server about shared work, for drawing.html and sims.html. Uses the same key as battery answers and body designs, which stays in this browser.
const Share = (() => {
  const SAID = { slow: "That's a lot at once. Try again in ten minutes.", full: "The list is full for now. Try again tomorrow.", blocked: "Contributions from this browser aren't accepted.", many: "You've reached the limit here. Take one back to add another.", name: "Pick a different nickname: letters and numbers, up to 12.", same: "That's already in the list.", base: "That version was taken back. Reload the page.", early: "Sizes A, B and C have to be confirmed first.", old: "The confirmed sizes have changed. Reload the page, then publish again.", far: "That's too far from the prediction to be the same setup. Check the unit and the inputs." };
  const el = (tag, text, more) => Object.assign(document.createElement(tag), { textContent: text ?? "" }, more), many = (n, w) => `${n.toLocaleString("en-US")} ${w}${n === 1 ? "" : "s"}`, when = (ms) => new Date(ms).toLocaleDateString(tongue(), { month: "short", day: "numeric", year: "numeric" });
  let T = (s) => s, tongue = () => "en-US"; // sims.html sets these to translate
  const speak = (t, l) => { T = t; tongue = l; };
  async function ask(method = "GET", q = "", b) {
    if (b?.by) b.by = b.by.normalize("NFD").replace(/\p{M}/gu, ""); // José is filed as JOSE
    const k = b ? Fits.own() : Fits.key(); let r, o; try { r = await fetch("/work" + q, { method, headers: { ...(k && { "x-player": k }), ...(b && { "content-type": "application/json" }) }, ...(b && { body: JSON.stringify(b) }) }); o = await r.json(); } catch { throw Error(T("That didn't go through. Check your connection and try again.")); }
    if (!r.ok) throw Object.assign(Error(T(SAID[o.error] || "That didn't save. Check what you entered.")), { why: o.error, to: o.to }); return o;
  }
  const nick = { get: () => { try { return localStorage.getItem("rc-nick") || ""; } catch { return ""; } }, set: (v) => { try { localStorage.setItem("rc-nick", v); } catch {} } };
  function save({ text, at }, name) { const u = URL.createObjectURL(new Blob([text], { type: "text/plain" })); el("a", "", { href: u, download: `rc-lab-${name}-${new Date(at).toISOString().slice(0, 10)}.txt` }).click(); setTimeout(() => URL.revokeObjectURL(u), 5000); }
  const mark = (m) => (m.block ? T("In Bitcoin block {0}", m.block.toLocaleString(tongue())).replace("{0}", m.block) : T("Waiting for Bitcoin"));
  const proof = (m) => el("a", T("Check record"), { href: `records.html?work=${m.hash}` });
  // Takes two taps, because it can't be undone.
  function back(m, done) { const b = el("button", T("Take back"), { type: "button" }); let sure = 0; b.onclick = async () => { if (!sure) { sure = 1; b.textContent = T("Tap again to take it back"); setTimeout(() => { sure = 0; b.textContent = T("Take back"); }, 4000); return; } b.disabled = true; try { done((await ask("DELETE", "", { hash: m.hash })).now); } catch (e) { b.disabled = false; b.textContent = e.message; } }; return b; }
  return { ask, el, many, when, nick, save, mark, proof, back, speak };
})();
