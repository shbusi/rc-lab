// Talks to the server about owners' answers, for battery-finder.html and records.html. The key stays in this browser.
const Fits = (() => {
  const KEY = "rc-owner", read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const key = () => { let k = read(); if (!k) { k = crypto.randomUUID(); localStorage.setItem(KEY, k); } return k; };
  async function ask(method = "GET", body) {
    const k = body ? key() : read(), r = await fetch("/fits", { method, headers: { ...(k && { "x-player": k }), ...(body && { "content-type": "application/json" }) }, ...(body && { body: JSON.stringify(body) }) });
    const o = await r.json(); if (!r.ok) throw Error(o.error === "slow" ? "That's a lot of answers at once. Try again in ten minutes." : o.error === "many" ? "You've reached 20 answers. Take one back to add another." : o.error === "blocked" ? "Answers from this browser aren't accepted." : "That didn't save. Try again."); return o;
  }
  const settled = (...c) => (typeof module !== "undefined" ? require("./batteries.js") : Batteries).settled(...c);
  const say = ([yes, no] = [0, 0]) => { const n = yes + no, who = (x) => (x === 1 ? "1 owner says" : `${x} owners say`); return !n ? "" : settled(yes, no) === "fits" ? `Confirmed: ${yes} of ${n} owners say it fits.` : settled(yes, no) === "no" ? `Warning: ${no} of ${n} owners say it doesn't fit.` : yes && no ? `${who(yes)} it fits, ${no} ${no === 1 ? "says" : "say"} it doesn't.` : `${who(n)} it ${yes ? "fits" : "doesn't fit"}.`; };
  function receipt(m) { const a = document.createElement("a"), u = URL.createObjectURL(new Blob([m.text], { type: "text/plain" })); a.href = u; a.download = `rc-lab-${m.pack}-${new Date(m.at).toISOString().slice(0, 10)}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); }
  // Your grade, and what the next one takes.
  const grade = (h) => (!h?.name ? "" : `You're ${/^[AEIOU]/.test(h.name) ? "an" : "a"} ${h.name}${h.n ? `, with ${h.n} confirmed ${h.n === 1 ? "answer" : "answers"}` : ""}.${h.next ? ` ${h.next.at - h.n} more confirmed ${h.next.at - h.n === 1 ? "answer makes" : "answers make"} you ${/^[AEIOU]/.test(h.next.name) ? "an" : "a"} ${h.next.name}.` : ""}`);
  return { ask, say, grade, receipt, key: read, own: key };
})();
if (typeof module !== "undefined") module.exports = Fits;
