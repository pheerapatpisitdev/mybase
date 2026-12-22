import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  wrap,
  spinTarget,
  selection,
  restore,
  suggestions,
} from "../assets/spin-ui/domain.js";

test("wrap handles backwards drags and empty wheels", () => {
  assert.equal(wrap(-7, 3), 2);
  assert.equal(wrap(11, 0), 0);
});
test("Spin changes every eligible row, never a locked or single-item row", () => {
  for (const n of [0, 1, 2, 3, 21, 80]) {
    const current = Math.max(0, n - 1);
    assert.equal(spinTarget(current, n, true, 0), current);
    for (let k = 0; k < 3; k++) {
      const end = spinTarget(current, n, false, k);
      if (n < 2) assert.equal(end, current);
      else assert.notEqual(wrap(end, n), current);
    }
  }
});
test("Lookbook references item IDs across reordering and rejects deleted clothes", () => {
  const saved = selection([["a", "b"], ["c"], []], [1, 0, 0]);
  assert.deepEqual(saved, ["b", "c", null]);
  assert.deepEqual(restore([["b", "a"], ["c"], []], saved), [0, 0, 0]);
  assert.equal(restore([["a"], ["c"], []], saved), null);
  assert.equal(restore([[], [], []], [null, null, null]), null);
});
test("stylist keeps locked pieces, rejects invalid IDs and removes duplicate looks", () => {
  const result = {
    outfits: [
      { items: ["other", "x"] },
      { items: ["b", "y"] },
      { items: ["a", "y"] },
      null,
    ],
  };
  const looks = suggestions(
    [["a", "b"], ["y"], []],
    [true, false, false],
    [0, 0, 0],
    result,
  );
  assert.deepEqual(
    looks.map((l) => l.pos),
    [[0, 0, 0]],
  );
});
test("all prepared artwork references fit the atlas or have a photo mask", () => {
  const crops = Object.values(
    JSON.parse(
      readFileSync(new URL("../assets/spin-ui/crops.json", import.meta.url)),
    ),
  );
  assert.equal(crops.length, 32);
  for (const c of crops) {
    const [x, y, w, h] = c.box;
    assert.ok(w > 0 && h > 0);
    if (c.ai) assert.ok(x >= 0 && y >= 0 && x + w <= 1122 && y + h <= 1402);
    else assert.match(c.points, /^[0-9 ]+$/);
  }
});

test("belt, watch and socks rows can be left empty (ไม่ใส่)", () => {
  const ids = [["t1"], ["b1"], ["s1"], ["belt1", "belt2", null], ["w1", null], []];
  // a saved look with no belt or watch comes back on the empty slot
  assert.deepEqual(restore(ids, ["t1", "b1", "s1", null, null, null]), [0, 0, 0, 2, 1, 0]);
  // a look saved before props existed (3 slots) wears no props
  assert.deepEqual(restore(ids, ["t1", "b1", "s1"]), [0, 0, 0, 2, 1, 0]);
  // an AI suggestion that skips the belt leaves it off, and keeps the watch it chose
  const [look] = suggestions(ids, Array(6).fill(false), [0, 0, 0, 0, 0, 0], { outfits: [{ items: ["t1", "b1", "s1", "w1"] }] });
  assert.deepEqual(look.pos, [0, 0, 0, 2, 0, 0]);
  const [first] = suggestions(ids, Array(6).fill(false), [0, 0, 0, 0, 0, 0], { outfits: [{ items: ["t1", "b1", "s1", "belt1"] }] });
  assert.equal(first.pos[3], 0);
});
