import assert from "node:assert/strict";
import {
  completeTriple,
  deriveRedFromKnown,
  enumerateAvgMatches,
  quantitiesForSlotsAndAvg,
  solveRedCandidates,
  truncateAvg,
} from "./calc.js";

function test(name, fn) {
  try {
    fn();
    console.log(`ok - ${name}`);
  } catch (error) {
    console.error(`not ok - ${name}`);
    throw error;
  }
}

test("truncateAvg floors to two decimals", () => {
  assert.equal(truncateAvg(44 / 19), 2.31);
  assert.equal(truncateAvg(30 / 13), 2.3);
});

test("enumerateAvgMatches uses truncation and finds known 0.31 counts", () => {
  const rows = enumerateAvgMatches(2.31, 300, 150);
  const quantities = new Set(rows.map((row) => row.quantity));
  assert.equal(quantities.has(16), true);
  assert.equal(quantities.has(19), true);
  assert.equal(quantities.has(22), true);
  assert.equal(quantities.has(29), true);
  assert.equal(rows.some((row) => row.slots === 44 && row.quantity === 19), true);
});

test("quantitiesForSlotsAndAvg returns quantities matching a known slots total", () => {
  const rows = quantitiesForSlotsAndAvg(44, 2.31, 150);
  assert.deepEqual(rows.map((row) => row.quantity), [19]);
});

test("completeTriple derives the missing value from the other two", () => {
  assert.deepEqual(completeTriple({ slots: 44, quantity: 19, avg: null }), {
    slots: 44,
    quantity: 19,
    avg: 2.31,
  });
  assert.deepEqual(completeTriple({ slots: null, quantity: 19, avg: 2.31 }), {
    slots: 44,
    quantity: 19,
    avg: 2.31,
    possibleSlots: [44],
  });
});

test("deriveRedFromKnown subtracts known qualities from total", () => {
  const result = deriveRedFromKnown({
    total: { slots: 120, quantity: 40, avg: null },
    greenWhite: { slots: 20, quantity: 10, avg: null },
    blue: { slots: 30, quantity: 12, avg: null },
    purple: { slots: 25, quantity: 8, avg: null },
    gold: { slots: 15, quantity: 5, avg: null },
  });
  assert.deepEqual(result.red, { slots: 30, quantity: 5, avg: 6 });
  assert.equal(result.ok, true);
});

test("solveRedCandidates enumerates known average rows and derives red", () => {
  const result = solveRedCandidates({
    total: { slots: 100, quantity: 40, avg: null },
    greenWhite: { slots: 20, quantity: 10, avg: null },
    blue: { slots: null, quantity: null, avg: 2.31 },
    purple: { slots: 18, quantity: 6, avg: null },
    gold: { slots: 10, quantity: 5, avg: null },
  }, { maxSlots: 100, maxQuantity: 50, limit: 1000 });
  assert.equal(result.candidates.some((row) => (
    row.rows[1].slots === 44
    && row.rows[1].quantity === 19
    && row.red.slots === 8
    && row.red.quantity === 0
  )), true);
});

test("solveRedCandidates supports total quantity without total slots", () => {
  const result = solveRedCandidates({
    total: { slots: null, quantity: 36, avg: null },
    greenWhite: { slots: null, quantity: 16, avg: null },
    blue: { slots: null, quantity: null, avg: 2.2 },
    purple: { slots: null, quantity: 2, avg: null },
    gold: { slots: null, quantity: 1, avg: null },
  }, { maxSlots: 300, maxQuantity: 70, limit: 1000 });
  assert.equal(result.messages.length, 0);
  assert.equal(result.candidates.some((row) => row.red.quantity === 7 && row.red.minSlots === 7), true);
  assert.equal(result.candidates.every((row) => row.red.slots === null), true);
  assert.equal(result.candidates.every((row) => row.totalSlots === null), true);
  assert.equal(result.candidates.every((row) => row.minTotalSlots >= 36), true);
});
