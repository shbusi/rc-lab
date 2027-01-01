// Counts each step once per browser. Sends only the step and where it happened, never anything a visitor typed.
function count(step, what) {
  const key = "rc-count-" + step + "-" + what;
  try { if (localStorage.getItem(key)) return; localStorage.setItem(key, "1"); } catch { return; }
  fetch("/count", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ step, what }), keepalive: true }).catch(() => {});
}
{ // <script src="count.js" data-page="gearing"> counts a visit and the first click through to a shop.
  const page = document.currentScript.dataset.page;
  if (page) {
    count("visit", page);
    addEventListener("click", (e) => { const a = e.target.closest?.("a[href^=http]"); if (a && a.host !== location.host) count("shop", page); });
  }
}
