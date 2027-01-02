// Reads, joins and writes OpenTimestamps proofs (.ots): a chain of small steps from a file's SHA-256 to a Bitcoin block.
// Used by the Worker, by records.html in the browser, and by records.test.js. Format: https://opentimestamps.org
export const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
export const unhex = (s) => Uint8Array.from(s.match(/../g) || [], (x) => parseInt(x, 16));
export const sha256 = async (b) => new Uint8Array(await crypto.subtle.digest("SHA-256", typeof b === "string" ? new TextEncoder().encode(b) : b));
export const join = (...l) => { const out = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of l) { out.set(x, i); i += x.length; } return out; };
const HEAD = join(unhex("00"), new TextEncoder().encode("OpenTimestamps"), unhex("0000"), new TextEncoder().encode("Proof"), unhex("00bf89e2e884e89294"), unhex("01"), unhex("08")); // version 1, SHA-256
const PENDING = "83dfe30d2ef90c8e", BITCOIN = "0588960d73d71901", SHA = 0x08, APPEND = 0xf0, PREPEND = 0xf1;
const uint = (n) => { const out = []; do { out.push((n % 128) + (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n); return Uint8Array.from(out); };

function reader(b) {
  let i = 0; const take = (n) => { if (i + n > b.length) throw Error("The proof is cut short"); i += n; return b.subarray(i - n, i); };
  const num = () => { let n = 0, k = 1, x; do { x = take(1)[0]; n += (x & 127) * k; k *= 128; if (k > 2 ** 42) throw Error("Number too long"); } while (x & 128); return n; };
  return { take, num, bytes: () => { const n = num(); if (n > 8192) throw Error("Step too long"); return take(n); }, done: () => i === b.length };
}
// A node is a point in the chain: `marks` says what vouches for it, `steps` lead on from it.
function node(r, depth = 0) {
  if (depth > 400) throw Error("Proof too deep");
  const n = { marks: [], steps: [] };
  const item = (tag) => {
    if (tag === 0) { const kind = hex(r.take(8)), data = r.bytes(); n.marks.push({ kind, data }); return; }
    if (![SHA, APPEND, PREPEND].includes(tag)) throw Error("Unknown step in the proof");
    const arg = tag === SHA ? null : r.bytes(); n.steps.push({ tag, arg, to: node(r, depth + 1) });
  };
  let tag = r.take(1)[0]; while (tag === 0xff) { item(r.take(1)[0]); tag = r.take(1)[0]; } item(tag); return n;
}
const whole = (b, from) => { const r = reader(b), n = from(r); if (!r.done()) throw Error("Extra bytes after the proof"); return n; };
export const parse = (b) => whole(b, (r) => node(r));
export const write = (n) => {
  const items = [...n.marks.map((m) => join(Uint8Array.of(0), unhex(m.kind), uint(m.data.length), m.data)), ...n.steps.map((s) => join(Uint8Array.of(s.tag), s.arg ? join(uint(s.arg.length), s.arg) : new Uint8Array(), write(s.to)))];
  return join(...items.map((x, i) => (i < items.length - 1 ? join(Uint8Array.of(0xff), x) : x)));
};
export const merge = (a, b) => { a.marks.push(...b.marks); a.steps.push(...b.steps); return a; };
// The .ots file: which digest it is for, then the chain.
export const pack = (digest, n) => join(HEAD, digest, write(n));
export const unpack = (b) => whole(b, (r) => { if (hex(r.take(HEAD.length)) !== hex(HEAD)) throw Error("Not a proof file"); return { digest: r.take(32).slice(), chain: node(r) }; });
// Works the chain out, step by step. Gives every mark with the value it vouches for.
export async function marks(n, value) {
  const out = n.marks.map((m) => { const r = reader(m.data); return m.kind === PENDING ? { at: n, mark: m, value, calendar: new TextDecoder().decode(r.bytes()) } : m.kind === BITCOIN ? { at: n, mark: m, value, block: r.num() } : { at: n, mark: m, value }; });
  for (const s of n.steps) out.push(...(await marks(s.to, s.tag === SHA ? await sha256(value) : s.tag === APPEND ? join(value, s.arg) : join(s.arg, value))));
  return out;
}
// A block's own summary of its contents, from a public block explorer. Two are asked in turn.
export async function block(height, get = fetch) {
  for (const host of ["https://blockstream.info/api", "https://mempool.space/api"]) try {
    const h = await get(`${host}/block-height/${height}`); if (!h.ok) continue;
    const id = (await h.text()).trim(); if (!/^[0-9a-f]{64}$/.test(id)) continue;
    const r = await get(`${host}/block/${id}`); if (!r.ok) continue;
    const b = await r.json(); if (b.height === height && /^[0-9a-f]{64}$/.test(b.merkle_root)) return { root: b.merkle_root, time: b.timestamp * 1000, id };
  } catch {}
  return null;
}
// The earliest Bitcoin block that really holds this digest, or null. Throws when no explorer answers.
export async function inBitcoin(chain, digest, get = fetch) {
  let best = null;
  for (const m of (await marks(chain, digest)).filter((x) => x.block !== undefined).sort((a, b) => a.block - b.block)) {
    const b = await block(m.block, get); if (!b) throw Error("No block explorer answered");
    if (b.root === hex(m.value.slice().reverse())) { best = { height: m.block, time: b.time, id: b.id }; break; }
  }
  return best;
}
