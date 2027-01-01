// Renders scenes.html frame by frame, then mixes narration and music. Usage: node video/render.js out.mp4 [stillSeconds...]
const { chromium } = require("playwright"), { spawn, execFileSync } = require("child_process"), fs = require("fs"), path = require("path");
const FPS = 30, N = 4, here = __dirname, out = path.resolve(process.argv[2]), tmp = fs.mkdtempSync(path.join(path.dirname(out), "r-"));
const ff = (a) => execFileSync("ffmpeg", ["-v", "error", "-y", ...a], { stdio: "inherit" });
(async () => {
  const b = await chromium.launch();
  const open = async () => { const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); p.on("pageerror", (e) => { console.error(e); process.exit(1); }); await p.goto("file://" + here + "/scenes.html"); await p.evaluate("ready"); return p; };
  const p0 = await open(), M = await p0.evaluate("META"), stills = process.argv.slice(3);
  if (stills.length) { for (const s of stills) { await p0.evaluate((t) => seek(t), +s); await p0.screenshot({ path: path.join(path.dirname(out), `still-${s}.png`) }); } console.log(M); fs.rmdirSync(tmp); return b.close(); }
  const total = Math.round(M.total * FPS), parts = [...Array(N).keys()].map((i) => path.join(tmp, i + ".mp4"));
  await Promise.all(parts.map(async (f, i) => {
    const p = i ? await open() : p0, a = Math.round(total * i / N), z = Math.round(total * (i + 1) / N);
    const e = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-r", FPS, "-i", "-", "-c:v", "libx264", "-threads", "1", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", f].map(String), { stdio: ["pipe", "inherit", "inherit"] });
    for (let n = a; n < z; n++) { await p.evaluate((t) => seek(t), n / FPS); if (!e.stdin.write(await p.screenshot({ type: "jpeg", quality: 92 }))) await new Promise((r) => e.stdin.once("drain", r)); }
    e.stdin.end(); await new Promise((r, j) => e.on("close", (c) => (c ? j(Error("ffmpeg " + c)) : r())));
  }));
  await b.close();
  fs.writeFileSync(path.join(tmp, "l.txt"), parts.map((f) => `file '${f}'`).join("\n"));
  const au = M.starts.map((_, i) => ["-i", path.join(here, "audio", i + 1 + ".mp3")]).flat();
  const fl = M.starts.map((s, i) => `[${i + 1}:a]aresample=48000,adelay=${Math.round(s * 1000)}:all=1[v${i}]`).join(";") +
    `;${M.starts.map((_, i) => `[v${i}]`).join("")}amix=inputs=7:normalize=0,apad=whole_dur=${M.total},aformat=channel_layouts=stereo,asplit[vo][key]` +
    `;[8:a]volume=0.15,atrim=0:${M.total},afade=t=out:st=${M.total - 2}:d=2[mu];[mu][key]sidechaincompress=threshold=0.03:ratio=5:attack=20:release=400[bed]` +
    `;[vo][bed]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]`;
  ff(["-f", "concat", "-safe", "0", "-i", path.join(tmp, "l.txt"), ...au, "-i", path.join(here, "audio", "music.mp3"), "-filter_complex", fl, "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t", String(M.total), "-movflags", "+faststart", out]);
  for (const f of [...parts, path.join(tmp, "l.txt")]) fs.unlinkSync(f);
  fs.rmdirSync(tmp);
})().catch((e) => { console.error(e); process.exit(1); });
