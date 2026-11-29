# SALTBELL — Two Fighters, One Keyboard

[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/yovmiar19/best-two-player-fighting-game-20261129-1200-entry/rank.svg)](https://make.fun/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/yovmiar19/best-two-player-fighting-game-20261129-1200-entry/reward.svg)](https://make.fun/best-two-player-fighting-game-20261129-1200)

An original two-player fighting game in the browser. Two fighters, one keyboard, one salt flat at dusk — and a bronze bell that rings every time someone parries.

## The fighters

- **Kestra Vale, "the Lamplighter" (P1)** — 2.1 m tall, thin, on wooden stilts, carrying a 2.4 m lamp-pole. Wins at range: her Pole Sweep reaches 2.8 m, the longest normal in the game, and her Lantern Fling arcs 3–7 m and leaves a burning patch.
- **Bramble Okonkwo-Hast, "the Quarry Porter" (P2)** — 1.6 m tall, 1.3 m wide, stone gauntlets with glowing teal cracks, a cracked millstone on his back. Wins up close: the fastest jab in the game, an armoured Millstone Hook, and a Landslide Charge that bounces you off the wall.

Mirror matches use an alternate palette (Kestra in teal, Bramble in rust).

## The twist: the Parry Bell

Hold block to guard (20% chip, pushed back 0.6 m). **Tap** block within 8 frames of a hit to **Perfect Parry** — both fighters freeze for 12 frames, a gold shockwave spreads across the salt, the distant bell swings and rings, and the attacker staggers for 40 frames while you take your free counter. A tap that parries nothing leaves you in 30 frames of Bell Lag. Block + Light is a Shove: it beats guard and parry, but loses to any attack. Every attack's reach is drawn on the floor as a coloured arc while it is active.

## How to play

| | P1 — Kestra | P2 — Bramble |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block / Parry | S (hold / tap) | ↓ (hold / tap) |
| Light | F | J |
| Heavy | G | K |
| Special | H | L |
| Shove | S + F | ↓ + J |
| Dash | double-tap A / D | double-tap ← / → |

Mouse: title menu, fighter select, pause, rematch / swap sides / menu on the result screen.

100 HP, 60-second rounds, best of 3. A tied time-up goes to 10 seconds of sudden death.

## Play it

Open `game/index.html` in a desktop browser. No build step, no network — Three.js is vendored under `game/vendor/`.

## Files

- `game/index.html` — the page, HUD and menus
- `game/src/config.js` — every number: moves, timings, arena, colours
- `game/src/combat.js` — the fighting engine: states, parry rules, rounds
- `game/src/fighters.js` — the two low-poly 3D fighters and their poses
- `game/src/arena.js` — Saltbell Flats: salt crust, sun, fog, the bell gallows
- `game/src/effects.js` — sparks, shockwaves, dust, reach arcs, fire patches
- `game/src/input.js` — one keyboard, two players, double-tap dash
- `game/src/hud.js` — health bars, timer, pips, cooldown rings, banners
- `game/src/audio.js` — synthesized WebAudio: the bell, hits, parries
- `game/src/shots.js` — deterministic staged screenshots (`?shot=cover|special|block|winner`)
- `game/src/main.js` — boot, screen flow, camera, the 60 Hz loop
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
