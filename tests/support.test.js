import test from "node:test";
import assert from "node:assert/strict";
import { createLoadout, buy, restoreLoadout } from "../src/core/armory.js";
import { DRONES } from "../src/core/drone.js";
import { makeGame, room, run } from "./support/helpers.js";

const withDrone = (level) => ({ ...createLoadout(), drone: level });

test("the drone is bought in the armoury, up to three levels, and survives a save", () => {
  let l = { ...createLoadout(), credits: 5000 };
  for (let i = 1; i <= 3; i += 1) {
    l = buy(l, "upgrade:drone");
    assert.equal(l.drone, i);
  }
  assert.throws(() => buy(l, "upgrade:drone"));
  assert.equal(restoreLoadout(JSON.parse(JSON.stringify(l))).drone, 3);
  assert.equal(restoreLoadout({ drone: 9 }).drone, 0);
});

test("the drone kills on its own while the soldier holds fire, without counting as his shots", () => {
  const game = makeGame(room(20, 7, { "3,4": "@", "8,4": "c", "20,4": "E" }), { loadout: withDrone(2) });
  game.invincible = true;
  run(game, 4);
  assert.equal(game.aliens.length, 0);
  assert.equal(game.stats.shots, 0);
  assert.equal(game.stats.hits, 0);
});

test("the drone does not shoot through walls or wake a sleeper", () => {
  const game = makeGame(["#########", "#@..#..c#", "#...#...#", "#E..#...#", "#########"], { loadout: withDrone(3) });
  assert.equal(game.drones.length, DRONES[3].count);
  run(game, 2);
  assert.equal(game.aliens[0].awake, false);
  assert.equal(game.shots.length, 0);
});

test("no drone without buying one", () => {
  const game = makeGame(room(8, 3, { "1,2": "@", "8,2": "E" }));
  assert.equal(game.drones.length, 0);
});
