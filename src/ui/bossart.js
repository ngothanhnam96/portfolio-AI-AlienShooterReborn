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

/** A segmented worm: the head is one round mouth. Underground only the broken deck shows. */
function maw(c, a, time, flash) {
  if (a.untouchable) {
    disc(c, 0, 0, a.r * 0.9, "rgba(40,22,20,0.85)");
    c.strokeStyle = "#1a0b0a";
    c.lineWidth = 2;
    for (let i = 0; i < 8; i += 1) {
      const an = (i / 8) * TAU + Math.sin(time * 9 + i) * 0.2;
      c.beginPath();
      c.moveTo(Math.cos(an) * 8, Math.sin(an) * 8);
      c.lineTo(Math.cos(an + 0.2) * a.r, Math.sin(an + 0.2) * a.r);
      c.lineTo(Math.cos(an) * (a.r + 9), Math.sin(an) * (a.r + 9));
      c.stroke();
    }
    for (let i = 0; i < 7; i += 1) {
      const an = i * 2.4 + time * 4;
      disc(c, Math.cos(an) * 14, Math.sin(an) * 12, 3 + (i % 3), "#6a4a42");
    }
    return;
  }
  const sink = a.state === "dive" ? 1 - Math.min(0.8, a.t / 0.5) : 1;
  c.save();
  c.scale(sink, sink);
  for (let i = 5; i > 0; i -= 1) {
    const x = -i * 11;
    const y = Math.sin(time * 4 - i * 0.9) * i * 2.2;
    disc(c, x, y, 19 - i * 2, flash ? "#ffffff" : i % 2 ? "#7a2f38" : "#8f3b42");
    for (const s of [-1, 1]) {
      c.strokeStyle = "#3a1216";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x, y + s * (15 - i * 1.6));
      c.lineTo(x - 6, y + s * (23 - i * 2));
      c.stroke();
    }
  }
  disc(c, 0, 0, a.r, flash ? "#ffffff" : "#a8454a");
  const gape = a.state === "spit" ? 1.12 : 1 + 0.06 * Math.sin(time * 6);
  disc(c, 3, 0, a.r * 0.74 * gape, "#3a0a10");
  for (const [ring, count, turn, size] of [[0.72, 16, 0.8, 7], [0.48, 11, -1.2, 5], [0.27, 7, 1.7, 3.5]]) {
    const r = a.r * ring * gape;
    for (let i = 0; i < count; i += 1) {
      const an = (i / count) * TAU + time * turn;
      c.fillStyle = "#f1e3c4";
      c.beginPath();
      c.moveTo(3 + Math.cos(an - 0.16) * r, Math.sin(an - 0.16) * r);
      c.lineTo(3 + Math.cos(an) * (r - size), Math.sin(an) * (r - size));
      c.lineTo(3 + Math.cos(an + 0.16) * r, Math.sin(an + 0.16) * r);
      c.fill();
    }
  }
  disc(c, 3, 0, 3, "#14030a");
  for (let i = 0; i < 7; i += 1) {
    const an = -2.1 + i * 0.7;
    const blink = Math.sin(time * 2 + i * 1.9) > 0.93 ? 0.3 : 1;
    disc(c, Math.cos(an + Math.PI) * a.r * 0.86, Math.sin(an) * a.r * 0.86, 2.2 * blink, "#ffe36a");
  }
  c.restore();
}

