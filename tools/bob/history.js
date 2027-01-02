#!/usr/bin/env node
/* The history of a design: what was asked, what changed, which code and which Bob made it, and a picture of each step from the same place.

   tools/bob/history.js add <series> <version> --asked "..." --changed "..." --decision "..." [--commit REV] [--glb FILE --look FILE] [--bob 2.0] [--note "..."]
   tools/bob/history.js page <out.html>                     one page for the owner, with a slider between any two versions
   tools/bob/history.js code <series> <version> <folder>    the code of that version, to look at or to bring back; nothing in the repository changes
   tools/bob/history.js check <series> <version> <file.glb> is this model, made again, still the same shape?

   Commit first: a version points at the last commit that changed its code. The picture is the game itself as of that commit, taken out of git.
   --glb puts a model that is not in the game yet on the truck, and --look gives the changes to build-scene.js that it needs, as [[old, new], ...].
   The repository is public: write `asked` as a short summary, without personal details. Needs Playwright. */
const fs = require("fs"), os = require("os"), path = require("path"), http = require("http"), crypto = require("crypto"), { execFileSync } = require("child_process");
const ROOT = path.resolve(__dirname, "../.."), OUT = path.join(__dirname, "history"), BOOK = path.join(OUT, "history.json");
// up: the grades of arms, shocks, motor, wheels, body and bumper. A view is where the camera stands, what it looks at, and its angle. Keep them: old pictures can't be compared otherwise.
const SERIES = {
  tire: { title: "타이어", nodes: ["tire"], up: [1, 1, 1, 1, 2, 1], code: ["tools/bob/tire.py", "build-scene.js"], views: { "가까이": [[24, 13, 36], [15.5, 5.6, 13], 21], "트레드": [[40, 13, 30], [17, 6, 13], 17], "전체": [[62, 30, 66], [1, 8.5, 0], 26] } },
  body: { title: "차체", nodes: ["body2"], up: [1, 1, 1, 1, 2, 1], code: ["tools/bob/parts.py", "build-scene.js"], views: { "앞": [[62, 30, 66], [1, 8.5, 0], 26], "뒤": [[-70, 30, -56], [-1, 9, 0], 26], "얼굴": [[44, 16, 24], [20, 10, 2], 28] } },
};
const git = (...a) => execFileSync("git", ["-C", ROOT, ...a], { encoding: "utf8", maxBuffer: 1 << 28 }).trim(), book = () => (fs.existsSync(BOOK) ? JSON.parse(fs.readFileSync(BOOK, "utf8")) : {});
const stop = (why) => { console.error(why); process.exit(1); }, esc = (s) => s.replace(/[&<>"]/g, (c) => "&#" + c.charCodeAt(0) + ";");

// Size, triangles and a fingerprint of the points of some parts in a GLB.
function measure(file, nodes) {
  const b = fs.readFileSync(file), n = b.readUInt32LE(12), j = JSON.parse(b.toString("utf8", 20, 20 + n)), sum = crypto.createHash("sha256"), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let triangles = 0, any = false;
  const raw = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], at = 28 + n + (v.byteOffset || 0) + (a.byteOffset || 0); return b.subarray(at, at + a.count * { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type] * { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }[a.componentType]); };
  for (const o of j.nodes) if (nodes.includes(o.name)) { any = true; for (const p of j.meshes[o.mesh].primitives) { const a = j.accessors[p.attributes.POSITION]; triangles += j.accessors[p.indices].count / 3; sum.update(j.materials[p.material].name).update(raw(p.attributes.POSITION)).update(raw(p.indices)); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], a.min[k]); hi[k] = Math.max(hi[k], a.max[k]); } } }
  return any ? { triangles, size: hi.map((v, k) => +(v - lo[k]).toFixed(1)), shape: sum.digest("hex").slice(0, 16) } : null;
}
// The game as it was, in a folder of its own.
function site(commit) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), "history-")), tar = execFileSync("git", ["-C", ROOT, "archive", commit], { maxBuffer: 1 << 29 }); execFileSync("tar", ["-x", "-C", dir], { input: tar }); return dir; }
async function shoot(dir, s, glb, look) {
  const { chromium } = require("playwright"), TYPES = { html: "text/html;charset=utf-8", js: "text/javascript", css: "text/css" };
  const swap = (text, a, b) => { if (text.split(a).length !== 2) stop(`build-scene.js of that commit has no single "${a.slice(0, 60)}"`); return text.replace(a, () => b); };
  const server = http.createServer((q, r) => { const u = q.url.split("?")[0].slice(1);
    if (u === "stage") { r.writeHead(200, { "content-type": TYPES.html }); return r.end('<link rel="stylesheet" href="site.css"><canvas id="c" style="width:900px;height:540px"></canvas><script src="build.js"></script><script src="bodies.js"></script>'); }
    const f = u === "new.glb" ? glb : path.join(dir, path.normalize("/" + u)); if (!f || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } let b = fs.readFileSync(f);
    if (u === "build-scene.js") { b = b.toString(); for (const [x, y] of look) b = swap(b, x, y); b = swap(b, "cam.position.set(62, 34, 72); cam.lookAt(1, 9.5, 0);", "cam.fov = window.shot[2]; cam.updateProjectionMatrix(); cam.position.set(...window.shot[0]); cam.lookAt(...window.shot[1]);"); }
    r.writeHead(200, { "content-type": TYPES[u.split(".").pop()] || "application/octet-stream" }); r.end(b); });
  await new Promise((f) => server.listen(0, "127.0.0.1", f)); const browser = await chromium.launch(), out = {};
  try {
    const p = await browser.newPage({ viewport: { width: 950, height: 600 } }); p.on("pageerror", (e) => stop("The page failed: " + e.message)); await p.goto(`http://127.0.0.1:${server.address().port}/stage`);
    await p.evaluate(async ({ up, extra }) => { const B = await import("/build-scene.js"); await B.loadKit(); if (extra) await B.loadKit("/new.glb"); const b = Build.fresh(); Object.assign(b, { on: Build.PARTS.map((x) => x.id), up, color: 0, name: "" }); const no = () => {}; window.stage = B.scene(document.getElementById("c"), { free: () => false, pick: no, place: no, miss: no, tap: no, sized: no }); stage.load(b); }, { up: s.up, extra: !!glb });
    await p.waitForTimeout(600);
    for (const [name, shot] of Object.entries(s.views)) { const d = await p.evaluate((shot) => { window.shot = shot; const big = stage.photo(2000, 1200), c = document.createElement("canvas"); c.width = 1000; c.height = 600; const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(big, 0, 0, 1000, 600); return c.toDataURL("image/webp", 0.88); }, shot); out[name] = Buffer.from(d.split(",")[1], "base64"); }
  } finally { await browser.close(); server.closeAllConnections(); server.close(); }
  return out;
}
const pictures = (k, v) => Object.keys(SERIES[k].views).map((_, i) => `${k}-${v}-${i + 1}.webp`);
function readme(all) {
  const out = ["# 디자인 이력", "", "부품마다 무엇을 요청했고, 무엇이 바뀌었고, 어떻게 보이는지 적습니다. 그림은 그 시점의 게임을 깃에서 꺼내 늘 같은 자리에서 찍은 것입니다. `tools/bob/history.js`가 이 문서를 만듭니다."];
  for (const [k, list] of Object.entries(all)) { const s = SERIES[k]; out.push("", `## ${s.title}`);
    for (const e of [...list].reverse()) { const m = e.model;
      out.push("", `### ${s.title} ${e.version} · ${e.decision}`, "", `${e.date} · ${e.bob ? "Bob " + e.bob : "Bob 없이 브라우저에서 그림"} · 커밋 \`${e.commit.slice(0, 10)}\``, "", `- **요청:** ${e.asked}`, `- **바꾼 것:** ${e.changed}`, ...(e.note ? [`- **메모:** ${e.note}`] : []), ...(m ? [`- **모델:** 삼각형 ${m.triangles.toLocaleString("en")}개, 크기 ${m.size.join(" × ")}, 모양 지문 \`${m.shape}\``] : []), `- **코드:** ${e.code.map((c) => "`" + c + "`").join(", ")}`, "", "| " + Object.keys(s.views).join(" | ") + " |", "|" + "---|".repeat(Object.keys(s.views).length), "| " + pictures(k, e.version).map((f, i) => `![${s.title} ${e.version}, ${Object.keys(s.views)[i]}](${f})`).join(" | ") + " |"); } }
  fs.writeFileSync(path.join(OUT, "README.md"), out.join("\n") + "\n");
}
function page(all, file) {
  const data = Object.entries(all).map(([k, list]) => ({ title: SERIES[k].title, views: Object.keys(SERIES[k].views), list: list.map((e) => ({ ...e, pics: pictures(k, e.version).map((f) => "data:image/webp;base64," + fs.readFileSync(path.join(OUT, f)).toString("base64")) })) }));
  fs.writeFileSync(file, fs.readFileSync(path.join(__dirname, "history-page.html"), "utf8").replace("/*DATA*/[]", () => JSON.stringify(data).replace(/</g, "\\u003c")));
}
async function main([what, k, v, ...rest]) {
  const all = book(), find = () => all[k]?.find((e) => e.version === v) || stop(`No ${k} ${v}. There are: ${Object.entries(all).map(([a, l]) => a + " " + l.map((e) => e.version).join(", ")).join("; ")}`);
  if (what === "page" && k) return page(all, k);
  if (what === "code" && rest[0]) { const e = find(), to = path.resolve(rest[0]); if (fs.existsSync(to) && fs.readdirSync(to).length) stop("That folder is not empty."); for (const f of e.code) { const t = path.join(to, f); fs.mkdirSync(path.dirname(t), { recursive: true }); fs.writeFileSync(t, execFileSync("git", ["-C", ROOT, "show", `${e.commit}:${f}`], { maxBuffer: 1 << 28 })); } return console.log(`${e.code.length} files of ${k} ${v} are in ${to}`); }
  if (what === "check" && rest[0]) { const e = find(), m = measure(rest[0], SERIES[k].nodes); if (!e.model) stop("That version has no model of its own."); if (m?.shape !== e.model.shape) stop(`Another shape: ${JSON.stringify(m)}, not ${JSON.stringify(e.model)}`); return console.log("The same shape, point for point."); }
  if (what !== "add" || !SERIES[k] || !/^[a-z0-9-]+$/.test(v || "")) stop(fs.readFileSync(__filename, "utf8").match(/\/\*([\s\S]*?)\*\//)[1]);
  const o = {}; for (let i = 0; i < rest.length; i += 2) { if (!/^--(asked|changed|decision|note|commit|glb|look|bob|code)$/.test(rest[i]) || rest[i + 1] === undefined) stop("Unknown: " + rest[i]); o[rest[i].slice(2)] = rest[i + 1]; }
  for (const need of ["asked", "changed", "decision"]) if (!o[need]) stop(`--${need} is missing`);
  if (all[k]?.some((e) => e.version === v)) stop(`${k} ${v} is there already. A version is not changed later: add a new one.`);
  const s = SERIES[k], code = o.code ? o.code.split(",") : s.code; if (!o.commit && git("status", "--porcelain", "--", ...code)) stop("Commit the code first: " + code.join(", "));
  const commit = git("rev-parse", o.commit || "HEAD"), dir = site(commit);
  try {
    const last = git("log", "-1", "--format=%H", commit, "--", ...code), has = code.filter((f) => fs.existsSync(path.join(dir, f))), pics = await shoot(dir, s, o.glb && path.resolve(o.glb), o.look ? JSON.parse(fs.readFileSync(o.look, "utf8")) : []);
    fs.mkdirSync(OUT, { recursive: true }); Object.values(pics).forEach((b, i) => fs.writeFileSync(path.join(OUT, pictures(k, v)[i]), b)); const model = measure(o.glb || path.join(dir, "models/truck-parts.glb"), s.nodes);
    (all[k] ||= []).push({ version: v, date: git("log", "-1", "--format=%cs", last), decision: o.decision, asked: o.asked, changed: o.changed, ...(o.note && { note: o.note }), bob: model ? o.bob || "2.0" : null, commit: last, code: has, model });
    fs.writeFileSync(BOOK, JSON.stringify(all, null, 1) + "\n"); readme(all); console.log(`${s.title} ${v}:`, JSON.stringify(model));
  } finally { fs.rmSync(dir, { recursive: true }); }
}
if (require.main === module) main(process.argv.slice(2)); else module.exports = { book, pictures, OUT, ROOT, measure };
