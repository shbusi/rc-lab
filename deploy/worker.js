// Serves the site from files bundled into the Worker (see deploy.sh).
import html from "./index.html";
import repair from "./repair-costs.html";
import parts from "./parts.js.txt";
import crash from "./crash.jpg.bin";
import battery from "./battery-finder.html";
import batteries from "./batteries.js.txt";
import batteryImg from "./battery.jpg.bin";
import gear from "./gear.js.txt";
import hero from "./hero.jpg.bin";
import heat from "./heat.jpg.bin";
import bench from "./bench.jpg.bin";
import i32 from "./icon-32.png.bin";
import i180 from "./icon-180.png.bin";
const F = {
  "/": [html, "text/html; charset=utf-8"],
  "/repair-costs.html": [repair, "text/html; charset=utf-8"],
  "/parts.js": [parts, "text/javascript; charset=utf-8"],
  "/img/crash.jpg": [crash, "image/jpeg"],
  "/battery-finder.html": [battery, "text/html; charset=utf-8"],
  "/batteries.js": [batteries, "text/javascript; charset=utf-8"],
  "/img/battery.jpg": [batteryImg, "image/jpeg"],
  "/gear.js": [gear, "text/javascript; charset=utf-8"],
  "/img/hero.jpg": [hero, "image/jpeg"],
  "/img/heat.jpg": [heat, "image/jpeg"],
  "/img/bench.jpg": [bench, "image/jpeg"],
  "/img/icon-32.png": [i32, "image/png"],
  "/img/icon-180.png": [i180, "image/png"],
};
export default {
  fetch(req) {
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
    const u = new URL(req.url);
    if (u.hostname.endsWith(".workers.dev")) return Response.redirect("https://rc.trovanc.com" + u.pathname + u.search, 301);
    const p = u.pathname, f = F[p === "/index.html" ? "/" : p === "/repair-costs" || p === "/battery-finder" ? p + ".html" : p];
    if (!f) return new Response("Not found", { status: 404 });
    return new Response(req.method === "HEAD" ? null : f[0], { headers: {
      "content-type": f[1], "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin",
      "cache-control": p.startsWith("/img/") ? "public, max-age=86400" : "public, max-age=300" } });
  },
};
