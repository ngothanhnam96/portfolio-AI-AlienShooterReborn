/**
 * How the bosses look, and the telegraphs they lay down. drawBoss draws at the origin facing +x
 * (the renderer has already moved and turned the canvas); drawWarnings and drawBeams draw in
 * world pixels, from what the simulation put on the boss, so what you see is what hits you.
 */

const TAU = Math.PI * 2;

function disc(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

function oval(c, x, y, rx, ry, color, turn = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, turn, 0, TAU);
  c.fill();
}

/** A bent, many-jointed arm ending in three fingers. */
function arm(c, angle, reach, wave, color, width) {
  const ex = Math.cos(angle) * reach * 0.55 + Math.cos(angle + 1.4) * wave;
  const ey = Math.sin(angle) * reach * 0.55 + Math.sin(angle + 1.4) * wave;
  const hx = Math.cos(angle) * reach - Math.cos(angle + 1.4) * wave * 0.4;
  const hy = Math.sin(angle) * reach - Math.sin(angle + 1.4) * wave * 0.4;
  c.strokeStyle = color;
  c.lineCap = "round";
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(Math.cos(angle) * 8, Math.sin(angle) * 8);
  c.lineTo(ex, ey);
  c.lineTo(hx, hy);
  c.stroke();
  c.lineWidth = width * 0.45;
  for (const f of [-0.6, 0, 0.6]) {
    c.beginPath();
    c.moveTo(hx, hy);
    c.lineTo(hx + Math.cos(angle + f) * 6, hy + Math.sin(angle + f) * 6);
    c.stroke();
  }
}

/** A face that did not come off: hollow eyes and an open mouth. */
function face(c, x, y, r, time, seed) {
  disc(c, x, y, r, "#d8c2b4");
  const gape = 1 + 0.5 * Math.max(0, Math.sin(time * 3 + seed * 2.3));
  disc(c, x + r * 0.15, y - r * 0.38, r * 0.24, "#1c0c10");
  disc(c, x + r * 0.15, y + r * 0.38, r * 0.24, "#1c0c10");
  oval(c, x + r * 0.55, y, r * 0.2 * gape, r * 0.3, "#3a0d14");
}

function husk(c, a, time, flash) {
  const windup = a.state === "lunge" && a.t < 0.7;
  for (let i = 0; i < 6; i += 1) {
    const side = i % 2 ? 1 : -1;
    arm(c, side * (0.7 + Math.floor(i / 2) * 0.8), 34 + Math.sin(time * 5 + i) * 3, Math.sin(time * 4 + i * 1.7) * 7, "#8c6a68", 3.4);
  }
  // The one arm that is far too big.
  arm(c, windup ? -0.9 : -0.15, windup ? 30 : 44 + Math.sin(time * 6) * 2, 6, "#a3787a", 7);
  c.fillStyle = flash ? "#ffffff" : "#a98a86";
  c.beginPath();
  for (let i = 0; i <= 18; i += 1) {
    const an = (i / 18) * TAU;
    const r = a.r * (0.95 + 0.16 * Math.sin(an * 5 + 1.3) + 0.05 * Math.sin(time * 3 + an * 2));
    c[i ? "lineTo" : "moveTo"](Math.cos(an) * r, Math.sin(an) * r);
  }
  c.fill();
  oval(c, -6, 4, 11, 8, "rgba(122,62,70,0.55)", 0.4);
  oval(c, 5, -8, 9, 7, "rgba(90,60,90,0.5)", -0.5);
  c.strokeStyle = "#2b1015";
  c.lineWidth = 1;
  for (const [x0, y0, x1, y1] of [[-18, -6, 14, 3], [-4, -19, -10, 17], [2, 5, 16, 15]]) {
    c.beginPath();
    c.moveTo(x0, y0);
    c.quadraticCurveTo((x0 + x1) / 2 + 4, (y0 + y1) / 2 - 4, x1, y1);
    c.stroke();
    for (let k = 1; k < 7; k += 1) {
      const x = x0 + ((x1 - x0) * k) / 7;
      const y = y0 + ((y1 - y0) * k) / 7;
      c.beginPath();
      c.moveTo(x - 2.5, y - 2);
      c.lineTo(x + 2.5, y + 2);
      c.stroke();
    }
  }
  face(c, 13, -7, 7, time, 1);
  face(c, 11, 10, 5.5, time, 2);
  face(c, -9, -9, 5, time, 3);
  face(c, -13, 7, 4.2, time, 4);
}

const ART = { husk };

export function drawBoss(c, a, time) {
  ART[a.kind]?.(c, a, time, a.hurt > 0);
}

/** Telegraphs painted on the deck: where a blow is about to land. */
export function drawWarnings(c, game, time) {
  const w = game.boss?.warn;
  if (!w) return;
  c.save();
  c.fillStyle = `rgba(255,50,60,${0.1 + 0.2 * w.k})`;
  c.beginPath();
  c.arc(w.x, w.y, w.r, 0, TAU);
  c.fill();
  c.strokeStyle = "rgba(255,90,90,0.9)";
  c.lineWidth = 1.5;
  c.setLineDash([7, 5]);
  c.lineDashOffset = -time * 24;
  c.stroke();
  c.setLineDash([]);
  c.beginPath();
  c.arc(w.x, w.y, w.r * w.k, 0, TAU);
  c.stroke();
  c.restore();
}
