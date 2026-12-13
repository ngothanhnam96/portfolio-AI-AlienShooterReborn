/**
 * What moves on a result card: the shuttle lifting off the pad after a win, a heart monitor
 * going flat after a death, and the numbers counting up.
 */

const W = 320;
const H = 96;
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function shuttle(c, t) {
  c.fillStyle = "#cfe8ff";
  for (let i = 0; i < 34; i += 1) {
    const x = (i * 97) % W;
    const y = (i * 41 + t * (6 + (i % 4) * 5)) % H;
    c.globalAlpha = 0.35 + (i % 5) * 0.13;
    c.fillRect(x, y, 1, 1 + (i % 3 === 0 ? 2 : 0));
  }
  c.globalAlpha = 1;
  // pad
  c.fillStyle = "#2b3644";
  c.fillRect(W / 2 - 62, H - 10, 124, 10);
  c.fillStyle = "#59f08a";
  for (let i = 0; i < 6; i += 1) if (Math.floor(t * 5 + i) % 3) c.fillRect(W / 2 - 54 + i * 21, H - 7, 4, 2);
  // the ship climbs, then hovers high
  const rise = 1 - (1 - Math.min(1, t / 2.2)) ** 3;
  const y = H - 30 - rise * 30 + Math.sin(t * 3) * 1.5;
  const x = W / 2;
  for (const dx of [-9, 9]) {
    const len = 16 + Math.sin(t * 40 + dx) * 4;
    const g = c.createLinearGradient(0, y + 14, 0, y + 14 + len);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.35, "#7ef3ff");
    g.addColorStop(1, "rgba(60,120,255,0)");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(x + dx - 4, y + 13);
    c.lineTo(x + dx + 4, y + 13);
    c.lineTo(x + dx, y + 14 + len);
    c.fill();
  }
  const hull = (points, color) => {
    c.fillStyle = color;
    c.beginPath();
    points.forEach(([px, py], i) => (i ? c.lineTo(x + px, y + py) : c.moveTo(x + px, y + py)));
    c.fill();
  };
  hull([[0, -22], [11, -4], [13, 12], [-13, 12], [-11, -4]], "#c9d4e2");
  hull([[0, -22], [11, -4], [13, 12], [2, 12]], "#97a6ba");
  hull([[-11, -2], [-30, 14], [-12, 11]], "#4d8fa0");
  hull([[11, -2], [30, 14], [12, 11]], "#356b7a");
  hull([[0, -15], [5, -5], [-5, -5]], "#9ef0ff");
}

function monitor(c, t) {
  c.strokeStyle = "rgba(255,77,94,.14)";
  c.lineWidth = 1;
  c.beginPath();
  for (let x = 0.5; x < W; x += 16) {
    c.moveTo(x, 0);
    c.lineTo(x, H);
  }
  for (let y = 0.5; y < H; y += 16) {
    c.moveTo(0, y);
    c.lineTo(W, y);
  }
  c.stroke();
  // Three weakening beats, then a flat line.
  const beat = (x) => {
    for (const [at, size] of [[40, 30], [100, 18], [152, 8]]) {
      const d = x - at;
      if (d > -8 && d <= 0) return -size * (1 + d / 8);
      if (d > 0 && d <= 6) return -size + (size * 1.6 * d) / 6;
      if (d > 6 && d <= 14) return size * 0.6 * (1 - (d - 6) / 8);
    }
    return 0;
  };
  const head = Math.min(W, t * 150);
  c.strokeStyle = "#ff4d5e";
  c.lineWidth = 2;
  c.lineJoin = "round";
  c.beginPath();
  for (let x = 0; x <= head; x += 2) c.lineTo(x, H / 2 + beat(x));
  c.stroke();
  const tip = c.createRadialGradient(head, H / 2 + beat(head), 0, head, H / 2 + beat(head), 14);
  tip.addColorStop(0, "rgba(255,140,150,.9)");
  tip.addColorStop(1, "rgba(255,77,94,0)");
  c.fillStyle = tip;
  c.fillRect(head - 14, H / 2 + beat(head) - 14, 28, 28);
}

function play(canvas, won) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const c = canvas.getContext("2d");
  c.scale(dpr, dpr);
  const t0 = performance.now();
  const frame = (now) => {
    const t = still() ? 4 : (now - t0) / 1000;
    c.clearRect(0, 0, W, H);
    (won ? shuttle : monitor)(c, t);
    if (canvas.isConnected && !still()) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function countUp(el, i) {
  const to = Number(el.dataset.count);
  if (still() || !Number.isFinite(to)) return;
  const final = el.textContent;
  const start = performance.now() + 150 + i * 280;
  const paint = (v) => `${el.dataset.prefix ?? ""}${v.toLocaleString("vi-VN")}${el.dataset.suffix ?? ""}`;
  el.textContent = paint(0);
  const step = (now) => {
    const k = Math.min(1, Math.max(0, now - start) / 800);
    el.textContent = k < 1 ? paint(Math.round(to * (1 - (1 - k) ** 3))) : final;
    if (k < 1 && el.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Bring a freshly opened result card to life. */
export function settle(panel, { won }) {
  const canvas = panel.querySelector(".scene");
  if (canvas) play(canvas, won);
  panel.querySelectorAll("[data-count]").forEach(countUp);
}
