/** How bodies on the floor move and bite: shared by the small fry and the bosses. Pure, no DOM. */

import { lineOfSight, moveCircle } from "./map.js";

export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Steering: straight at the player when seen and close, otherwise down the flow field. */
export function chaseDir(game, alien) {
  const p = game.player;
  const d = dist(alien, p);
  if (d < 220 && lineOfSight(game.map, alien.x, alien.y, p.x, p.y)) {
    return { x: (p.x - alien.x) / (d || 1), y: (p.y - alien.y) / (d || 1) };
  }
  return game.flow.direction(alien.x, alien.y) ?? { x: 0, y: 0 };
}

export function walk(game, alien, dir, speed, dt) {
  // Separation keeps swarms from stacking into one blob.
  let sx = 0;
  let sy = 0;
  for (const other of game.aliens) {
    if (other === alien || other.untouchable || alien.untouchable) continue;
    const dx = alien.x - other.x;
    const dy = alien.y - other.y;
    const min = alien.r + other.r;
    const d2 = dx * dx + dy * dy;
    if (d2 > 0 && d2 < min * min) {
      const d = Math.sqrt(d2);
      sx += (dx / d) * (min - d);
      sy += (dy / d) * (min - d);
    }
  }
  const mx = dir.x * speed * dt + sx * 0.25 + alien.vx * dt;
  const my = dir.y * speed * dt + sy * 0.25 + alien.vy * dt;
  alien.vx *= 0.86;
  alien.vy *= 0.86;
  if (dir.x || dir.y) alien.angle = Math.atan2(dir.y, dir.x);
  return moveCircle(game.map, alien, mx, my);
}

export function bite(game, alien, type) {
  const p = game.player;
  if (alien.biteCd > 0 || !type.bite) return;
  if (dist(alien, p) <= alien.r + p.r + 3) {
    alien.biteCd = type.biteRate;
    game.hurtPlayer(type.bite, alien);
  }
}
