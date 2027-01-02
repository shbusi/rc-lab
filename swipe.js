// Rules for the swipe game: what a crate holds, what three of the same make, and what a job asks for. Used by swipe.html and swipe.test.js.
(function (root) {
  const GRADES = ["Plastic", "Steel", "Aluminum", "Titanium"], KINDS = [["arm", "arms"], ["shock", "shocks"], ["motor", "motor"], ["wheel", "wheels"], ["body", "body"], ["bumper", "bumpers"]];
  const TOPS = ["Traffic cone", "Rubber duck", "Burger", "Donut", "Cactus", "Wrench", "Shark fin", "Rocket", "Robot", "Dinosaur", "Trophy", "Crown"];
  // Every part, in the order of the collection. An id is also the name of its model and its picture.
  const ITEMS = [...KINDS.flatMap(([slot, name]) => GRADES.map((g, i) => ({ id: slot + i, slot, grade: i, tier: i, name: `${g} ${name}` }))), ...["Battery pack", "Hydrogen cell"].map((name, i) => ({ id: "power" + i, slot: "power", tier: 4, name })), ...TOPS.map((name, i) => ({ id: "top" + (i + 1), slot: "top", tier: 5, name }))];
  const ITEM = Object.fromEntries(ITEMS.map((i) => [i.id, i])), SLOTS = [...KINDS.map((k) => k[0]), "power", "top"];
  const CARDS = 10, ROOM = 3, SAME = 3, COLORS = 6;
  const ODDS = [50, 31, 13, 2, 1, 3], GOLD = [0, 0, 64, 12, 8, 16]; // out of 100, by tier: four grades, power, toppers
  // The frame comes with a battery pack. The rest has to be found.
  const fresh = () => ({ own: { power0: 1 }, fit: { power: "power0" }, color: 0, crates: 0, jobs: 0, gold: false, job: null, deal: null });
  const found = (s) => ITEMS.filter((i) => s.own[i.id]).length, whole = (s) => SLOTS.every((k) => k === "top" || s.fit[k]);
  // A part is worth finding if you don't have it, or if copies of it still lead to the titanium one.
  const useful = (s, i) => !s.own[i.id] || (i.tier < 3 && !s.own[i.slot + 3]);
  const pick = (list, weight, rnd) => { let n = rnd() * list.reduce((t, x) => t + weight(x), 0); const at = list.findIndex((x) => (n -= weight(x)) < 0); return list.at(at); };
  function draw(s, out, odds, rnd) {
    const left = ITEMS.filter((i) => odds[i.tier] && useful(s, i) && !(i.tier > 2 && out.includes(i.id))); if (!left.length) return null;
    const tier = pick([...new Set(left.map((i) => i.tier))], (t) => odds[t], rnd);
    return pick(left.filter((i) => i.tier === tier), (i) => (s.fit[i.slot] ? 1 : 3), rnd).id; // an empty place on the truck is filled sooner
  }
  // The cards in a crate are settled when it opens, so a reload can't change them. Every crate has something better than steel, as long as any is left.
  function open(s, rnd) {
    const out = []; while (out.length < CARDS) { const id = (s.gold && draw(s, out, GOLD, rnd)) || draw(s, out, ODDS, rnd); if (!id) break; out.push(id); }
    if (out.length && !out.some((id) => ITEM[id].tier > 1)) { const id = draw(s, out, GOLD, rnd); if (id) out[Math.floor(rnd() * out.length)] = id; }
    s.crates++; s.gold = false; s.deal = { cards: out, at: 0, kept: [], made: [] }; return s.deal;
  }
  // Three of the same become the next grade, and you still have one. Returns what was made.
  function add(s, id) { s.own[id] = (s.own[id] || 0) + 1; const i = ITEM[id]; if (!(i.tier < 3) || s.own[id] < SAME) return []; s.own[id] = 1; const up = i.slot + (i.grade + 1); return [up, ...add(s, up)]; }
  const wanted = (s, slot) => s.job?.find((id) => ITEM[id].slot === slot);
  // A new part goes straight on if its place is empty or it is better, unless the job needs the one that's on.
  const better = (s, id) => { const i = ITEM[id], on = s.fit[i.slot], want = wanted(s, i.slot); return !on || want === id || (i.tier < 4 && i.tier > ITEM[on].tier && want !== on); };
  function take(s, yes) { // answers the card on top: keep it or skip it
    const d = s.deal, id = d.cards[d.at++], fitted = []; let made = [];
    if (yes) { made = add(s, id); d.kept.push(id); d.made.push(...made); for (const x of [id, ...made]) if (better(s, x)) { s.fit[ITEM[x].slot] = x; fitted.push(x); } }
    return { id, made, fitted, over: d.at >= d.cards.length || d.kept.length >= ROOM };
  }
  // A job asks for a truck with exactly these parts. The first is usually one you still have to find, the others are ones you have.
  function newJob(s, rnd) {
    const size = Math.min(4, 2 + Math.floor(s.jobs / 2)), out = [], any = (list) => { if (list.length) out.push(pick(list, () => 1, rnd).id); }, free = (i) => !out.some((id) => ITEM[id].slot === i.slot);
    const next = ITEMS.filter((i) => !s.own[i.id] && i.tier !== 5 && (i.tier === 4 || i.grade === 0 || s.own[i.slot + (i.grade - 1)])), easy = next.filter((i) => i.tier !== 3); any(easy.length ? easy : next);
    while (out.length < size) { const have = ITEMS.filter((i) => s.own[i.id] && free(i)); if (!have.length) break; const off = have.filter((i) => s.fit[i.slot] !== i.id); any(off.length ? off : have); }
    return (s.job = out);
  }
  const ready = (s) => !!s.job?.length && s.job.every((id) => s.fit[ITEM[id].slot] === id);
  const deliver = (s, rnd) => { if (!ready(s)) return false; s.jobs++; s.gold = true; newJob(s, rnd); return true; };
  // A saved game, with anything that doesn't belong left out.
  function read(o) {
    const s = fresh(), n = (v) => (Number.isInteger(v) && v > 0 ? v : 0), ids = (a) => (Array.isArray(a) ? a.filter((id) => ITEM[id]) : []);
    for (const i of ITEMS) if (n(o?.own?.[i.id])) s.own[i.id] = o.own[i.id]; for (const k of SLOTS) { const id = o?.fit?.[k]; if (s.own[id] && ITEM[id].slot === k) s.fit[k] = id; }
    s.color = n(o?.color) < COLORS ? n(o?.color) : 0; s.crates = n(o?.crates); s.jobs = n(o?.jobs); s.gold = o?.gold === true; if (ids(o?.job).length) s.job = ids(o.job).filter((id, i, a) => a.findIndex((x) => ITEM[x].slot === ITEM[id].slot) === i);
    const d = o?.deal, cards = ids(d?.cards), kept = ids(d?.kept); if (cards.length && n(d.at) < cards.length && kept.length < ROOM) s.deal = { cards, at: n(d.at), kept, made: ids(d.made) }; return s;
  }
  const api = { GRADES, ITEMS, ITEM, SLOTS, CARDS, ROOM, SAME, COLORS, ODDS, fresh, found, whole, useful, open, add, take, wanted, newJob, ready, deliver, read };
  if (typeof module !== "undefined") module.exports = api; else root.Swipe = api;
})(this);
