/**
 * The bosses: who they are and how each fights. A boss is an alien with `boss: true`; the exit
 * stays shut while one lives. A state with a telegraph puts it in `alien.warn` or `alien.beams`
 * so the renderer can draw exactly what the simulation will hit. Pure, no DOM.
 */

import { bite, chaseDir, dist, walk } from "./steering.js";

export const BOSSES = {
  queen: { name: "Nữ Hoàng Tổ", title: "Trái tim của cả ổ", fallen: "NỮ HOÀNG GỤC NGÃ", hp: 2600, speed: 42, r: 30, bite: 24, biteRate: 1, credits: 600, score: 5000, aggro: 9999, boss: true },
  husk: { name: "Kẻ Khâu Xác", title: "Cả phi hành đoàn, khâu làm một", fallen: "KẺ KHÂU XÁC TAN RÃ", hp: 1500, speed: 46, r: 22, bite: 18, biteRate: 1, credits: 300, score: 2500, aggro: 9999, boss: true },
};

export function updateBoss(game, alien, type, dt) {
  BRAINS[alien.kind](game, alien, type, dt);
}

/** The queen cycles: acid spray → brood → charge, faster and wider below half health. */
export const QUEEN = {
  pause: 1.6,
  spray: { volleys: 3, gap: 0.35, shots: 9, spread: 1.1, speed: 165, damage: 13 },
  brood: { count: 5, cap: 14 },
  charge: { windup: 0.9, speed: 250, time: 1.1, damage: 30 },
};

function updateQueen(game, alien, type, dt) {
  const p = game.player;
  const angry = alien.hp < alien.maxHp / 2;
  const toPlayer = Math.atan2(p.y - alien.y, p.x - alien.x);
  switch (alien.state) {
    case "move":
    default: {
      walk(game, alien, chaseDir(game, alien), type.speed * (angry ? 1.3 : 1), dt);
      bite(game, alien, type);
      if (alien.t >= QUEEN.pause * (angry ? 0.7 : 1)) {
        alien.turn = (alien.turn ?? -1) + 1;
        alien.state = ["spray", "brood", "spray", "charge"][alien.turn % 4];
        alien.t = 0;
        alien.volley = 0;
        alien.angle = toPlayer;
        game.emit({ type: "queen-" + alien.state, x: alien.x, y: alien.y });
      }
      break;
    }
    case "spray": {
      const s = QUEEN.spray;
      walk(game, alien, { x: 0, y: 0 }, 0, dt);
      const volleys = s.volleys + (angry ? 1 : 0);
      if (alien.t >= s.gap * (alien.volley + 1) - 0.0001 && alien.volley < volleys) {
        const shots = s.shots + (angry ? 4 : 0);
        const offset = alien.volley % 2 ? s.spread / shots / 2 : 0;
        for (let i = 0; i < shots; i += 1) {
          const a = toPlayer + (i / (shots - 1) - 0.5) * s.spread * (angry ? 1.4 : 1) + offset;
          game.spawnSpit(alien.x + Math.cos(a) * alien.r, alien.y + Math.sin(a) * alien.r, a, s.speed, s.damage);
        }
        alien.volley += 1;
      }
      if (alien.volley >= volleys && alien.t >= s.gap * volleys + 0.4) {
        alien.state = "move";
        alien.t = 0;
      }
      break;
    }
    case "brood": {
      walk(game, alien, { x: 0, y: 0 }, 0, dt);
      if (alien.t >= 0.6 && !alien.spawned) {
        alien.spawned = true;
        const room = QUEEN.brood.cap - game.aliens.filter((a) => a.kind !== "queen").length;
        const count = Math.min(room, QUEEN.brood.count + (angry ? 3 : 0));
        for (let i = 0; i < count; i += 1) {
          const a = (i / count) * Math.PI * 2;
          game.spawnAlien(i % 4 === 3 ? "exploder" : "crawler", alien.x + Math.cos(a) * (alien.r + 10), alien.y + Math.sin(a) * (alien.r + 10));
        }
      }
      if (alien.t >= 1.2) {
        alien.spawned = false;
        alien.state = "move";
        alien.t = 0;
      }
      break;
    }
    case "charge":
      charge(game, alien, QUEEN.charge, dt, angry ? 1.15 : 1);
      break;
  }
}

