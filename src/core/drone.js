/** The escort drone: it circles the soldier and shoots the nearest alien it can see. Pure, no DOM. */

import { lineOfSight } from "./map.js";

/** Stats by armoury level. Its shots are not affected by the damage upgrade. */
export const DRONES = [
  null,
  { count: 1, damage: 6, rate: 0.5 },
  { count: 1, damage: 8, rate: 0.36 },
  { count: 2, damage: 8, rate: 0.36 },
];

export const DRONE = { orbit: 26, spin: 1.6, range: 190, speed: 520 };

export function createDrones(level, player) {
  const spec = DRONES[level];
  if (!spec) return [];
  return Array.from({ length: spec.count }, (_, i) => ({ x: player.x, y: player.y - DRONE.orbit, angle: 0, cd: i * (spec.rate / spec.count), slot: i }));
}

/** The closest thing worth shooting: an alien that is already awake, else a woken nest. */
function pick(game, drone) {
  let best = null;
  let bestD = DRONE.range;
  const look = (t) => {
    const d = Math.hypot(t.x - drone.x, t.y - drone.y);
    if (d < bestD && lineOfSight(game.map, drone.x, drone.y, t.x, t.y)) {
      best = t;
      bestD = d;
    }
  };
  for (const a of game.aliens) if (a.hp > 0 && a.awake && !a.untouchable) look(a);
  if (!best) for (const n of game.nests) if (n.active) look(n);
  return best;
}

export function updateDrones(game, dt) {
  const spec = DRONES[game.loadout.drone];
  const p = game.player;
  for (const drone of game.drones) {
    const turn = game.time * DRONE.spin + (drone.slot * Math.PI * 2) / spec.count;
    drone.x = p.x + Math.cos(turn) * DRONE.orbit;
    drone.y = p.y + Math.sin(turn) * DRONE.orbit;
    drone.cd = Math.max(0, drone.cd - dt);
    // Hovering over a wall, it has no shot.
    const target = p.alive && !game.map.solidAt(drone.x, drone.y) ? pick(game, drone) : null;
    if (!target) continue;
    drone.angle = Math.atan2(target.y - drone.y, target.x - drone.x);
    if (drone.cd > 0) continue;
    drone.cd = spec.rate;
    const life = DRONE.range / DRONE.speed;
    game.shots.push({ weapon: "drone", x: drone.x, y: drone.y, vx: Math.cos(drone.angle) * DRONE.speed, vy: Math.sin(drone.angle) * DRONE.speed, damage: spec.damage, pierce: 1, life, maxLife: life, r: 2.5, splash: null, support: true, hit: new Set() });
    game.emit({ type: "drone-shoot", x: drone.x, y: drone.y });
  }
}
