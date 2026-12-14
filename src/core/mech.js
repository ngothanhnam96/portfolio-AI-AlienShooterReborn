/**
 * Thiết Ngưu, the loader walker: climb in and its hull takes the hits, its twin cannons never
 * run dry and whatever stands in the way gets trampled. Roll to climb out. Pure, no DOM.
 */

export const MECH = { hp: 350, speed: 96, r: 11, rate: 0.13, damage: 14, shot: 580, life: 0.8, gap: 8, ram: 70, eject: 0.25 };

export const createMech = (at) => ({ x: at.x, y: at.y, r: MECH.r, hp: MECH.hp, maxHp: MECH.hp, angle: 0, ready: true });

/** Step into a parked mech by walking onto it; having just left one, step away first. */
export function tryBoard(game) {
  const p = game.player;
  for (const mech of game.mechs) {
    const near = Math.hypot(mech.x - p.x, mech.y - p.y) < p.r + MECH.r;
    if (!near) {
      mech.ready = true;
      continue;
    }
    if (!mech.ready || game.riding) continue;
    game.riding = mech;
    p.x = mech.x;
    p.y = mech.y;
    p.r = MECH.r;
    p.dashT = 0;
    game.emit({ type: "mech-enter", x: p.x, y: p.y });
  }
}

/** Climb out: the hull stays where it stands and the soldier rolls clear. */
export function leaveMech(game, direction) {
  const p = game.player;
  const mech = game.riding;
  if (!mech) return;
  mech.x = p.x;
  mech.y = p.y;
  mech.ready = false;
  game.riding = null;
  p.r = game.soldierRadius;
  p.dashT = MECH.eject;
  p.dashAngle = direction;
  game.emit({ type: "mech-exit", x: p.x, y: p.y });
}

export function fireMech(game) {
  const p = game.player;
  p.fireCd = MECH.rate;
  const cos = Math.cos(p.angle);
  const sin = Math.sin(p.angle);
  for (const side of [-1, 1]) {
    const x = p.x + cos * 14 - sin * MECH.gap * side;
    const y = p.y + sin * 14 + cos * MECH.gap * side;
    if (game.map.solidAt(x, y)) continue;
    game.shots.push({ weapon: "mech", x, y, vx: cos * MECH.shot, vy: sin * MECH.shot, damage: MECH.damage, pierce: 1, life: MECH.life, maxLife: MECH.life, r: 3, splash: null, support: true, hit: new Set() });
    game.emit({ type: "mech-shoot", x, y });
  }
}

/** Walking through the swarm hurts the swarm. */
export function trample(game, dt) {
  const p = game.player;
  for (const alien of game.aliens) {
    if (alien.hp <= 0 || alien.untouchable) continue;
    const dx = alien.x - p.x;
    const dy = alien.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > p.r + alien.r + 2) continue;
    game.damageAlien(alien, MECH.ram * dt, { kx: (dx / (d || 1)) * 30, ky: (dy / (d || 1)) * 30 });
  }
}

/** The hull takes a blow. A wrecked mech throws its pilot clear, briefly untouchable. */
export function hitMech(game, damage) {
  const mech = game.riding;
  mech.hp = Math.max(0, mech.hp - damage);
  game.emit({ type: "mech-hit", x: game.player.x, y: game.player.y });
  if (mech.hp > 0) return;
  const { x, y } = game.player;
  leaveMech(game, game.player.angle + Math.PI);
  game.mechs = game.mechs.filter((m) => m !== mech);
  game.emit({ type: "mech-destroyed", x, y });
}
