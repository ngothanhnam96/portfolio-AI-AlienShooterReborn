import test from "node:test";
import assert from "node:assert/strict";
import { ALIENS, EYE, HUSK, MAW } from "../src/core/aliens.js";
import { rayLength } from "../src/core/bosses.js";
import { circleHitsWall } from "../src/core/map.js";
import { makeGame, room, run } from "./support/helpers.js";

/** An open hall with the player on the left and a boss `gap` tiles to the right. */
function duel(mark, gap = 10) {
  const game = makeGame(room(30, 15, { "4,8": "@", [`${4 + gap},8`]: mark, "30,8": "E" }));
  game.player.hp = game.player.maxHp = 100000;
  return game;
}

/** Run until the boss is in `state` (or give up after `seconds`), collecting events. */
function until(game, state, seconds = 20) {
  const seen = [];
  for (let t = 0; t < seconds && game.boss.state !== state; t += 1 / 60) {
    run(game, 1 / 60);
    seen.push(...game.takeEvents());
  }
  assert.equal(game.boss.state, state, `never reached ${state}`);
  return seen;
}

test("a boss announces itself once and holds the exit shut", () => {
  const game = duel("H");
  const seen = [];
  for (let i = 0; i < 120; i += 1) {
    run(game, 1 / 60);
    seen.push(...game.takeEvents());
  }
  assert.equal(game.boss.announced, true);
  assert.equal(seen.filter((e) => e.type === "boss-wake").length, 0, "not again");
  game.damageAlien(game.boss, 1e9);
  run(game, 0.1);
  assert.equal(game.boss, null);
  assert.ok(game.exitOpen);
});

test("Kẻ Khâu Xác: the slam hits inside its ring and misses outside", () => {
  for (const [away, hurt] of [[40, true], [HUSK.slam.radius + 60, false]]) {
    const game = duel("H", 6);
    until(game, "slam");
    game.player.x = game.boss.x - away;
    game.player.y = game.boss.y;
    run(game, 0.2);
    assert.ok(game.boss.warn, "the ring is shown while it winds up");
    const hp = game.player.hp;
    run(game, HUSK.slam.windup);
    assert.equal(game.player.hp < hp, hurt, `${away}px`);
    assert.equal(game.boss.warn, null);
  }
});

test("Kẻ Khâu Xác sheds crawling hands, never more than the cap", () => {
  const game = duel("H");
  game.invincible = true;
  run(game, 40);
  const hands = game.aliens.filter((a) => a.kind === "hand").length;
  assert.ok(hands > 0 && hands <= HUSK.hands.cap, String(hands));
  assert.ok(!ALIENS.hand.boss);
});

test("Sâu Nuốt Sàn cannot be hurt underground, and bursts out inside its ring", () => {
  const game = duel("M", 8);
  until(game, "under");
  const hp = game.boss.hp;
  game.damageAlien(game.boss, 500);
  assert.equal(game.boss.hp, hp);
  until(game, "rise");
  run(game, 0.1);
  const { warn } = game.boss;
  assert.ok(Math.hypot(warn.x - game.player.x, warn.y - game.player.y) < MAW.erupt.radius, "it came up under the player");
  const before = game.player.hp;
  run(game, MAW.erupt.windup);
  assert.ok(game.player.hp < before);
  game.damageAlien(game.boss, 500);
  assert.equal(game.boss.hp, hp - 500, "surfaced, it can be hit");
});

test("Thiên Nhãn's beam burns what it sweeps over, and a wall stops it", () => {
  const game = duel("O", 6);
  until(game, "beam");
  const hp = game.player.hp;
  run(game, EYE.beam.windup - 0.1);
  assert.equal(game.player.hp, hp, "the aim line does no harm");
  run(game, EYE.beam.time + 0.2);
  assert.ok(game.player.hp < hp, "the sweep crossed a player who stood still");
  const map = game.map;
  assert.ok(rayLength(map, game.boss.x, game.boss.y, 0, 5000) < 5000);
});

test("Thiên Nhãn blinks only to open floor that can see the player", () => {
  const game = duel("O", 8);
  game.invincible = true;
  for (let i = 0; i < 4; i += 1) {
    until(game, "blink", 30);
    run(game, EYE.blink.fade * 2 + 0.05);
    const b = game.boss;
    assert.ok(!circleHitsWall(game.map, b.x, b.y, b.r));
  }
});
