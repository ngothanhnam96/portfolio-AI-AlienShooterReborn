/**
 * The growth that spreads from nests and boss lairs: a wet mat, veins, sacs and eyes, painted
 * once into the map. It lies flat on the floor and never looks like an obstacle.
 */

const TAU = Math.PI * 2;

export function paintCreep(m, map, places) {
  let seed = 41;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const onFloor = (x, y) => !map.solidAt(x, y);
  const disc = (x, y, r, color) => {
    if (!onFloor(x, y)) return;
    m.fillStyle = color;
    m.beginPath();
    m.arc(x, y, r, 0, TAU);
    m.fill();
  };
  for (const { x, y, reach } of places) {
    // The mat: many soft overlapping blots, thinner at the edge.
    for (let i = 0; i < reach; i += 1) {
      const a = rnd() * TAU;
      const d = Math.sqrt(rnd()) * reach;
      disc(x + Math.cos(a) * d, y + Math.sin(a) * d, 4 + rnd() * 9 * (1 - d / reach) + 2, "rgba(74,20,58,0.3)");
    }
    // Veins crawling outward.
    for (let v = 0; v < 11; v += 1) {
      let px = x;
      let py = y;
      let a = (v / 11) * TAU + rnd() * 0.5;
      for (let s = 0; s < 8; s += 1) {
        a += (rnd() - 0.5) * 1.1;
        const nx = px + Math.cos(a) * reach * 0.14;
        const ny = py + Math.sin(a) * reach * 0.14;
        if (!onFloor(nx, ny)) break;
        m.strokeStyle = "rgba(160,40,86,0.55)";
        m.lineWidth = Math.max(0.6, 3.4 - s * 0.4);
        m.lineCap = "round";
        m.beginPath();
        m.moveTo(px, py);
        m.lineTo(nx, ny);
        m.stroke();
        px = nx;
        py = ny;
      }
    }
    // Egg sacs, and here and there something that looks back.
    for (let i = 0; i < reach / 9; i += 1) {
      const a = rnd() * TAU;
      const d = (0.25 + rnd() * 0.7) * reach;
      const sx = x + Math.cos(a) * d;
      const sy = y + Math.sin(a) * d;
      const r = 2 + rnd() * 3;
      disc(sx, sy, r + 1.2, "rgba(50,10,34,0.8)");
      disc(sx, sy, r, "rgba(196,120,150,0.55)");
      if (i % 3 === 0) {
        disc(sx, sy, r * 0.7, "#e8d96a");
        disc(sx, sy, r * 0.28, "#14030a");
      } else {
        disc(sx - r * 0.3, sy - r * 0.3, r * 0.3, "rgba(255,225,235,0.6)");
      }
    }
  }
}
