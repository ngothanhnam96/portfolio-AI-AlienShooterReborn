import test from "node:test";
import assert from "node:assert/strict";
import { createLoadout, buy, restoreLoadout } from "../src/core/armory.js";
import { DRONES } from "../src/core/drone.js";
import { PLAYER } from "../src/core/game.js";
import { MECH } from "../src/core/mech.js";
import { input, makeGame, room, run } from "./support/helpers.js";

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

const hall = (marks) => makeGame(room(20, 9, { "3,5": "@", "20,5": "E", ...marks }));

test("walking onto the mech boards it; its hull takes the hits", () => {
  const game = hall({ "6,5": "V" });
  run(game, 0.6, input({ move: { x: 1, y: 0 } }));
  assert.ok(game.riding, "aboard");
  const hp = game.player.hp;
  game.hurtPlayer(50, { x: 0, y: 0 });
  assert.equal(game.player.hp, hp);
  assert.equal(game.riding.hp, MECH.hp - 50);
});

test("rolling climbs out, and it can be boarded again after stepping away", () => {
  const game = hall({ "6,5": "V" });
  run(game, 0.6, input({ move: { x: 1, y: 0 } }));
  run(game, 0.6, input({ dash: true, move: { x: 1, y: 0 } }));
  assert.equal(game.riding, null);
  assert.equal(game.player.r, PLAYER.r);
  assert.equal(game.mechs.length, 1);
  run(game, 1.5, input({ move: { x: -1, y: 0 } }));
  assert.ok(game.riding, "walked back onto it");
});

test("the cannons use no ammo and do not count as the soldier's shots", () => {
  const game = hall({ "6,5": "V", "12,5": "c" });
  run(game, 0.6, input({ move: { x: 1, y: 0 } }));
  run(game, 1.5, input({ fire: true, aim: 0 }));
  assert.equal(game.aliens.length, 0);
  assert.equal(game.stats.shots, 0);
  assert.equal(game.loadout.ammo.pistol, Infinity);
});

test("a wrecked mech throws the soldier clear, unharmed", () => {
  const game = hall({ "6,5": "V" });
  run(game, 0.6, input({ move: { x: 1, y: 0 } }));
  const hp = game.player.hp;
  game.hurtPlayer(MECH.hp + 100, { x: 0, y: 0 });
  assert.equal(game.riding, null);
  assert.equal(game.mechs.length, 0);
  assert.equal(game.player.hp, hp);
  assert.equal(game.hurtPlayer(20, { x: 0, y: 0 }), false, "mid-leap");
});

test("the mech tramples what it walks into", () => {
  const game = hall({ "6,5": "V", "9,5": "c" });
  run(game, 0.6, input({ move: { x: 1, y: 0 } }));
  run(game, 2, input({ move: { x: 1, y: 0 } }));
  assert.equal(game.aliens.length, 0);
});
