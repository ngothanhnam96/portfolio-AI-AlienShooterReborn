/**
 * The bosses: who they are and how each fights. A boss is an alien with `boss: true`; the exit
 * stays shut while one lives. A state with a telegraph puts it in `alien.warn` or `alien.beams`
 * so the renderer can draw exactly what the simulation will hit. Pure, no DOM.
 */

import { circleHitsWall, lineOfSight } from "./map.js";
import { bite, chaseDir, dist, walk } from "./steering.js";

export const BOSSES = {
  queen: { name: "Nữ Hoàng Tổ", title: "Trái tim của cả ổ", fallen: "NỮ HOÀNG GỤC NGÃ", hp: 2600, speed: 42, r: 30, bite: 24, biteRate: 1, credits: 600, score: 5000, aggro: 9999, boss: true },
  husk: { name: "Kẻ Khâu Xác", title: "Cả phi hành đoàn, khâu làm một", fallen: "KẺ KHÂU XÁC TAN RÃ", hp: 1500, speed: 46, r: 22, bite: 18, biteRate: 1, credits: 300, score: 2500, aggro: 9999, boss: true },
  maw: { name: "Sâu Nuốt Sàn", title: "Thứ trồi lên từ giếng khoan", fallen: "SÂU NUỐT SÀN ĐỨT LÌA", hp: 1800, speed: 150, r: 24, bite: 18, biteRate: 1, credits: 400, score: 3000, aggro: 9999, boss: true },
  eye: { name: "Thiên Nhãn", title: "Nó đã nhìn thấy ngươi từ lâu", fallen: "THIÊN NHÃN KHÉP LẠI", hp: 2100, speed: 34, r: 24, bite: 16, biteRate: 1, credits: 450, score: 3500, aggro: 9999, boss: true },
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

/** Sâu Nuốt Sàn: spits while surfaced, then tunnels under you and bursts out. */
export const MAW = {
  pause: 1.1,
  spit: { volleys: 2, gap: 0.5, shots: 4, spread: 1.1, speed: 150, damage: 10 },
  dive: 0.5,
  under: 1.6,
  erupt: { windup: 0.8, radius: 56, damage: 30 },
};

function updateMaw(game, alien, type, dt) {
  const p = game.player;
  const angry = angryNow(alien);
  switch (alien.state) {
    case "spit": {
      const s = MAW.spit;
      const toPlayer = Math.atan2(p.y - alien.y, p.x - alien.x);
      const volleys = s.volleys + (angry ? 1 : 0);
      alien.angle = toPlayer;
      alien.volley ??= 0;
      if (alien.t >= s.gap * (alien.volley + 1) && alien.volley < volleys) {
        const shots = s.shots + (angry ? 2 : 0);
        for (let i = 0; i < shots; i += 1) {
          const a = toPlayer + (i / (shots - 1) - 0.5) * s.spread;
          game.spawnSpit(alien.x + Math.cos(a) * alien.r, alien.y + Math.sin(a) * alien.r, a, s.speed, s.damage);
        }
        alien.volley += 1;
      }
      bite(game, alien, type);
      if (alien.t >= s.gap * volleys + 0.5) {
        alien.volley = 0;
        settle(alien);
      }
      break;
    }
    case "dive":
      if (alien.t >= MAW.dive) {
        alien.state = "under";
        alien.t = 0;
        alien.untouchable = true;
      }
      break;
    case "under":
      walk(game, alien, chaseDir(game, alien), type.speed, dt);
      if (alien.t >= MAW.under || (alien.t > 0.4 && dist(alien, p) < 14)) {
        alien.state = "rise";
        alien.t = 0;
      }
      break;
    case "rise": {
      const e = MAW.erupt;
      alien.warn = { x: alien.x, y: alien.y, r: e.radius, k: Math.min(1, alien.t / e.windup) };
      if (alien.t >= e.windup) {
        alien.untouchable = false;
        if (dist(alien, p) <= e.radius + p.r) game.hurtPlayer(e.damage, alien, { knock: 300 });
        game.emit({ type: "boss-quake", x: alien.x, y: alien.y, r: e.radius });
        settle(alien);
      }
      break;
    }
    default:
      // Surfaced it cannot walk: this is the window to shoot it.
      alien.angle = Math.atan2(p.y - alien.y, p.x - alien.x);
      bite(game, alien, type);
      nextAttack(game, alien, ["spit", "dive"], MAW.pause * (angry ? 0.55 : 1));
  }
}

/** Thiên Nhãn: a sweeping beam that walls block, sudden blinks, and spitters it calls. */
export const EYE = {
  pause: 1.3,
  beam: { windup: 0.9, time: 1.7, sweep: 0.75, length: 430, damage: 16, again: 0.6 },
  blink: { fade: 0.35, range: 165 },
  brood: { count: 2, cap: 8 },
};

/** How far a ray travels before it meets a wall. */
export function rayLength(map, x, y, angle, max) {
  for (let d = 4; d < max; d += 4) if (map.solidAt(x + Math.cos(angle) * d, y + Math.sin(angle) * d)) return d;
  return max;
}

function updateEye(game, alien, type, dt) {
  const p = game.player;
  const angry = angryNow(alien);
  const toPlayer = Math.atan2(p.y - alien.y, p.x - alien.x);
  switch (alien.state) {
    case "beam": {
      const b = EYE.beam;
      walk(game, alien, { x: 0, y: 0 }, 0, dt);
      if (!alien.done) {
        alien.done = true;
        alien.sweepDir = alien.turn % 2 ? 1 : -1;
        alien.sweepFrom = toPlayer - alien.sweepDir * b.sweep;
        alien.beamCd = 0;
      }
      const live = alien.t >= b.windup;
      const swept = live ? (2 * b.sweep * (alien.t - b.windup)) / b.time : 0;
      // Angry, a second beam trails the first: dodge one and here comes the other.
      alien.beams = (angry ? [0, -0.9] : [0]).map((lag) => {
        const angle = alien.sweepFrom + alien.sweepDir * (swept + lag);
        return { angle, len: rayLength(game.map, alien.x, alien.y, angle, b.length), live, k: Math.min(1, alien.t / b.windup) };
      });
      alien.angle = alien.beams[0].angle;
      alien.beamCd = Math.max(0, alien.beamCd - dt);
      if (live && alien.beamCd <= 0 && alien.beams.some((ray) => onRay(p, alien, ray))) {
        if (game.hurtPlayer(b.damage, alien, { knock: 90 })) alien.beamCd = b.again;
      }
      if (alien.t >= b.windup + b.time) {
        alien.beams = null;
        settle(alien);
      }
      break;
    }
    case "blink":
      if (alien.t >= EYE.blink.fade && !alien.done) {
        alien.done = true;
        blink(game, alien);
      }
      if (alien.t >= EYE.blink.fade * 2) settle(alien);
      break;
    case "brood":
      if (alien.t >= 0.5 && !alien.done) {
        alien.done = true;
        const room = EYE.brood.cap - game.aliens.filter((a) => a.kind !== "eye").length;
        for (let i = 0; i < Math.min(room, EYE.brood.count + (angry ? 1 : 0)); i += 1) {
          const a = toPlayer + Math.PI / 2 + i * Math.PI;
          game.spawnAlien("spitter", alien.x + Math.cos(a) * (alien.r + 12), alien.y + Math.sin(a) * (alien.r + 12));
        }
      }
      if (alien.t >= 1) settle(alien);
      break;
    default: {
      // Drift sideways at a distance, watching.
      const far = dist(alien, p) > 190 || !lineOfSight(game.map, alien.x, alien.y, p.x, p.y);
      const dir = far ? chaseDir(game, alien) : { x: -Math.sin(toPlayer), y: Math.cos(toPlayer) };
      walk(game, alien, dir, type.speed, dt);
      alien.angle = toPlayer;
      bite(game, alien, type);
      nextAttack(game, alien, ["beam", "blink", "brood", "beam", "blink"], EYE.pause * (angry ? 0.6 : 1));
    }
  }
}

function onRay(p, from, ray) {
  const dx = p.x - from.x;
  const dy = p.y - from.y;
  const along = dx * Math.cos(ray.angle) + dy * Math.sin(ray.angle);
  if (along < 0 || along > ray.len) return false;
  return Math.abs(dy * Math.cos(ray.angle) - dx * Math.sin(ray.angle)) <= p.r + 4;
}

/** Jump to open floor at a distance, somewhere it can see the player from. */
function blink(game, alien) {
  const p = game.player;
  for (let i = 0; i < 40; i += 1) {
    const a = game.rng() * Math.PI * 2;
    const x = p.x + Math.cos(a) * EYE.blink.range;
    const y = p.y + Math.sin(a) * EYE.blink.range;
    if (circleHitsWall(game.map, x, y, alien.r) || !lineOfSight(game.map, p.x, p.y, x, y)) continue;
    game.emit({ type: "boss-jump", x: alien.x, y: alien.y });
    alien.x = x;
    alien.y = y;
    game.emit({ type: "boss-jump", x, y });
    return;
  }
}

const BRAINS = { queen: updateQueen, husk: updateHusk, maw: updateMaw, eye: updateEye };
