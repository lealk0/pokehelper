import test from "node:test";
import assert from "node:assert/strict";
import { color, dex, findSpecies, forGame, games } from "./src/data.ts";
test("initial totals", () =>
  assert.deepEqual(
    dex.slice(0, 2).map((s) => forGame(s, 0).total),
    [525, 534],
  ));
test("stat boundaries", () =>
  assert.deepEqual([29, 30, 59, 60, 89, 90, 119, 120, 149, 150].map(color), [
    "#ff6377",
    "#ff9450",
    "#ff9450",
    "#ffda44",
    "#ffda44",
    "#acf154",
    "#acf154",
    "#48d98c",
    "#48d98c",
    "#44e1d1",
  ]));
test("search", () =>
  assert.deepEqual(findSpecies("  cHaR "), findSpecies("#006")));
test("profiles", () => {
  for (const i of games.keys())
    for (const s of dex) {
      assert.equal(s.stats.length, 6);
      assert.ok(forGame(s, i).total > 0);
    }
  assert.equal(forGame(dex[5], 0).line, "Snorlax");
  assert.match(forGame(dex[5], 5).line, /Munchlax/);
});
