/**
 * The station itself, painted once per mission: deck plating that differs by theme, fittings
 * set flush into the floor, shadows where walls meet it, and bevelled walls. Also returns the
 * wall lamps, which the renderer lights in the dark. Decoration never looks like an obstacle.
 */

import { TILE } from "../core/constants.js";

const TAU = Math.PI * 2;

export function paintStation(m, map, theme, id) {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const inside = (tx, ty) => tx >= 0 && ty >= 0 && tx < map.w && ty < map.h;
  const solid = (tx, ty) => !inside(tx, ty) || map.isSolid(tx, ty);
  const lamps = [];
  const floor = [];

  const box = (x, y, w, h, color) => {
    m.fillStyle = color;
    m.fillRect(x, y, w, h);
  };
  const disc = (x, y, r, color) => {
    m.fillStyle = color;
    m.beginPath();
    m.arc(x, y, r, 0, TAU);
    m.fill();
  };
  const stain = (x, y, r, rgb, a) => {
    const g = m.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    m.fillStyle = g;
    m.fillRect(x - r, y - r, r * 2, r * 2);
  };

  box(0, 0, map.pixelW, map.pixelH, "#07080b");
  for (let ty = 0; ty < map.h; ty += 1) {
    for (let tx = 0; tx < map.w; tx += 1) if (!map.isSolid(tx, ty)) floor.push([tx, ty]);
  }

  // Plating: each tile a slightly different shade with a bevel, so light has something to catch.
  for (const [tx, ty] of floor) {
    const x = tx * TILE;
    const y = ty * TILE;
    box(x, y, TILE, TILE, (tx + ty) % 2 ? theme.floor : theme.floor2);
    const shade = rnd() - 0.5;
    box(x, y, TILE, TILE, shade > 0 ? `rgba(255,255,255,${shade * 0.07})` : `rgba(0,0,0,${-shade * 0.14})`);
    if (id === "hive") continue;
    box(x, y, TILE, 1, "rgba(255,255,255,.09)");
    box(x, y, 1, TILE, "rgba(255,255,255,.06)");
    box(x, y + TILE - 1, TILE, 1, theme.line);
    box(x + TILE - 1, y, 1, TILE, theme.line);
    if (rnd() < 0.35) for (const [dx, dy] of [[3, 3], [TILE - 5, 3], [3, TILE - 5], [TILE - 5, TILE - 5]]) box(x + dx, y + dy, 2, 2, theme.line);
  }

  // Fittings and wear, by deck.
  for (const [tx, ty] of floor) {
    const x = tx * TILE;
    const y = ty * TILE;
    const roll = rnd();
    if (roll < 0.05 && id !== "hive") {
      box(x + 4, y + 4, TILE - 8, TILE - 8, "rgba(0,0,0,.55)");
      for (let i = 6; i < TILE - 6; i += 4) box(x + 4, y + i, TILE - 8, 2, theme.line);
      if (id === "reactor") stain(x + TILE / 2, y + TILE / 2, TILE * 0.8, "255,190,60", 0.35);
    } else if (id === "cargo" && roll < 0.09) {
      for (let i = -1; i < 5; i += 1) {
        m.fillStyle = "rgba(242,177,52,.45)";
        m.beginPath();
        m.moveTo(x + i * 6, y + TILE - 3);
        m.lineTo(x + i * 6 + 3, y + TILE - 3);
        m.lineTo(x + i * 6 + 8, y + TILE - 8);
        m.lineTo(x + i * 6 + 5, y + TILE - 8);
        m.fill();
      }
    } else if (id === "lab" && roll < 0.1) {
      box(x, y + TILE / 2 - 2, TILE, 3, "rgba(51,195,201,.45)");
    } else if (id === "hydro" && roll < 0.16) {
      for (let i = 0; i < 9; i += 1) disc(x + rnd() * TILE, y + rnd() * TILE, 1 + rnd() * 2.4, i % 3 ? "rgba(70,130,70,.7)" : "rgba(140,220,120,.55)");
    } else if (id === "reactor" && roll < 0.11) {
      box(x, y + TILE / 2 - 1, TILE, 2, "#ffcc33");
      stain(x + TILE / 2, y + TILE / 2, TILE * 0.7, "255,204,51", 0.3);
    }
    if (rnd() < 0.05) stain(x + rnd() * TILE, y + rnd() * TILE, 6 + rnd() * 14, "0,0,0", 0.3);
  }

  if (id === "hive") {
    // Flesh grown over the deck: broad blotches, veins and pale pustules.
    for (let i = 0; i < floor.length / 3; i += 1) {
      const [tx, ty] = floor[Math.floor(rnd() * floor.length)];
      stain(tx * TILE + rnd() * TILE, ty * TILE + rnd() * TILE, TILE * (0.8 + rnd() * 1.6), i % 3 ? "20,6,24" : "130,50,110", 0.45);
    }
    for (const [tx, ty] of floor) {
      if (rnd() > 0.3) continue;
      const x = tx * TILE;
      const y = ty * TILE;
      m.strokeStyle = "rgba(214,92,255,.28)";
      m.lineWidth = 1 + rnd() * 1.4;
      m.beginPath();
      m.moveTo(x + rnd() * TILE, y);
      m.bezierCurveTo(x + rnd() * TILE, y + 8, x + rnd() * TILE, y + 16, x + rnd() * TILE, y + TILE);
      m.stroke();
      if (rnd() < 0.2) {
        const px = x + rnd() * TILE;
        const py = y + rnd() * TILE;
        disc(px, py, 2.6, "rgba(190,120,200,.6)");
        disc(px - 0.8, py - 0.8, 1, "rgba(255,220,255,.7)");
      }
    }
  }

  // Shadow where a wall overhangs the deck.
  const fade = (x, y, w, h, x0, y0, x1, y1) => {
    const g = m.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, "rgba(0,0,0,.45)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    m.fillStyle = g;
    m.fillRect(x, y, w, h);
  };
  for (const [tx, ty] of floor) {
    const x = tx * TILE;
    const y = ty * TILE;
    if (solid(tx, ty - 1)) fade(x, y, TILE, 10, x, y, x, y + 10);
    if (solid(tx - 1, ty)) fade(x, y, 8, TILE, x, y, x + 8, y);
    if (solid(tx + 1, ty)) fade(x + TILE - 5, y, 5, TILE, x + TILE, y, x + TILE - 5, y);
  }

  // Walls: a lit, bevelled top and a front face with panel lines and the odd lamp.
  const around = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  for (let ty = 0; ty < map.h; ty += 1) {
    for (let tx = 0; tx < map.w; tx += 1) {
      if (!map.isSolid(tx, ty) || !around.some(([dx, dy]) => inside(tx + dx, ty + dy) && !map.isSolid(tx + dx, ty + dy))) continue;
      const x = tx * TILE;
      const y = ty * TILE;
      box(x, y, TILE, TILE, theme.wall);
      const g = m.createLinearGradient(x, y, x + TILE, y + TILE);
      g.addColorStop(0, theme.wallTop);
      g.addColorStop(1, theme.wall);
      m.fillStyle = g;
      m.fillRect(x, y, TILE, TILE - 8);
      box(x, y, TILE, 2, "rgba(255,255,255,.22)");
      if (!solid(tx - 1, ty)) box(x, y, 2, TILE - 8, "rgba(255,255,255,.18)");
      if (!solid(tx + 1, ty)) box(x + TILE - 2, y, 2, TILE - 8, "rgba(0,0,0,.35)");
      box(x + 5, y + 6, TILE - 10, TILE - 20, "rgba(0,0,0,.14)");
      if (inside(tx, ty + 1) && !map.isSolid(tx, ty + 1)) {
        box(x, y + TILE - 8, TILE, 8, theme.wallFront);
        box(x, y + TILE - 8, TILE, 1, "rgba(255,255,255,.2)");
        box(x + TILE / 2, y + TILE - 7, 1, 7, "rgba(0,0,0,.4)");
        if ((tx * 7 + ty) % 5 === 0) {
          box(x + 5, y + TILE - 5, 7, 2, theme.accent);
          lamps.push({ x: x + 8, y: y + TILE - 3, color: theme.accent });
        }
      }
    }
  }
  return lamps;
}