/** Wind up facing the player, then run in a straight line until a wall or the time is up. */
function charge(game, alien, c, dt, haste = 1) {
  const p = game.player;
  if (alien.t < c.windup) {
    alien.angle = Math.atan2(p.y - alien.y, p.x - alien.x);
    walk(game, alien, { x: 0, y: 0 }, 0, dt);
    return;
  }
  const { hitX, hitY } = walk(game, alien, { x: Math.cos(alien.angle), y: Math.sin(alien.angle) }, c.speed * haste, dt);
  if (alien.biteCd <= 0 && dist(alien, p) <= alien.r + p.r + 4) {
    alien.biteCd = 1;
    game.hurtPlayer(c.damage, alien, { knock: 300, angle: alien.angle });
  }
  if (hitX || hitY || alien.t >= c.windup + c.time) {
    if (hitX || hitY) game.emit({ type: "thud", x: alien.x, y: alien.y, big: true });
    settle(alien);
  }
}

const angryNow = (alien) => alien.hp < alien.maxHp / 2;

/** Back to walking; whatever was telegraphed is over. */
function settle(alien) {
  alien.state = "move";
  alien.t = 0;
  alien.warn = null;
}

/** After a pause on the move, start the next attack in the boss's cycle. */
function nextAttack(game, alien, cycle, pause) {
  if (alien.t < pause) return false;
  alien.turn = (alien.turn ?? -1) + 1;
  alien.state = cycle[alien.turn % cycle.length];
  alien.t = 0;
  alien.done = false;
  game.emit({ type: `boss-${alien.state}`, x: alien.x, y: alien.y });
  return true;
}

/** Kẻ Khâu Xác: pounds the floor, sheds crawling hands, then throws itself at you. */
export const HUSK = {
  pause: 1.5,
  slam: { windup: 1, radius: 84, angryRadius: 108, damage: 24 },
  hands: { count: 5, cap: 12 },
  lunge: { windup: 0.7, speed: 300, time: 0.6, damage: 28 },
};

function updateHusk(game, alien, type, dt) {
  const p = game.player;
  const angry = angryNow(alien);
  switch (alien.state) {
    case "slam": {
      const s = HUSK.slam;
      const r = angry ? s.angryRadius : s.radius;
      walk(game, alien, { x: 0, y: 0 }, 0, dt);
      alien.warn = { x: alien.x, y: alien.y, r, k: Math.min(1, alien.t / s.windup) };
      if (alien.t >= s.windup) {
        if (dist(alien, p) <= r + p.r) game.hurtPlayer(s.damage, alien, { knock: 260 });
        game.emit({ type: "boss-quake", x: alien.x, y: alien.y, r });
        settle(alien);
      }
      break;
    }
    case "hands": {
      walk(game, alien, { x: 0, y: 0 }, 0, dt);
      if (alien.t >= 0.5 && !alien.done) {
        alien.done = true;
        const room = HUSK.hands.cap - game.aliens.filter((a) => a.kind === "hand").length;
        const count = Math.min(room, HUSK.hands.count + (angry ? 2 : 0));
        for (let i = 0; i < count; i += 1) {
          const a = (i / count) * Math.PI * 2;
          game.spawnAlien("hand", alien.x + Math.cos(a) * (alien.r + 9), alien.y + Math.sin(a) * (alien.r + 9));
        }
      }
      if (alien.t >= 1.1) settle(alien);
      break;
    }
    case "lunge":
      charge(game, alien, HUSK.lunge, dt, angry ? 1.15 : 1);
      break;
    default:
      walk(game, alien, chaseDir(game, alien), type.speed * (angry ? 1.35 : 1), dt);
      bite(game, alien, type);
      nextAttack(game, alien, ["slam", "hands", "lunge"], HUSK.pause * (angry ? 0.65 : 1));
  }
}

const BRAINS = { queen: updateQueen, husk: updateHusk };
