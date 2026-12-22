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
