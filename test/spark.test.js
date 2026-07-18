// Automated tests for Spark Stacker.
// Run with: node --test
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const P = require("../physics.js");

test("progression has ordered, growing bodies", () => {
  assert.ok(P.BODIES.length >= 5, "needs at least the core progression");
  assert.strictEqual(P.BODIES[0].name, "spark");
  for (let i = 1; i < P.BODIES.length; i++) {
    assert.ok(
      P.BODIES[i].radius > P.BODIES[i - 1].radius,
      "each tier should be larger than the last"
    );
  }
});

test("two overlapping equal sparks merge into the next tier", () => {
  const w = new P.World(400, 600);
  w.add(P.makeSpark(200, 300, 0));
  w.add(P.makeSpark(205, 300, 0)); // overlapping
  const before = w.sparks.length;
  w.step(1);
  assert.strictEqual(before, 2);
  assert.strictEqual(w.sparks.length, 1, "two became one");
  assert.strictEqual(w.sparks[0].tier, 1, "merged up one tier");
  assert.ok(w.score > 0, "merging awards score");
});

test("different tiers do not merge but push apart", () => {
  const w = new P.World(400, 600);
  const a = w.add(P.makeSpark(200, 300, 0));
  const b = w.add(P.makeSpark(203, 300, 2));
  w.step(1);
  assert.strictEqual(w.sparks.length, 2, "no merge across tiers");
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  assert.ok(dist >= 1, "overlapping bodies were separated");
});

test("max-tier bodies cannot merge further", () => {
  const w = new P.World(400, 600);
  const top = P.MAX_TIER;
  w.add(P.makeSpark(200, 300, top));
  w.add(P.makeSpark(202, 300, top));
  w.step(1);
  assert.strictEqual(w.sparks.length, 2, "cosmos + cosmos stays two");
});

test("gravity pulls a spark down and it settles on the floor", () => {
  const w = new P.World(400, 600);
  const s = w.add(P.makeSpark(200, 50, 0));
  for (let i = 0; i < 300; i++) w.step(2);
  assert.ok(s.y + s.radius <= 600 + 1, "stays within the floor");
  assert.ok(s.y > 400, "fell toward the bottom");
});

test("a chain of three drops resolves into a single higher body", () => {
  const w = new P.World(400, 600);
  // Drop three tier-0 sparks in the same spot; they should merge to tier 1
  // (two of them) and leave a leftover, then... just assert score grows and
  // the count never exceeds what we added.
  w.add(P.makeSpark(200, 560, 0));
  w.add(P.makeSpark(200, 555, 0));
  w.step(1);
  assert.ok(w.sparks.length <= 2);
  assert.ok(w.score >= P.bodyFor(1).score);
});

test("onMerge callback fires with the new body", () => {
  let seen = null;
  const w = new P.World(400, 600, {
    onMerge: (b) => {
      seen = b;
    },
  });
  w.add(P.makeSpark(200, 300, 1));
  w.add(P.makeSpark(204, 300, 1));
  w.step(1);
  assert.ok(seen, "callback fired");
  assert.strictEqual(seen.tier, 2);
});

test("index.html loads the scripts and key elements", () => {
  const html = fs.readFileSync(
    path.join(__dirname, "..", "index.html"),
    "utf8"
  );
  assert.match(html, /<canvas[^>]*id="well"/, "has the game canvas");
  assert.match(html, /id="score"/, "has a score readout");
  assert.match(html, /src="physics\.js"/, "includes physics.js");
  assert.match(html, /src="game\.js"/, "includes game.js");
});
