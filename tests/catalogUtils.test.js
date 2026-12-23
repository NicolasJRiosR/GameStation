import test from "node:test";
import assert from "node:assert/strict";
import { getVisiblePages, platformLabel } from "../src/features/games/catalogUtils.js";

test("platformLabel provides a fallback for games without a platform", () => {
  assert.equal(platformLabel("Nintendo Switch"), "Nintendo Switch");
  assert.equal(platformLabel(""), "SIN CONSOLA ASIGNADA");
  assert.equal(platformLabel(null), "SIN CONSOLA ASIGNADA");
});

test("getVisiblePages returns the first, nearby and last page without duplicates", () => {
  assert.deepEqual(getVisiblePages(10, 5), [1, 4, 5, 6, 10]);
  assert.deepEqual(getVisiblePages(3, 1), [1, 2, 3]);
  assert.deepEqual(getVisiblePages(1, 1), [1]);
});