/** One great veined eye on trailing nerves, ringed by smaller ones. */
function eye(c, a, time, flash) {
  const fading = a.state === "blink" ? Math.abs(1 - a.t / 0.35) : 1;
  c.globalAlpha = Math.max(0.1, Math.min(1, fading));
  c.strokeStyle = "#7d3a63";
  c.lineCap = "round";
  for (let i = 0; i < 9; i += 1) {
    const an = Math.PI + (i - 4) * 0.34;
    c.lineWidth = 4 - Math.abs(i - 4) * 0.4;
    c.beginPath();
    c.moveTo(Math.cos(an) * 16, Math.sin(an) * 16);
    c.bezierCurveTo(
      Math.cos(an) * 30, Math.sin(an) * 30 + Math.sin(time * 3 + i) * 9,
      Math.cos(an) * 42, Math.sin(an) * 34 - Math.sin(time * 3 + i) * 9,
      Math.cos(an) * 52, Math.sin(an) * 40 + Math.sin(time * 4 + i) * 6,
    );
    c.stroke();
  }
  disc(c, 0, 0, a.r + 4, "#4a1d3c");
  disc(c, 0, 0, a.r, flash ? "#ffffff" : "#eadfce");
  c.strokeStyle = "#b32a3a";
  c.lineWidth = 0.9;
  for (let i = 0; i < 11; i += 1) {
    const an = 0.9 + i * 0.42;
    c.beginPath();
    c.moveTo(Math.cos(an) * a.r, Math.sin(an) * a.r);
    c.lineTo(Math.cos(an + 0.18) * a.r * 0.68, Math.sin(an + 0.18) * a.r * 0.68);
    c.lineTo(Math.cos(an - 0.05) * a.r * 0.44, Math.sin(an - 0.05) * a.r * 0.44);
    c.stroke();
  }
  const open = a.state === "beam" ? 1.25 : 1;
  oval(c, 9, 0, 9 * open, 12 * open, a.state === "beam" ? "#ff3b5c" : "#d07a1e");
  oval(c, 11, 0, 2.4 * open, 9 * open, "#14030a");
  disc(c, 8, -5, 2, "#ffffff");
  for (let i = 0; i < 6; i += 1) {
    const an = (i / 6) * TAU + time * 0.8;
    const x = Math.cos(an) * (a.r + 13);
    const y = Math.sin(an) * (a.r + 13);
    disc(c, x, y, 5, "#4a1d3c");
    if (Math.sin(time * 1.7 + i * 2.6) < 0.9) {
      disc(c, x, y, 3.4, "#eadfce");
      disc(c, x + 1, y, 1.6, "#14030a");
    }
  }
  c.globalAlpha = 1;
}

/**
 * Nữ Hoàng Tổ: a bone-crowned brood mother. Pale plates and a rim light keep her readable on the
 * purple floor; the sac swells before she broods, the jaws glow before the spray, and below half
 * health her plates crack open and glow.
 */
