const test = require("node:test"), assert = require("node:assert"), { DatabaseSync } = require("node:sqlite"), B = require("./build.js");
const NOW = Date.parse("2027-01-06T12:00:00Z"), WEEK = 7 * 864e5;
const link = (x = {}) => B.encode({ ...B.fresh(), name: "RILEY", mesh: 50, turns: Object.fromEntries(B.TURNS.map((t) => [t, 70])), on: B.PARTS.map((p) => p.id), ...x });
async function start() { const m = await import("./deploy/board.js"), db = new DatabaseSync(":memory:"); return { ...m, board: m.makeBoard((q, ...a) => db.prepare(q).all(...a).map((r) => ({ ...r })), B) }; }

test("a week starts on Monday", async () => {
  const { monday } = await start(); for (const [d, w] of [["2027-01-04T00:00:00Z", "2027-01-04"], ["2027-01-03T23:59:59Z", "2026-12-28"], ["2027-01-10T23:59:59Z", "2027-01-04"]]) assert.equal(monday(Date.parse(d)), w);
});
test("the best drive of the week counts, and the earlier one wins a tie", async () => {
  const { board } = await start();
  board.add("a", link(), [[10, 2, 1]], NOW); board.add("b", link({ name: "JO", topper: 3, rank: 2 }), [[20, 2, 1]], NOW + 1);
  let v = board.add("a", link(), [[5, 0, 0]], NOW + 2); assert.deepEqual(v.me, { place: 2, score: 19 }); assert.equal(v.of, 2);
  v = board.add("a", link({ name: "RILEY 2" }), [[20, 2, 1]], NOW + 3); assert.deepEqual(v.top.map((r) => [r.name, r.score, r.me]), [["JO", 29, false], ["RILEY 2", 29, true]]); assert.equal(v.me.place, 2);
  assert.ok(!("who" in v.top[0]), "ids stay private"); assert.equal(v.top[0].topper, 3);
});
test("a new week starts empty and shows last week's top three", async () => {
  const { board } = await start(); for (const [i, n] of [4, 9, 7, 1].entries()) board.add("p" + i, link({ name: "P" + i }), [[n, 0, 0]], NOW);
  const v = board.view("p3", NOW + WEEK); assert.equal(v.top.length, 0); assert.equal(v.me, null); assert.deepEqual(v.last.map((r) => r.name), ["P1", "P2", "P0"]); assert.equal(v.lastMe.place, 4);
  board.add("p0", link(), [[1, 0, 0]], NOW + 6 * WEEK); assert.equal(board.view("p3", NOW + WEEK).lastMe, null, "old weeks are deleted");
});
test("drives no truck could make are refused", async () => {
  const { board } = await start(), top = [3, 3, 3, 3, 3, 3], most = B.limit([0, 0, 0, 0, 0, 0]);
  assert.ok(B.worth(B.limit(top)) > B.worth(most)); assert.ok(board.add("a", link(), [most], NOW).me);
  for (const got of [[most[0] + 1, 0, 0], [-1, 0, 0], [1.5, 0, 0], ["1", 0, 0], [1, 1], null, [0, 0, 0]]) assert.equal(board.add("x", link(), [got], NOW).error, "bad");
  assert.equal(board.add("x", "nonsense", [[1, 0, 0]], NOW).error, "bad"); assert.equal(board.view("x", NOW).me, null);
});
test("the limit covers every trail", () => {
  for (const up of [[0, 0, 0, 0, 0, 0], [3, 3, 3, 3, 3, 3]]) for (const seed of [1, 50, 999]) { const p = B.perks(up), c = B.course(seed).filter((i) => i.x <= p.speed * p.seconds + 22); assert.deepEqual(B.KINDS.map((k) => c.filter((i) => i.kind === k).length), B.limit(up)); }
});
test("rude names and long numbers stay off the board, ordinary ones get on", async () => {
  const { board, nameOk } = await start(), bad = (s) => s.replace(/[A-Z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 52) % 26) + 65));
  for (const n of [bad("SHPX"), bad("S HPX"), bad("FU1G"), bad("N55"), bad("FUVVG"), "5551234567", "", "  "]) assert.equal(nameOk(n), false, n);
  for (const n of ["RILEY", "MUD DOG", "GRASS", "CLASSIC", "TRUCK 42", "RC 2027", "BASS", "COCKPIT", "ESSEX", "PASSAT", "SHOP TRUCK", "MY TRUCK", "ROCKET"]) assert.equal(nameOk(n), true, n);
  assert.equal(board.add("a", link({ name: "" }), [[1, 0, 0]], NOW).error, "name");
});
test("a player can leave, and a hidden one stays hidden", async () => {
  const { board } = await start(); board.add("a", link(), [[5, 0, 0]], NOW); board.leave("a"); assert.equal(board.view("a", NOW).of, 0);
  board.add("a", link(), [[5, 0, 0]], NOW); board.hide("a"); board.leave("a"); assert.equal(board.add("a", link(), [[9, 0, 0]], NOW).of, 0);
});
test("banked stretches count more each time, and can't be padded", async () => {
  const { board } = await start(), base = [10, 0, 0], one = B.limit([], 1);
  assert.equal(board.add("a", link(), [base, [5, 1, 0], [5, 1, 0]], NOW).me.score, 10 + 7 * 2 + 7 * 3); assert.ok(board.add("b", link(), [base, one], NOW).me);
  for (const run of [[], [base, [one[0] + 1, 0, 0]], [base, [1, 1]], Array(B.MOST + 2).fill(base), {}, "x", null]) assert.equal(board.add("x", link(), run, NOW).error, "bad");
});
test("a hydrogen drive may bring back more than a battery drive, and only with a hydrogen link", async () => {
  const { board } = await start(), up = [0, 0, 0, 0, 0, 0], most = B.limit(up, 0, 1);
  assert.equal(board.add("a", link(), [most], NOW).error, "bad"); assert.equal(board.add("a", link({ cell: 1 }), [most], NOW).me.score, B.worth(most));
});
