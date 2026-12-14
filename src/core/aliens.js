/** The alien roster and how each kind behaves. Called by Game every step. Pure, no DOM. */

import { lineOfSight } from "./map.js";
import { bite, chaseDir, dist, walk } from "./steering.js";
import { BOSSES, updateBoss } from "./bosses.js";

export { EYE, HUSK, MAW, QUEEN } from "./bosses.js";

/**
 * speed px/s, r radius, bite: contact damage (per `biteRate` seconds), credits on death,
 * aggro: distance at which a sleeping alien wakes up (it also wakes when shot or when it sees you).
 */
export const ALIENS = {
  crawler: { name: "Bọ Gai", hp: 20, speed: 96, r: 7, bite: 7, biteRate: 0.7, credits: 4, score: 10, aggro: 260 },
  spitter: { name: "Nhện Phun Axit", hp: 36, speed: 58, r: 9, bite: 6, biteRate: 1, credits: 10, score: 25, aggro: 300, spit: { damage: 11, speed: 175, rate: 1.7, range: 230, keep: 120 } },
  brute: { name: "Giáp Xác Khổng Lồ", hp: 190, speed: 48, r: 14, bite: 15, biteRate: 1, credits: 30, score: 80, aggro: 280, charge: { windup: 0.7, speed: 235, time: 0.85, damage: 26, range: 170, rest: 2.4 } },
  exploder: { name: "Túi Nổ", hp: 26, speed: 80, r: 9, bite: 0, biteRate: 1, credits: 8, score: 20, aggro: 280, blast: { fuse: 0.45, radius: 62, damage: 34, trigger: 34 } },
  // Shed by Kẻ Khâu Xác.
  hand: { name: "Bàn Tay Bò", hp: 12, speed: 132, r: 6, bite: 5, biteRate: 0.8, credits: 2, score: 5, aggro: 300 },
  ...BOSSES,
};

export const NEST = { hp: 280, r: 16, period: 2.6, cap: 5, wake: 360, credits: 100, score: 300 };

let nextId = 1;

export function createAlien(kind, x, y, extra = {}) {
  const type = ALIENS[kind];
  return {
    id: nextId++,
    kind,
    x,
    y,
    r: type.r,
    hp: type.hp,
    maxHp: type.hp,
    angle: 0,
    awake: false,
    state: "move",
    t: 0,
    cd: 0,
    biteCd: 0,
    vx: 0,
    vy: 0,
    hurt: 0,
    ...extra,
  };
}

export function createNest(x, y) {
  return { id: nextId++, x, y, r: NEST.r, hp: NEST.hp, maxHp: NEST.hp, active: false, timer: 1 + ((x + y) % 7) / 7, hurt: 0 };
}

export function updateAlien(game, alien, dt) {
  const type = ALIENS[alien.kind];
  const p = game.player;
  alien.cd = Math.max(0, alien.cd - dt);
  alien.biteCd = Math.max(0, alien.biteCd - dt);
  alien.hurt = Math.max(0, alien.hurt - dt);
  alien.t += dt;

  if (!alien.awake) {
    const d = dist(alien, p);
    if (d < type.aggro && (d < 90 || lineOfSight(game.map, alien.x, alien.y, p.x, p.y))) alien.awake = true;
    else return;
  }
  if (type.boss && !alien.announced) {
    alien.announced = true;
    game.emit({ type: "boss-wake", kind: alien.kind, x: alien.x, y: alien.y });
  }
  if (!p.alive) {
    walk(game, alien, { x: 0, y: 0 }, 0, dt);
    return;
  }

  switch (alien.kind) {
    case "crawler":
    case "hand":
      walk(game, alien, chaseDir(game, alien), type.speed, dt);
      bite(game, alien, type);
      break;
    case "spitter":
      updateSpitter(game, alien, type, dt);
      break;
    case "brute":
      updateBrute(game, alien, type, dt);
      break;
    case "exploder":
      updateExploder(game, alien, type, dt);
      break;
    default:
      if (type.boss) updateBoss(game, alien, type, dt);
      break;
  }
}

function updateSpitter(game, alien, type, dt) {
  const p = game.player;
  const d = dist(alien, p);
  const sees = d < type.spit.range && lineOfSight(game.map, alien.x, alien.y, p.x, p.y);
  if (sees) {
    const ax = (p.x - alien.x) / d;
    const ay = (p.y - alien.y) / d;
    alien.angle = Math.atan2(ay, ax);
    // Back off when too close, otherwise circle slowly.
    const dir = d < type.spit.keep ? { x: -ax, y: -ay } : { x: -ay * 0.5, y: ax * 0.5 };
    walk(game, alien, dir, type.speed, dt);
    alien.angle = Math.atan2(ay, ax);
    if (alien.cd <= 0) {
      alien.cd = type.spit.rate * (0.8 + game.rng() * 0.4);
      game.spawnSpit(alien.x + ax * alien.r, alien.y + ay * alien.r, alien.angle, type.spit.speed, type.spit.damage);
    }
  } else {
    walk(game, alien, chaseDir(game, alien), type.speed, dt);
  }
  bite(game, alien, type);
}

function updateBrute(game, alien, type, dt) {
  const p = game.player;
  const c = type.charge;
  if (alien.state === "windup") {
    if (alien.t >= c.windup) {
      alien.state = "charge";
      alien.t = 0;
      game.emit({ type: "brute-charge", x: alien.x, y: alien.y });
    }
    walk(game, alien, { x: 0, y: 0 }, 0, dt);
    return;
  }
  if (alien.state === "charge") {
    const dir = { x: Math.cos(alien.angle), y: Math.sin(alien.angle) };
    const { hitX, hitY } = walk(game, alien, dir, c.speed, dt);
    if (alien.biteCd <= 0 && dist(alien, p) <= alien.r + p.r + 4) {
      alien.biteCd = 0.8;
      game.hurtPlayer(c.damage, alien, { knock: 260, angle: alien.angle });
    }
    if (hitX || hitY || alien.t >= c.time) {
      alien.state = hitX || hitY ? "stunned" : "move";
      alien.t = 0;
      alien.cd = c.rest;
      if (hitX || hitY) game.emit({ type: "thud", x: alien.x, y: alien.y });
    }
    return;
  }
  if (alien.state === "stunned") {
    if (alien.t >= 0.9) {
      alien.state = "move";
      alien.t = 0;
    }
    return;
  }
  const d = dist(alien, p);
  if (alien.cd <= 0 && d < c.range && d > 40 && lineOfSight(game.map, alien.x, alien.y, p.x, p.y)) {
    alien.state = "windup";
    alien.t = 0;
    alien.angle = Math.atan2(p.y - alien.y, p.x - alien.x);
    game.emit({ type: "brute-roar", x: alien.x, y: alien.y });
    return;
  }
  walk(game, alien, chaseDir(game, alien), type.speed, dt);
  bite(game, alien, type);
}

function updateExploder(game, alien, type, dt) {
  const b = type.blast;
  if (alien.state === "fuse") {
    walk(game, alien, { x: 0, y: 0 }, 0, dt);
    if (alien.t >= b.fuse) game.killAlien(alien, { silent: true });
    return;
  }
  walk(game, alien, chaseDir(game, alien), type.speed, dt);
  if (dist(alien, game.player) < b.trigger) {
    alien.state = "fuse";
    alien.t = 0;
    game.emit({ type: "fuse", x: alien.x, y: alien.y });
  }
}
