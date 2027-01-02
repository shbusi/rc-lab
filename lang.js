// Languages for a page. The English text itself is the key, so a missing translation shows English. Loaded in the head with data-words="sims", which reads lang/sims-<language>.js.
// Mark text with data-t (its HTML is the key) and aria-labels with data-l. Scripts use T("text with {0}", value) and F(number, digits).
const Lang = (() => {
  const NAMES = { en: "English", es: "Español", pt: "Português", fr: "Français", de: "Deutsch", ko: "한국어", ja: "日本語", zh: "简体中文" };
  if (typeof document === "undefined") return { NAMES };
  const dir = document.currentScript.dataset.words, root = document.documentElement, all = { en: {} }, first = new Map(), q = new URLSearchParams(location.search).get("lang"), has = (l) => Object.hasOwn(NAMES, l);
  let now = "en"; const stored = () => { try { return localStorage.getItem("rc-lang"); } catch { return null; } };
  const want = [q, stored(), ...(navigator.languages || []).map((l) => l.slice(0, 2).toLowerCase())].find((l) => l && has(l)) || "en";
  const T = (s, ...v) => (all[now][s] ?? s).replace(/\{(\d)\}/g, (_, i) => v[i]);
  const F = (v, digits) => v.toLocaleString(now, { useGrouping: false, ...(digits === undefined ? { maximumSignificantDigits: 6 } : { minimumFractionDigits: digits, maximumFractionDigits: digits }) });
  const load = (l) => all[l] ? Promise.resolve() : new Promise((ok, no) => { document.head.append(Object.assign(document.createElement("script"), { src: `lang/${dir}-${l}.js`, onload: ok, onerror: no })); });
  const orig = (k, get) => first.get(k) ?? (first.set(k, get()), first.get(k));
  function paint() {
    root.lang = now === "zh" ? "zh-Hans" : now; document.title = T(orig("title", () => document.title));
    const d = document.querySelector('meta[name="description"]'), c = document.querySelector('link[rel="canonical"]'); d.content = T(orig("about", () => d.content)); c.href = orig("link", () => c.href) + (now === "en" ? "" : `?lang=${now}`);
    for (const e of document.querySelectorAll("[data-t]")) e.innerHTML = T(orig(e, () => e.innerHTML)); for (const e of document.querySelectorAll("[data-l]")) e.ariaLabel = T(orig(e, () => e.ariaLabel));
    for (const e of document.querySelectorAll("[data-not-en]")) e.hidden = now === "en";
  }
  async function set(l) { try { await load(l); now = l; } catch { now = "en"; } root.classList.remove("wait"); paint(); }
  // Puts the choices into a <select>, then calls `draw` now and after every change.
  async function start(box, draw) {
    box.append(...Object.entries(NAMES).map(([v, t]) => Object.assign(document.createElement("option"), { value: v, textContent: t, lang: v }))); await set(want); box.value = now; draw();
    box.onchange = async () => { const l = box.value; await set(l); box.value = now; try { localStorage.setItem("rc-lang", now); } catch {} const u = new URL(location); u.searchParams.set("lang", now); history.replaceState(null, "", u); draw(); };
  }
  if (want !== "en") { root.classList.add("wait"); load(want).catch(() => {}); }
  return { NAMES, T, F, start, get now() { return now; }, add: (l, w) => (all[l] = w) };
})();
if (typeof module !== "undefined") module.exports = Lang;
