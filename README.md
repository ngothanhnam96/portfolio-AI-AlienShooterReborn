<p align="center">
  <img src="docs/banner.svg" alt="Hive Breach" width="100%">
</p>

<p align="center">
  <b>A top-down twin-stick shooter in a station overrun by aliens. Eight missions, four bosses, drones and mechs.</b>
</p>

<p align="center">
  <img alt="dependencies" src="https://img.shields.io/badge/dependencies-0-3f9a2f?style=flat-square"> <img alt="tests" src="https://img.shields.io/badge/tests-71%20passing-3f9a2f?style=flat-square"> <img alt="missions" src="https://img.shields.io/badge/missions-8%20%2B%204%20bosses-d83a2a?style=flat-square"> <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-ES%20modules-f6c445?style=flat-square">
</p>

<p align="center">
  <img src="docs/screens/boss-eye.png" alt="Fighting the giant eye boss, Thiên Nhãn" width="88%">
</p>

An original top-down twin-stick shooter for the browser. Research station Kepler-9 has gone
silent and its corridors are crawling with aliens. Fight through eight missions, destroy every
nest, take down four bosses, find out what happened to the crew, and get out alive.

Zero dependencies, no build step, no image or sound files: the station, the soldier, every alien
and the lighting are drawn in code on a canvas, and the sound and music are synthesised with
WebAudio.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screens/title.png" alt="Mission select"><br><b>Mission select</b><br><sub>Eight missions, a weapons shop and a briefing for each.</sub></td>
    <td width="50%"><img src="docs/screens/play.png" alt="Into the corridors"><br><b>Into the corridors</b><br><sub>Dark corridors, a flashlight cone and your drones.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screens/boss-maw.png" alt="Sâu Nuốt Sàn"><br><b>Sâu Nuốt Sàn</b><br><sub>A floor-swallowing maw worm, with creep spreading from it.</sub></td>
    <td width="50%"><img src="docs/screens/boss-eye.png" alt="Thiên Nhãn"><br><b>Thiên Nhãn</b><br><sub>A giant eye with a sweeping laser.</sub></td>
  </tr>
</table>

## Features

- **Twin-stick shooting**: move with WASD, aim with the mouse, hold to fire; a dodge roll with
  invulnerability frames; grenades that bounce off walls.
- **6 weapons**: P-9 pistol (infinite ammo), Vespa SMG, Sấm Rền shotgun (8-pellet fan),
  Hỏa Long flamethrower (burns through crowds), Tinh Vân plasma (pierces 4 aliens), Thiên Lôi
  rockets (splash damage).
- **Aliens**: Bọ Gai crawlers that swarm, acid-spitting Nhện Phun Axit that keep their distance,
  armoured Giáp Xác brutes that roar and then charge, Túi Nổ exploders whose blast also kills
  other aliens, crawling hands, and pulsing nests that keep hatching.
- **4 bosses**, each with attacks shown before they land:
  - **Kẻ Khâu Xác**, the crew sewn into one body: a floor slam, crawling hands, a lunge;
  - **Sâu Nuốt Sàn**, a worm that tunnels under the deck (bullets cannot reach it) and bursts
    up beneath you;
  - **Thiên Nhãn**, a great eye whose sweeping beam is stopped by walls, and that blinks away;
  - **Nữ Hoàng Tổ**, the Hive Queen: an acid fan, a brood of young and a charge.
- **8 missions** with their own maps: cargo bay, bio-lab, medical bay, reactor, drill shaft,
  hydroponics, observatory and hive core. Destroy every nest and the boss to open the exit.
- **Story**: a radio exchange before each mission and something found after it.
- **Escort drone** (armoury, three levels): circles you and shoots on its own.
- **Thiết Ngưu**, a walker mech parked near each boss: walk in to drive. Twin cannons that never
  run dry, a 350-point hull, and it tramples the swarm. Roll to climb out.
- **Flashlight lighting**, acid and scorch marks that stay on the floor, muzzle flashes, screen
  shake, and a minimap that shows the nests and the exit.
- **Armoury between missions**: spend credits from kills, nests and pickups on guns, ammo,
  grenades, armour (+25 max HP per level) and damage upgrades (+15% per level). Progress is saved.
- **Controls**: keyboard + mouse, two touch sticks on phones (left half moves, right half aims and
  fires), and gamepad.

## Run it

```bash
npm start    # http://127.0.0.1:5173
npm test     # 71 tests, no dependencies
```

Requires Node 20+. GitHub Pages deploys on every push to `main` (see
[docs/05-DEPLOY.md](docs/05-DEPLOY.md)).

## What the tests prove

- **The campaign can be won**: a simple scripted bot plays missions 1–7 *without* invincibility,
  buying gear between missions with the credits it earned. In the last one it is made
  invincible and shows the Hive Queen can be brought down.
- **Every mission can be finished with only the starting pistol.**
- **Every map is sound**: rectangular, walled in, every nest, pickup, alien and the exit
  reachable from the start, and no nest or alien right next to the start.
- Alien behaviour: crawlers path around walls, spitters keep their distance and need line of
  sight, a dodge roll avoids a brute's charge, exploders hurt their own kind, nests sleep until
  you come close and stop hatching at their cap, and the queen's acid fan leaves gaps you can
  slip through. Each new boss attack, the drone and the mech have their own tests.
- Two minutes of random input on every mission never puts anyone inside a wall, and the same seed
  with the same inputs always replays the same way.

## Docs

| | |
|---|---|
| [01-SPEC](docs/01-SPEC.md) | Goal, game loop, requirements |
| [02-DESIGN](docs/02-DESIGN.md) | Architecture, flow field, weapons, aliens, economy, rendering |
| [03-TASKS](docs/03-TASKS.md) | Done and backlog |
| [04-TESTING](docs/04-TESTING.md) | Test suites, proofs, browser check |
| [05-DEPLOY](docs/05-DEPLOY.md) | Local, CI, GitHub Pages |

## Originality

Hive Breach is an original game in the top-down alien shooter genre. Its name, station, soldier,
aliens, missions, art and music were made for this project; it does not use names, characters,
levels or assets from any existing game.

## License

[CC0 1.0](LICENSE), public domain.


## Visual finish

The game uses a shared visual kit in `src/ui/fx/`, with no dependencies:

- **`post.js`:** post-processing over the game canvas.
  - Bloom: only real lights glow, using an exposure and threshold setting.
  - A soft light spill around bright things.
  - Colour grade, vignette and film grain.
  - Screen flashes for big moments.
  - It runs on the GPU through CSS filters, at the cost of one small `drawImage` per frame. On slow machines it updates the glow every other frame.
- **`fx.css` and `ui.js`:** the modern menu skin.
  - A still backdrop behind the menus: a dim wash of the game colour and a perspective grid.
  - A solid title wordmark with a crisp offset shadow.
  - Solid panels with hairline borders, flat call-to-action buttons, keycaps and one line-icon set (`src/ui/icons.js`).
  - Cinematic stage banners.
  - With `prefers-reduced-motion`, everything still is held still.
Each deck of the station has its own grade. The exposure is set low so the light-grey walls never glow; only muzzle flashes, acid and alarm lights do.
