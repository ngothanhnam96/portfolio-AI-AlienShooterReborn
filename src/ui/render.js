/**
 * Canvas renderer: pre-drawn map, persistent splat decals, code-drawn sprites, a flashlight
 * lighting pass and a minimap. Reads game state, never changes it.
 */

import { TILE, VIEW_W, VIEW_H } from "../core/constants.js";
import { ALIENS } from "../core/aliens.js";
import { WEAPONS } from "../core/weapons.js";
import { paintStation } from "./station.js";
import { paintCreep } from "./creep.js";
import { drawBeams, drawBoss, drawWarnings } from "./bossart.js";

export const THEMES = {
  cargo: { floor: "#2c3440", floor2: "#323b48", line: "#3c4756", wall: "#56606e", wallTop: "#7a8696", wallFront: "#363d48", accent: "#f2b134" },
  lab: { floor: "#cfd8dc", floor2: "#c3ced3", line: "#aebcc3", wall: "#6f8b94", wallTop: "#9fb8c0", wallFront: "#4f666e", accent: "#33c3c9" },
  reactor: { floor: "#2a2620", floor2: "#312c25", line: "#3f382e", wall: "#5c5040", wallTop: "#867659", wallFront: "#3a3228", accent: "#ffcc33" },
  hydro: { floor: "#1d2a22", floor2: "#22322a", line: "#2c4033", wall: "#3c5a45", wallTop: "#5d8467", wallFront: "#26382b", accent: "#7be37b" },
  hive: { floor: "#2a1d2e", floor2: "#311f36", line: "#40274a", wall: "#4d2e55", wallTop: "#744382", wallFront: "#2e1a34", accent: "#d65cff" },
};

const ALIEN_COLORS = {
  crawler: { body: "#7a3b2e", dark: "#4a2019", light: "#b0603f", eye: "#ffdf5d" },
  spitter: { body: "#3f6b2f", dark: "#24401b", light: "#8fdc4a", eye: "#e6ff6b" },
  brute: { body: "#5a5468", dark: "#35303f", light: "#8e86a3", eye: "#ff4d4d" },
  exploder: { body: "#a8b83a", dark: "#6c7820", light: "#eaff7a", eye: "#ffffff" },
  queen: { body: "#4b2a5c", dark: "#2a1535", light: "#9a5cc0", eye: "#ff3b6b" },
  husk: { body: "#a98a86" },
  maw: { body: "#a8454a" },
  eye: { body: "#eadfce" },
  hand: { body: "#b99c92", dark: "#6d4a4c" },
};

// Particles --------------------------------------------------------------------------------------

export class Particles {
  constructor() {
    this.items = [];
  }

  add(p) {
    if (this.items.length > 900) this.items.shift();
    this.items.push({ vx: 0, vy: 0, drag: 0.9, size: 2, life: 0.4, shape: "dot", ...p, age: 0 });
  }

  burst(x, y, color, count, speed, extra = {}) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      this.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color, size: 1 + Math.random() * 2, life: 0.3 + Math.random() * 0.3, ...extra });
    }
  }

  explosion(x, y, radius) {
    this.add({ x, y, shape: "ring", color: "#ffe9a8", size: radius, life: 0.35 });
    this.add({ x, y, shape: "flash", color: "#fff1c4", size: radius * 0.9, life: 0.18, light: radius * 2.2 });
    this.burst(x, y, "#ffb347", 18, radius * 3, { life: 0.5, size: 3 });
    this.burst(x, y, "#ff6a2a", 12, radius * 2, { life: 0.6, size: 3 });
    for (let i = 0; i < 8; i += 1) {
      const a = Math.random() * Math.PI * 2;
      this.add({ x: x + Math.cos(a) * radius * 0.3, y: y + Math.sin(a) * radius * 0.3, vx: Math.cos(a) * 30, vy: Math.sin(a) * 30, shape: "smoke", color: "#3a3a3a", size: 8 + Math.random() * 8, life: 0.9 + Math.random() * 0.6, drag: 0.94 });
    }
  }

  update(dt) {
    for (const p of this.items) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const d = Math.pow(p.drag, dt * 60);
      p.vx *= d;
      p.vy *= d;
    }
    this.items = this.items.filter((p) => p.age < p.life);
  }
}

// Renderer -------------------------------------------------------------------------------------------

