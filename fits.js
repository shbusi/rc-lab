// Talks to the server about owners' answers, for battery-finder.html and records.html. The key stays in this browser.
const Fits = (() => {
  const KEY = "rc-owner", read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const key = () => { let k = read(); if (!k) { k = crypto.randomUUID(); localStorage.setItem(KEY, k); } return k; };
  async function ask(method = "GET", body) {
    const k = body ? key() : read(), r = await fetch("/fits", { method, headers: { ...(k && { "x-player": k }), ...(body && { "content-type": "application/json" }) }, ...(body && { body: JSON.stringify(body) }) });
    const o = await r.json(); if (!r.ok) throw Error(o.error === "slow" ? "That's a lot of answers at once. Try again in ten minutes." : o.error === "blocked" ? "Answers from this browser aren't accepted." : "That didn't save. Try again."); return o;
  }
  const NEED = 3; // owners who must agree, and at least three out of four
  const say = ([yes, no] = [0, 0]) => { const n = yes + no, who = (x) => (x === 1 ? "1 owner says" : `${x} owners say`); return !n ? "" : yes >= NEED && yes >= n * 0.75 ? `Confirmed: ${yes} of ${n} owners say it fits.` : no >= NEED && no >= n * 0.75 ? `Warning: ${no} of ${n} owners say it doesn't fit.` : yes && no ? `${who(yes)} it fits, ${no} ${no === 1 ? "says" : "say"} it doesn't.` : `${who(n)} it ${yes ? "fits" : "doesn't fit"}.`; };
  function receipt(m) { const a = document.createElement("a"), u = URL.createObjectURL(new Blob([m.text], { type: "text/plain" })); a.href = u; a.download = `rc-lab-${m.pack}-${new Date(m.at).toISOString().slice(0, 10)}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); }
  return { ask, say, receipt };
})();
if (typeof module !== "undefined") module.exports = Fits;