function queen(c, a, time, flash) {
  const angry = a.hp < a.maxHp / 2;
  const spray = a.state === "spray";
  const brood = a.state === "brood";
  const charge = a.state === "charge";
  const beat = 0.5 + 0.5 * Math.sin(time * (angry ? 7 : 4));
  const lean = charge ? 0.1 : 0;
  c.fillStyle = "rgba(0,0,0,0.38)";
  c.beginPath(); c.ellipse(-2, 3, 44, 34, 0, 0, TAU); c.fill();
  c.rotate(lean);
  // Eight jointed legs with a pale rim so they read against the floor.
  c.lineCap = "round";
  c.lineJoin = "round";
  for (let i = 0; i < 8; i += 1) {
    const side = i % 2 ? 1 : -1;
    const row = Math.floor(i / 2);
    const sw = Math.sin(time * (charge ? 14 : 5) + i * 1.3) * 5;
    const bx = 8 - row * 10, kx = bx + 8 + row * 2 + sw, ky = side * (24 + row * 3), fx = bx + 14 - row * 8 + sw * 1.5, fy = side * (40 + row * 4);
    for (const [w, col] of [[6, "#2b0f16"], [3.2, "#c9a27a"]]) {
      c.strokeStyle = col; c.lineWidth = w;
      c.beginPath(); c.moveTo(bx, side * 8); c.lineTo(kx, ky); c.lineTo(fx, fy); c.stroke();
    }
    disc(c, kx, ky, 2.4, "#fff0d0");
  }
  // Abdomen and the glowing brood sac.
  const sac = brood ? 1 + 0.18 * beat : 1;
  oval(c, -24, 0, 25 * sac, 19 * sac, flash ? "#ffffff" : "#2b0f16");
  oval(c, -24, 0, 22 * sac, 16 * sac, flash ? "#ffffff" : "#8a2a3a");
  for (let i = 0; i < 4; i += 1) {
    c.strokeStyle = "rgba(40,10,14,0.7)"; c.lineWidth = 1.4;
    c.beginPath(); c.arc(-24 + i * 4 - 8, 0, 16 - i * 1.5, -1.2, 1.2); c.stroke();
  }
  oval(c, -27, 0, 11 * sac, 8.5 * sac, `rgba(255,${Math.round(80 + 80 * beat)},150,${brood ? 0.95 : 0.6})`);
  oval(c, -29, -2, 4, 2.6, "rgba(255,230,245,0.7)");
  c.strokeStyle = "rgba(255,235,200,0.6)"; c.lineWidth = 1.2;
  c.beginPath(); c.ellipse(-24, 0, 24 * sac, 18 * sac, 0, 0, TAU); c.stroke();
  // Thorax: pale plates over dark flesh.
  oval(c, 4, 0, 18, 16, "#2b0f16");
  oval(c, 4, 0, 15, 13, flash ? "#ffffff" : "#d9c3a0");
  for (const s of [-1, 1]) oval(c, 5, s * 7, 9, 4.5, "#f3e6cc", s * 0.3);
  c.strokeStyle = "#2b0f16"; c.lineWidth = 1.2;
  c.beginPath(); c.moveTo(-6, 0); c.lineTo(15, 0); c.stroke();
  if (angry) {
    c.strokeStyle = `rgba(255,${Math.round(110 + 100 * beat)},60,0.95)`; c.lineWidth = 1.6;
    for (const [x0, y0, x1, y1] of [[-4, -10, 6, -3], [8, 11, 0, 3], [12, -5, 4, 2]]) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
  }
  // Head, mandibles and a crown of bone spikes.
  const jaw = spray ? 5 : 2 + Math.max(0, Math.sin(time * 3)) * 2;
  oval(c, 21, 0, 11, 10, "#2b0f16");
  oval(c, 21, 0, 8.5, 7.5, flash ? "#ffffff" : "#c9ac86");
  c.fillStyle = "#e8dcc0"; c.strokeStyle = "#2b0f16"; c.lineWidth = 1;
  for (const s of [-1, 1]) {
    c.beginPath(); c.moveTo(27, s * 3); c.lineTo(42, s * (8 + jaw)); c.lineTo(31, s * 0.5); c.closePath(); c.fill(); c.stroke();
  }
  for (let i = -2; i <= 2; i += 1) {
    const len = 13 - Math.abs(i) * 2.5;
    c.beginPath(); c.moveTo(15, i * 3.4 - 1.6); c.lineTo(15 - len, i * 6.5); c.lineTo(15, i * 3.4 + 1.6); c.closePath(); c.fill(); c.stroke();
  }
  if (spray) disc(c, 33, 0, 4 + 3 * beat, "rgba(150,255,60,0.9)");
  const eye = angry ? `rgba(255,${Math.round(60 + 80 * beat)},60,1)` : "#ffb02e";
  for (const [x, y, r] of [[25, -3.8, 2.4], [25, 3.8, 2.4], [20, -6.2, 1.5], [20, 6.2, 1.5]]) { disc(c, x, y, r + 1.2, "rgba(255,180,40,0.35)"); disc(c, x, y, r, eye); }
  c.rotate(-lean);
}

const ART = { queen, husk, maw, eye };

export function drawBoss(c, a, time) {
  ART[a.kind]?.(c, a, time, a.hurt > 0);
}

/** Thiên Nhãn's beams, drawn over the darkness; a dashed line while it is still aiming. */
export function drawBeams(c, game, time) {
  const boss = game.boss;
  if (!boss?.beams) return;
  c.save();
  c.lineCap = "round";
  for (const ray of boss.beams) {
    const x = boss.x + Math.cos(ray.angle) * ray.len;
    const y = boss.y + Math.sin(ray.angle) * ray.len;
    const line = (width, color) => {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(boss.x, boss.y);
      c.lineTo(x, y);
      c.stroke();
    };
    if (ray.live) {
      line(15 + Math.sin(time * 40) * 2, "rgba(255,40,90,0.3)");
      line(7, "rgba(255,90,130,0.85)");
      line(2.5, "#fff0f4");
      disc(c, x, y, 6 + Math.sin(time * 30) * 2, "rgba(255,200,210,0.8)");
    } else {
      c.setLineDash([6, 6]);
      line(1 + ray.k * 2, `rgba(255,90,120,${0.35 + 0.5 * ray.k})`);
      c.setLineDash([]);
      // Which way it is about to sweep.
      const turn = ray.angle + boss.sweepDir * 0.5 * ray.k;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(boss.x, boss.y, 58, Math.min(ray.angle, turn), Math.max(ray.angle, turn));
      c.stroke();
    }
  }
  c.restore();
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