export function createRenderer(canvas) {
  const ctx = canvas.getContext("2d");
  const light = document.createElement("canvas");
  light.width = VIEW_W;
  light.height = VIEW_H;
  const lctx = light.getContext("2d");
  let scale = 1;
  let shake = 0;
  let cam = { x: 0, y: 0 };
  let mapLayer = null;
  let decals = null;
  let dctx = null;
  let mapFor = null;
  let lamps = [];
  let waves = []; // shockwaves and boss rays, in world pixels
  let call = null; // the big words over the battle
  let chain = { n: 0, at: 0 };
  let slowUntil = 0;
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  function resize() {
    const root = document.documentElement;
    const top = canvas.parentElement.getBoundingClientRect().top;
    const box = { width: root.clientWidth, height: root.clientHeight - top };
    const dpr = window.devicePixelRatio || 1;
    const fit = Math.min(box.width / VIEW_W, box.height / VIEW_H);
    scale = Math.max(1, Math.round(fit * dpr));
    canvas.width = VIEW_W * scale;
    canvas.height = VIEW_H * scale;
    canvas.style.width = `${Math.floor(VIEW_W * fit)}px`;
    canvas.style.height = `${Math.floor(VIEW_H * fit)}px`;
  }

  /** Screen (client) position → world angle from the player, for mouse aiming. */
  function toWorldAngle(game, clientX, clientY) {
    const box = canvas.getBoundingClientRect();
    const wx = ((clientX - box.left) / box.width) * VIEW_W + cam.x;
    const wy = ((clientY - box.top) / box.height) * VIEW_H + cam.y;
    return Math.atan2(wy - game.player.y, wx - game.player.x);
  }

  function prepare(game) {
    const { map } = game;
    const theme = THEMES[game.mission.theme];
    mapLayer = document.createElement("canvas");
    mapLayer.width = map.pixelW;
    mapLayer.height = map.pixelH;
    const m = mapLayer.getContext("2d");
    lamps = paintStation(m, map, theme, game.mission.theme);
    paintCreep(m, map, [...map.nests.map((n) => ({ x: n.x, y: n.y, reach: 78 })), ...(map.boss ? [{ x: map.boss.x, y: map.boss.y, reach: 130 }] : [])]);
    decals = document.createElement("canvas");
    decals.width = map.pixelW;
    decals.height = map.pixelH;
    dctx = decals.getContext("2d");
    mapFor = game;
  }

  function splat(x, y, color, size) {
    if (!dctx) return;
    dctx.fillStyle = color;
    for (let i = 0; i < 5; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * size;
      dctx.globalAlpha = 0.5 + Math.random() * 0.3;
      dctx.beginPath();
      dctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, size * (0.25 + Math.random() * 0.4), 0, Math.PI * 2);
      dctx.fill();
    }
    dctx.globalAlpha = 1;
  }

  function scorch(x, y, radius) {
    if (!dctx) return;
    const g = dctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, "rgba(0,0,0,0.55)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    dctx.fillStyle = g;
    dctx.beginPath();
    dctx.arc(x, y, radius, 0, Math.PI * 2);
    dctx.fill();
  }

  function updateCamera(game, dt) {
    const p = game.player;
    const lead = 34;
    const tx = p.x + Math.cos(p.angle) * lead - VIEW_W / 2;
    const ty = p.y + Math.sin(p.angle) * lead - VIEW_H / 2;
    const k = 1 - Math.pow(0.0005, dt);
    cam.x += (tx - cam.x) * k;
    cam.y += (ty - cam.y) * k;
    cam.x = Math.max(0, Math.min(game.map.pixelW - VIEW_W, cam.x));
    cam.y = Math.max(0, Math.min(game.map.pixelH - VIEW_H, cam.y));
  }

  function snapCamera(game) {
    cam = { x: game.player.x - VIEW_W / 2, y: game.player.y - VIEW_H / 2 };
    updateCamera(game, 1);
  }

  // Sprites ----------------------------------------------------------------------------------------

  function circle(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function ellipse(x, y, rx, ry, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function legs(count, length, spread, phase, color, width = 1.4) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < count; i += 1) {
        const base = (i / (count - 1) - 0.5) * spread;
        const swing = Math.sin(phase + i * 2.1 + (side > 0 ? Math.PI : 0)) * 0.25;
        const a = side * (Math.PI / 2) + base * side + swing;
        const kx = Math.cos(a) * length * 0.6;
        const ky = Math.sin(a) * length * 0.6;
        ctx.beginPath();
        ctx.moveTo(base * 4, 0);
        ctx.lineTo(kx, ky);
        ctx.lineTo(kx + Math.cos(a + side * 0.6) * length * 0.5, ky + Math.sin(a + side * 0.6) * length * 0.5);
        ctx.stroke();
      }
    }
  }

  function drawAlien(a, time) {
    const c = ALIEN_COLORS[a.kind];
    const flash = a.hurt > 0;
    ctx.save();
    ctx.translate(a.x, a.y);
    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    if (!a.untouchable) ctx.ellipse(2, 3, a.r * 1.1, a.r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(a.angle);
    const phase = time * (a.kind === "crawler" ? 22 : 12) + a.id;
    const body = flash ? "#ffffff" : c.body;
    switch (a.kind) {
      case "crawler":
        legs(3, 11, 1.4, phase, c.dark);
        ellipse(-3, 0, 6, 4.5, body);
        ellipse(3, 0, 4, 3.5, flash ? "#fff" : c.light);
        ctx.strokeStyle = c.dark;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(6, -2);
        ctx.lineTo(9, -3.5);
        ctx.moveTo(6, 2);
        ctx.lineTo(9, 3.5);
        ctx.stroke();
        circle(5, -1.5, 0.9, c.eye);
        circle(5, 1.5, 0.9, c.eye);
        break;
      case "spitter":
        legs(4, 14, 1.6, phase, c.dark);
        ellipse(-5, 0, 8, 7, body);
        ellipse(-6, 0, 5, 4.5, flash ? "#fff" : c.light);
        ellipse(4, 0, 4.5, 4, c.dark);
        circle(-6, 0, 2 + Math.sin(time * 6 + a.id) * 0.8, "#eaff9a");
        circle(7, -1.5, 1, c.eye);
        circle(7, 1.5, 1, c.eye);
        break;
      case "brute": {
        legs(3, 14, 1.2, phase, c.dark, 2.6);
        const glow = a.state === "windup" ? 0.5 + 0.5 * Math.sin(time * 30) : 0;
        ellipse(-4, 0, 14, 12, body);
        ctx.strokeStyle = c.dark;
        ctx.lineWidth = 1.5;
        for (const x of [-12, -6, 0]) {
          ctx.beginPath();
          ctx.arc(x, 0, 11, -1.1, 1.1);
          ctx.stroke();
        }
        ellipse(8, 0, 7, 8, flash ? "#fff" : c.light);
        // Claws
        ctx.fillStyle = c.dark;
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(10, s * 6);
          ctx.lineTo(19, s * 10);
          ctx.lineTo(13, s * 3);
          ctx.fill();
        }
        circle(12, -3, 1.6, glow ? `rgba(255,${80 - glow * 80},60,1)` : c.eye);
        circle(12, 3, 1.6, glow ? `rgba(255,${80 - glow * 80},60,1)` : c.eye);
        break;
      }
      case "exploder": {
        const fuse = a.state === "fuse";
        const pulse = fuse ? 1 + 0.25 * Math.sin(time * 40) : 1 + 0.08 * Math.sin(time * 8 + a.id);
        legs(3, 8, 1.4, phase, c.dark);
        circle(0, 0, 8 * pulse, fuse && Math.sin(time * 40) > 0 ? "#ffffff" : body);
        circle(-1, -1, 5 * pulse, flash ? "#fff" : c.light);
        ctx.strokeStyle = c.dark;
        ctx.lineWidth = 0.8;
        for (let i = 0; i < 5; i += 1) {
          const ang = (i / 5) * Math.PI * 2 + 0.3;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(Math.cos(ang + 0.4) * 4, Math.sin(ang + 0.4) * 4, Math.cos(ang) * 7 * pulse, Math.sin(ang) * 7 * pulse);
          ctx.stroke();
        }
        break;
      }
      case "queen": {
        legs(5, 34, 1.8, phase * 0.6, c.dark, 3.2);
        ellipse(-22, 0, 22, 17, flash ? "#fff" : c.dark);
        ellipse(-22, 0, 16, 12, body);
        for (let i = 0; i < 4; i += 1) circle(-30 + i * 6, 0, 2.4, `rgba(255,90,140,${0.5 + 0.4 * Math.sin(time * 4 + i)})`);
        ellipse(4, 0, 16, 14, body);
        ellipse(4, 0, 11, 9, flash ? "#fff" : c.light);
        ellipse(20, 0, 10, 9, c.dark);
        ctx.fillStyle = c.dark;
        for (let i = -2; i <= 2; i += 1) {
          ctx.beginPath();
          ctx.moveTo(14, i * 4);
          ctx.lineTo(4, i * 7 + (i > 0 ? 4 : -4));
          ctx.lineTo(16, i * 4 + 1);
          ctx.fill();
        }
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(26, s * 4);
          ctx.lineTo(38, s * 9);
          ctx.lineTo(29, s * 1);
          ctx.fill();
        }
        circle(24, -3.5, 2.4, c.eye);
        circle(24, 3.5, 2.4, c.eye);
        break;
      }
      case "hand":
        for (let i = 0; i < 5; i += 1) {
          const an = (i - 2) * 0.5;
          ctx.strokeStyle = c.dark;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(an) * 5, Math.sin(an) * 5);
          ctx.lineTo(Math.cos(an) * 9 + Math.sin(phase + i), Math.sin(an) * 9);
          ctx.stroke();
        }
        ellipse(-2, 0, 5, 4.5, body);
        ellipse(-6, 0, 2.5, 3, "#6a1b24");
        circle(-1, 0, 1.4, "#ffdf5d");
        break;
      default:
        if (ALIENS[a.kind].boss) drawBoss(ctx, a, time);
        else circle(0, 0, a.r, body);
    }
    ctx.restore();
  }

  function drawNest(n, time) {
    const pulse = 1 + 0.06 * Math.sin(time * 3 + n.id);
    ctx.save();
    ctx.translate(n.x, n.y);
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(2, 4, 20, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    const hurt = n.hurt > 0;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2 + n.id;
      circle(Math.cos(a) * 11 * pulse, Math.sin(a) * 9 * pulse, 8, hurt ? "#fff" : "#4d2a4f");
    }
    circle(0, 0, 13 * pulse, hurt ? "#fff" : "#6b3a6b");
    circle(0, 0, 8 * pulse, n.active ? "#8a4b84" : "#5d3559");
    circle(0, 0, 4.5 * pulse, n.active ? `rgba(140,255,120,${0.7 + 0.3 * Math.sin(time * 6)})` : "#5b8a4f");
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2 + 0.7;
      circle(Math.cos(a) * 7, Math.sin(a) * 6, 2.2, "#c6ff9a");
    }
    // Health ring
    ctx.strokeStyle = "rgba(255,80,120,0.9)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 21, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * n.hp) / n.maxHp);
    ctx.stroke();
    ctx.restore();
  }

  function drawPlayer(game, time) {
    const p = game.player;
    if (!p.alive) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.beginPath();
    ctx.ellipse(2, 3, 10, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    if (p.dashT > 0) ctx.globalAlpha = 0.55;
    ctx.rotate(p.angle);
    const walk = p.moving ? Math.sin(time * 16) * 3 : 0;
    const flash = p.hurt > 0.15;
    // Boots
    ellipse(-1 + walk, -5, 4, 2.6, "#22272e");
    ellipse(-1 - walk, 5, 4, 2.6, "#22272e");
    // Backpack, body, shoulders
    ellipse(-6, 0, 4, 6, "#3b4a3f");
    ellipse(0, 0, 6.5, 8.5, flash ? "#ffffff" : "#2f6f73");
    ellipse(1, -7, 3.2, 3, flash ? "#ffffff" : "#3f8c90");
    ellipse(1, 7, 3.2, 3, flash ? "#ffffff" : "#3f8c90");
    // Gun
    const weapon = WEAPONS[p.weapon];
    const length = { pistol: 9, smg: 13, shotgun: 15, flamer: 15, plasma: 16, rocket: 18 }[p.weapon] ?? 12;
    const width = { rocket: 4, flamer: 4, plasma: 3.4, shotgun: 3 }[p.weapon] ?? 2.4;
    ctx.fillStyle = "#1d2126";
    ctx.fillRect(2, 1.5, length, width);
    ctx.fillStyle = weapon.color;
    ctx.fillRect(2 + length - 3, 1.5, 3, width);
    ellipse(4, 3, 2.2, 2, "#e0b48a");
    // Helmet
    circle(1, 0, 4.6, flash ? "#ffffff" : "#4a5a52");
    ellipse(3.4, 0, 1.8, 3.2, "#9ef0ff");
    ctx.restore();
  }

  /** The loader walker: two legs, a yellow hull, a cannon on each side. */
  function drawMech(game, mech, time) {
    const riding = game.riding === mech;
    const p = game.player;
    const x = riding ? p.x : mech.x;
    const y = riding ? p.y : mech.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.beginPath();
    ctx.ellipse(3, 5, 19, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!riding) {
      // A beckoning ring while it waits for a pilot.
      ctx.strokeStyle = `rgba(255,190,50,${0.45 + 0.35 * Math.sin(time * 4)})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.lineDashOffset = -time * 14;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.rotate(riding ? p.angle : mech.angle);
    const stride = riding && p.moving ? Math.sin(time * 11) * 5 : 0;
    ctx.fillStyle = "#30363d";
    ctx.fillRect(-9 + stride, -17, 15, 7);
    ctx.fillRect(-9 - stride, 10, 15, 7);
    for (const s of [-1, 1]) {
      ctx.fillStyle = "#4a525b";
      ctx.fillRect(-2, s * 8 - 3, 20, 6);
      ctx.fillStyle = "#1b1f24";
      ctx.fillRect(16, s * 8 - 2, 5, 4);
    }
    ellipse(-2, 0, 13, 12, "#c98a12");
    ellipse(-1, -1, 10, 9, "#f2b134");
    ctx.strokeStyle = "#2a2118";
    ctx.lineWidth = 1.6;
    for (let k = 0; k < 3; k += 1) {
      ctx.beginPath();
      ctx.moveTo(-12 + k * 3, -6);
      ctx.lineTo(-9 + k * 3, 6);
      ctx.stroke();
    }
    ellipse(5, 0, 5, 6, "#163039");
    if (riding) {
      circle(4, 0, 3.4, p.hurt > 0 ? "#ffffff" : "#4a5a52");
      ellipse(6, 0, 1.2, 2.4, "#9ef0ff");
    } else {
      ellipse(6, -2, 1.5, 2.5, "rgba(158,240,255,0.5)");
    }
    ctx.restore();
    // Hull strength
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(x - 17, y + 21, 34, 4);
    ctx.fillStyle = mech.hp / mech.maxHp > 0.35 ? "#ffb020" : "#ff4d5e";
    ctx.fillRect(x - 16, y + 22, 32 * (mech.hp / mech.maxHp), 2);
  }

  /** A four-rotor escort, floating: its shadow sits well below it. */
  function drawDrone(d, time) {
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath();
    ctx.ellipse(3, 9, 6, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(0, Math.sin(time * 5 + d.slot * 3) * 1.5 - 3);
    ctx.rotate(d.angle);
    for (const [x, y] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) {
      ctx.strokeStyle = "#566570";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(x, y);
      ctx.stroke();
      ellipse(x, y, 3.2, 3.2, "rgba(180,240,255,0.25)");
      const blade = time * 40 + x;
      ctx.strokeStyle = "rgba(220,250,255,0.8)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x - Math.cos(blade) * 3, y - Math.sin(blade) * 3);
      ctx.lineTo(x + Math.cos(blade) * 3, y + Math.sin(blade) * 3);
      ctx.stroke();
    }
    circle(0, 0, 3.8, "#cdd8df");
    ctx.fillStyle = "#2a3540";
    ctx.fillRect(1, -1, 6, 2);
    circle(1, 0, 1.6, "#59f0b0");
    ctx.restore();
  }

  function drawPickup(item, time) {
    const bob = Math.sin(time * 4 + item.x) * 1.2;
    const x = item.x;
    const y = item.y + bob;
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath();
    ctx.ellipse(item.x, item.y + 7, 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    if (item.kind === "medkit") {
      ctx.fillStyle = "#f2f2f2";
      ctx.fillRect(x - 7, y - 6, 14, 12);
      ctx.fillStyle = "#e23b3b";
      ctx.fillRect(x - 1.5, y - 4, 3, 8);
      ctx.fillRect(x - 4, y - 1.5, 8, 3);
    } else if (item.kind === "ammo") {
      ctx.fillStyle = "#4e6b2e";
      ctx.fillRect(x - 8, y - 5, 16, 10);
      ctx.fillStyle = "#f2c94c";
      for (let i = 0; i < 4; i += 1) ctx.fillRect(x - 6 + i * 3.5, y - 3, 2, 6);
    } else if (item.kind === "credits") {
      circle(x, y, 6, "#c9962b");
      circle(x, y, 4.5, "#f5d76e");
      ctx.fillStyle = "#8a6514";
      ctx.font = "bold 7px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("¢", x, y + 0.5);
    } else if (item.kind === "grenades") {
      circle(x - 3, y, 4, "#4c5a2c");
      circle(x + 3, y, 4, "#5a6a33");
      ctx.fillStyle = "#c9c9c9";
      ctx.fillRect(x - 4, y - 5, 2, 2);
      ctx.fillRect(x + 2, y - 5, 2, 2);
    }
  }

  function drawBarrel(b) {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(b.x + 2, b.y + 3, 9, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    circle(b.x, b.y, 9, "#a8322c");
    circle(b.x, b.y, 7, "#cf4a3d");
    ctx.strokeStyle = "#f5c542";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
    ctx.stroke();
    circle(b.x, b.y, 1.6, "#2b0f0d");
  }

  function drawExit(game, time) {
    const { exit } = game.map;
    const open = game.exitOpen;
    const color = open ? "#59f08a" : "#ff4d5e";
    ctx.save();
    ctx.translate(exit.x, exit.y);
    ctx.fillStyle = "#14181d";
    ctx.fillRect(-14, -14, 28, 28);
    ctx.strokeStyle = color;
    ctx.globalAlpha = open ? 0.6 + 0.4 * Math.sin(time * 5) : 0.8;
    ctx.lineWidth = 2;
    ctx.strokeRect(-12, -12, 24, 24);
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i += 1) {
      const y = -6 + i * 6 - (open ? (time * 12) % 6 : 0);
      ctx.beginPath();
      ctx.moveTo(-6, y + 3);
      ctx.lineTo(0, y - 2);
      ctx.lineTo(6, y + 3);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawShots(game, time) {
    for (const s of game.shots) {
      const a = Math.atan2(s.vy, s.vx);
      if (s.weapon === "mech") {
        ctx.strokeStyle = "#ffb020";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(s.x - Math.cos(a) * 9, s.y - Math.sin(a) * 9);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();
        circle(s.x, s.y, 1.5, "#fff6d0");
        continue;
      }
      if (s.weapon === "drone") {
        ctx.strokeStyle = "#8ffcd0";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(s.x - Math.cos(a) * 7, s.y - Math.sin(a) * 7);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();
        continue;
      }
      const w = WEAPONS[s.weapon];
      if (w.flame) {
        const t = 1 - s.life / s.maxLife;
        const r = 3 + t * 9;
        ctx.globalAlpha = 0.85 * (1 - t);
        circle(s.x, s.y, r, t < 0.3 ? "#fff3b0" : t < 0.6 ? "#ff9b2f" : "#d4401e");
        ctx.globalAlpha = 1;
        continue;
      }
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(a);
      if (s.weapon === "plasma") {
        ctx.fillStyle = "rgba(126,243,255,0.35)";
        ctx.fillRect(-12, -3, 16, 6);
        ctx.fillStyle = "#dffcff";
        ctx.fillRect(-8, -1.5, 12, 3);
      } else if (s.weapon === "rocket") {
        ctx.fillStyle = "#c8c8c8";
        ctx.fillRect(-6, -2, 9, 4);
        ctx.fillStyle = "#ff5d5d";
        ctx.fillRect(3, -2, 3, 4);
        ctx.fillStyle = `rgba(255,${180 + Math.random() * 60},80,0.9)`;
        ctx.fillRect(-10, -1.5, 4, 3);
      } else {
        ctx.fillStyle = w.color;
        ctx.fillRect(-7, -0.8, 9, 1.6);
        ctx.fillStyle = "#fffbe6";
        ctx.fillRect(0, -0.8, 2, 1.6);
      }
      ctx.restore();
    }
    for (const s of game.spits) {
      circle(s.x, s.y, 4.4, "rgba(160,255,80,0.35)");
      circle(s.x, s.y, 3, "#a6ff4d");
      circle(s.x - 1, s.y - 1, 1.2, "#f2ffd6");
    }
    for (const g of game.grenades) {
      circle(g.x, g.y, 3.6, "#4c5a2c");
      if (Math.sin(time * (10 + g.t * 30)) > 0) circle(g.x, g.y - 1, 1.2, "#ff3b3b");
    }
  }

  function drawParticles(particles) {
    for (const p of particles.items) {
      const t = p.age / p.life;
      ctx.globalAlpha = Math.max(0, 1 - t);
      if (p.shape === "ring") {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2 * (1 - t) + 0.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.3 + t * 0.9), 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === "flash") {
        circle(p.x, p.y, p.size * (1 - t * 0.5), p.color);
      } else if (p.shape === "smoke") {
        ctx.globalAlpha = 0.35 * (1 - t);
        circle(p.x, p.y, p.size * (0.6 + t), p.color);
      } else if (p.shape === "text") {
        ctx.fillStyle = p.color;
        ctx.font = "bold 8px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(p.text, p.x, p.y);
      } else if (p.shape === "shell") {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - 1, p.y - 0.5, 2, 1);
      } else {
        circle(p.x, p.y, p.size * (1 - t * 0.5), p.color);
      }
    }
    ctx.globalAlpha = 1;
  }

  /** Darkness with a flashlight cone, a halo, and lights from muzzle flashes, explosions, nests. */
  function drawLighting(game, particles, time, flashes) {
    const dark = game.mission.dark;
    lctx.globalCompositeOperation = "source-over";
    lctx.clearRect(0, 0, VIEW_W, VIEW_H);
    lctx.fillStyle = `rgba(4,6,12,${dark})`;
    lctx.fillRect(0, 0, VIEW_W, VIEW_H);
    lctx.globalCompositeOperation = "destination-out";
    const p = game.player;
    const px = p.x - cam.x;
    const py = p.y - cam.y;
    const hole = (x, y, r, strength = 1) => {
      const g = lctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, "rgba(0,0,0,0)");
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(x, y, r, 0, Math.PI * 2);
      lctx.fill();
    };
    hole(px, py, 70, 0.95);
    for (const m of game.mechs) hole(m.x - cam.x, m.y - cam.y, 40, 0.6);
    for (const d of game.drones) hole(d.x - cam.x, d.y - cam.y, 26, 0.6);
    const big = game.boss;
    if (big?.awake && !big.untouchable) hole(big.x - cam.x, big.y - cam.y, big.r * 3, 0.7);
    if (p.alive) {
      const len = 260;
      const half = 0.42;
      const g = lctx.createRadialGradient(px, py, 10, px, py, len);
      g.addColorStop(0, "rgba(0,0,0,1)");
      g.addColorStop(0.7, "rgba(0,0,0,0.75)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.moveTo(px, py);
      lctx.arc(px, py, len, p.angle - half, p.angle + half);
      lctx.closePath();
      lctx.fill();
    }
    for (const n of game.nests) hole(n.x - cam.x, n.y - cam.y, n.active ? 46 : 30, 0.6);
    hole(game.map.exit.x - cam.x, game.map.exit.y - cam.y, 40, game.exitOpen ? 0.8 : 0.45);
    for (const s of game.shots) if (s.weapon === "plasma" || s.weapon === "flamer" || s.weapon === "rocket") hole(s.x - cam.x, s.y - cam.y, s.weapon === "flamer" ? 26 : 30, 0.5);
    for (const s of game.spits) hole(s.x - cam.x, s.y - cam.y, 14, 0.5);
    for (const l of lamps) if (onScreen(l)) hole(l.x - cam.x, l.y - cam.y + 8, 34, 0.55);
    for (const f of flashes) hole(f.x - cam.x, f.y - cam.y, f.r, 0.9);
    for (const q of particles.items) if (q.light) hole(q.x - cam.x, q.y - cam.y, q.light * (1 - q.age / q.life), 1);
    ctx.drawImage(light, 0, 0);
    drawGlows(game, time, flashes);
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    drawBeams(ctx, game, time);
    ctx.restore();
  }

  const onScreen = (o) => o.x > cam.x - 60 && o.y > cam.y - 60 && o.x < cam.x + VIEW_W + 60 && o.y < cam.y + VIEW_H + 60;

  /** Coloured light laid over the darkness: lamps, nests, the exit, acid, plasma and fire. */
  function drawGlows(game, time, flashes) {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const glow = (wx, wy, r, color, a) => {
      const x = wx - cam.x;
      const y = wy - cam.y;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = a;
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    for (const l of lamps) if (onScreen(l)) glow(l.x, l.y + 4, 24, l.color, 0.22 + (still ? 0 : Math.sin(time * 2 + l.x) * 0.05));
    for (const n of game.nests) if (onScreen(n)) glow(n.x, n.y, 40, n.active ? "#8cff78" : "#9a5cc0", 0.24);
    glow(game.map.exit.x, game.map.exit.y, 36, game.exitOpen ? "#59f08a" : "#ff4d5e", 0.3);
    for (const s of game.spits) glow(s.x, s.y, 14, "#a6ff4d", 0.45);
    for (const s of game.shots) {
      if (s.weapon === "plasma") glow(s.x, s.y, 20, "#7ef3ff", 0.45);
      else if (s.weapon === "flamer") glow(s.x, s.y, 18, "#ff8a2f", 0.25);
      else if (s.weapon === "rocket") glow(s.x, s.y, 20, "#ffb347", 0.45);
    }
    for (const f of flashes) glow(f.x, f.y, f.r * 0.8, "#ffcf7a", 0.22);
    ctx.restore();
  }

  function drawMinimap(game) {
    const { map } = game;
    const w = 86;
    const k = w / map.pixelW;
    const h = map.pixelH * k;
    const x0 = VIEW_W - w - 6;
    const y0 = 6;
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = "#05070a";
    ctx.fillRect(x0 - 2, y0 - 2, w + 4, h + 4);
    ctx.drawImage(mapLayer, x0, y0, w, h);
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#ff4d8d";
    for (const n of game.nests) ctx.fillRect(x0 + n.x * k - 1.5, y0 + n.y * k - 1.5, 3, 3);
    const q = game.boss;
    if (q) ctx.fillRect(x0 + q.x * k - 2.5, y0 + q.y * k - 2.5, 5, 5);
    ctx.fillStyle = game.exitOpen ? "#59f08a" : "#ff4d5e";
    ctx.fillRect(x0 + game.map.exit.x * k - 2, y0 + game.map.exit.y * k - 2, 4, 4);
    ctx.fillStyle = "#7ef3ff";
    ctx.fillRect(x0 + game.player.x * k - 1.5, y0 + game.player.y * k - 1.5, 3, 3);
  }

  /** Shockwaves, the Queen's last light and the shouted call, above the darkness. */
  function drawMoments(dt) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const w of waves) {
      w.t += dt;
      const k = w.t / w.life;
      const x = w.x - cam.x;
      const y = w.y - cam.y;
      ctx.globalAlpha = Math.max(0, 1 - k);
      if (w.rays) {
        const reach = 40 + w.t * 190;
        const g = ctx.createRadialGradient(x, y, 0, x, y, reach);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.4, w.color);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.globalAlpha *= 0.65;
        ctx.beginPath();
        for (let i = 0; i < 10; i += 1) {
          const a = (i / 10) * Math.PI * 2 + w.t * 0.7;
          ctx.moveTo(x, y);
          ctx.arc(x, y, reach, a, a + (i % 2 ? 0.09 : 0.2));
          ctx.closePath();
        }
        ctx.fill();
      } else {
        ctx.strokeStyle = w.color;
        ctx.lineWidth = 8 * (1 - k) + 1;
        ctx.beginPath();
        ctx.arc(x, y, w.r * Math.sqrt(k), 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
    waves = waves.filter((w) => w.t < w.life);
    if (!call) return;
    call.t += dt;
    if (call.t > call.life) {
      call = null;
      return;
    }
    const punch = 1 + Math.max(0, 0.16 - call.t) * 4;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (call.life - call.t) * 3.5);
    ctx.translate(VIEW_W / 2, call.y);
    ctx.scale(punch, punch);
    ctx.font = `900 ${call.size}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = call.size / 5;
    ctx.strokeStyle = "rgba(6,10,14,.92)";
    ctx.strokeText(call.text, 0, 0);
    ctx.fillStyle = call.color;
    ctx.fillText(call.text, 0, 0);
    ctx.restore();
  }

  function drawCrosshair(mouse) {
    if (!mouse) return;
    const box = canvas.getBoundingClientRect();
    const x = ((mouse.x - box.left) / box.width) * VIEW_W;
    const y = ((mouse.y - box.top) / box.height) * VIEW_H;
    if (x < 0 || y < 0 || x > VIEW_W || y > VIEW_H) return;
    ctx.strokeStyle = "rgba(160,255,200,0.9)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.moveTo(x - 9, y);
    ctx.lineTo(x - 3, y);
    ctx.moveTo(x + 3, y);
    ctx.lineTo(x + 9, y);
    ctx.moveTo(x, y - 9);
    ctx.lineTo(x, y - 3);
    ctx.moveTo(x, y + 3);
    ctx.lineTo(x, y + 9);
    ctx.stroke();
  }

  function draw(game, particles, time, dt, { flashes = [], mouse = null } = {}) {
    if (mapFor !== game) {
      prepare(game);
      snapCamera(game);
    }
    updateCamera(game, dt);
    shake = Math.max(0, shake - dt);
    const sx = shake ? (Math.random() - 0.5) * shake * 16 : 0;
    const sy = shake ? (Math.random() - 0.5) * shake * 16 : 0;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#07080b";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.translate(Math.round(-cam.x + sx), Math.round(-cam.y + sy));
    ctx.drawImage(mapLayer, 0, 0);
    ctx.drawImage(decals, 0, 0);
    ctx.imageSmoothingEnabled = true;
    drawExit(game, time);
    for (const item of game.pickups) drawPickup(item, time);
    for (const b of game.barrels) drawBarrel(b);
    for (const n of game.nests) drawNest(n, time);
    drawWarnings(ctx, game, time);
    for (const a of game.aliens) if (!ALIENS[a.kind].boss) drawAlien(a, time);
    const boss = game.boss;
    if (boss) drawAlien(boss, time);
    for (const m of game.mechs) drawMech(game, m, time);
    if (!game.riding) drawPlayer(game, time);
    for (const d of game.drones) drawDrone(d, time);
    drawShots(game, time);
    drawParticles(particles);
    ctx.restore();
    drawLighting(game, particles, time, flashes);
    drawMoments(dt);
    drawMinimap(game);
    drawCrosshair(mouse);
  }

  return {
    resize,
    draw,
    splat,
    scorch,
    shake(amount) {
      shake = Math.max(shake, amount);
    },
    /** A nest bursting: a shockwave across the deck. */
    nestBurst(x, y) {
      if (!calm()) waves.push({ x, y, r: 120, color: "#8cff78", t: 0, life: 0.55 });
    },
    /** Count kills that land close together and call out the run. */
    kill(now) {
      chain = { n: now - chain.at < 1.2 ? chain.n + 1 : 1, at: now };
      if (chain.n >= 3 && call?.size !== 30) call = { text: `×${chain.n} LIÊN HOÀN`, color: chain.n >= 8 ? "#ff7a9c" : "#ffd23f", size: 17, y: 46, t: 0, life: 1.1 };
    },
    bossFall(x, y, words) {
      call = { text: words, color: "#ffd23f", size: 30, y: 70, t: 0, life: 2.6 };
      if (calm()) return;
      slowUntil = performance.now() + 1600;
      waves.push({ x, y, rays: true, color: "#ff5ab4", t: 0, life: 2.2 }, { x, y, r: 220, color: "#ffd23f", t: 0, life: 0.9 });
    },
    timeScale() {
      return performance.now() < slowUntil ? 0.35 : 1;
    },
    clearMoments() {
      waves = [];
      call = null;
      chain = { n: 0, at: 0 };
      slowUntil = 0;
    },
    toWorldAngle,
    get camera() {
      return cam;
    },
  };
}
