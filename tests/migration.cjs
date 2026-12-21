// node tests/migration.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const context = { structuredClone };
vm.runInNewContext(fs.readFileSync("web/progress.js", "utf8"), context);
const move = context.translateProfile;
const legacy = require("../content/legacy.json");
const make = (ids, chapters) => ({
  items: ids.map((id) => ({ id })),
  chapters: chapters.map((start) => ({ start })),
});
const original = make(
  legacy.items,
  legacy.chapters.map((id) => legacy.items.indexOf(id)),
);
const copy = {
  format: "metalingo-1",
  session: { focus: 19 },
  progress: {
    seen: [0, 1, 111, 206],
    last: 206,
    skills: { "111:listen": { confused: 206, errors: 3 } },
  },
  history: [
    { id: 0, choice: 1 },
    { id: 111, choice: 206 },
  ],
};
const stable = move(copy, original, legacy, true);
assert.equal(stable.history[1].id, "boy-eatm-bread");
assert.equal(
  stable.progress.skills["boy-eatm-bread:listen"].confused,
  legacy.items[206],
);
const updated = make(
  ["newkey", ...legacy.items],
  [0, ...original.chapters.map((ch) => ch.start + 1)],
);
const fromOriginal = move(copy, updated, legacy, false);
const fromStable = move(stable, updated, legacy, false);
assert.deepEqual(
  JSON.parse(JSON.stringify(fromStable)),
  JSON.parse(JSON.stringify(fromOriginal)),
);
assert.equal(fromOriginal.session.focus, 20);
assert.equal(fromOriginal.progress.last, 207);
assert.equal(fromOriginal.progress.skills["112:listen"].confused, 207);
assert.equal(fromOriginal.history[0].choice, 2);
assert.throws(() => move(stable, make(["mem"], [0]), legacy, false));
assert.equal(copy.progress.last, 206);
console.log("Original, reordered, generated and missing-ID cases OK");
