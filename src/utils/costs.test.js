import test from "node:test";
import assert from "node:assert/strict";
import { getCostItems, sumCosts } from "./costs.js";

test("adds up the categories that are filled in", () => {
  assert.equal(sumCosts({ hotel: "600", food: "250", activities: "", other: 50 }), 900);
});

test("a trip with only an estimated cost has no breakdown", () => {
  for (const breakdown of [undefined, null, {}, { hotel: "", food: "0" }]) {
    assert.deepEqual(getCostItems(breakdown), []);
    assert.equal(sumCosts(breakdown), 0);
  }
});

test("ignores negative, unreadable and unknown amounts", () => {
  assert.equal(sumCosts({ hotel: -5, food: "abc", flights: 100, activities: 20 }), 20);
});

test("adds cents exactly and gives each category's share", () => {
  assert.equal(sumCosts({ hotel: 0.1, food: 0.2 }), 0.3);
  assert.deepEqual(
    getCostItems({ hotel: 300, food: 100 }).map(({ key, percent }) => [key, percent]),
    [["food", 25], ["hotel", 75]]
  );
});
