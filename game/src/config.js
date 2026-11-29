// SALTBELL — config.js
// One job: every number, colour and move definition the whole game shares.
// All timings are in frames at 60 fps. Nothing here touches the DOM or Three.js.
(function () {
  'use strict';

  var SB = (window.SB = window.SB || {});

  SB.FPS = 60;
  SB.ARENA_HALF = 7; // arena is 14 m wide, x in [-7, 7]
  SB.START_GAP = 4; // fighters start 4 m apart
  SB.MIN_SEPARATION = 0.95; // fighters cannot pass through each other
  SB.GRAVITY = 0.024; // m per frame^2 while airborne
  SB.JUMP_VY = 0.24; // m per frame at take-off (~1.2 m jump)
  SB.ROUND_SECONDS = 60;
  SB.SUDDEN_DEATH_SECONDS = 10;
  SB.ROUNDS_TO_WIN = 2; // best of 3

  SB.COLORS = {
    kestra: 0xd23c1e, // vermilion coat
    kestraAlt: 0x0e8a7a, // teal mirror palette
    kestraScarf: 0xf2e3c6, // cream scarf
    kestraLantern: 0xffb02e, // glowing amber lantern
    bramble: 0x2456c8, // cobalt-blue work clothes
    brambleAlt: 0xb34a1e, // rust mirror palette
    brambleStone: 0x8a8f96, // grey stone gauntlets
    brambleTeal: 0x2ee6c8, // glowing teal cracks
    brass: 0xc9973f,
    salt: 0x9aa7b8, // blue-grey salt crust
    skyPeach: '#f7b98a',
    skyViolet: '#5a4a8a',
    fog: 0xb9a8cc, // lavender distance fog
    gold: 0xffc93c, // parry gold
    chipBlue: 0x6fb7ff, // guard shield blue
  };

  // Move table. reach = metres from the attacker's centre. startup/active/recovery in frames.
  // hitstop = freeze frames on connect. knock = metres of knockback on a clean hit.
  SB.MOVES = {
    kestra: {
      light: { name: 'Wick Tap', reach: 1.6, dmg: 5, startup: 5, active: 3, recovery: 8, hitstop: 4, knock: 0.25, kind: 'light' },
      heavy: { name: 'Pole Sweep', reach: 2.8, dmg: 12, startup: 13, active: 4, recovery: 24, hitstop: 7, knock: 0.7, kind: 'heavy' },
      special: { name: 'Lantern Fling', reach: 7, dmg: 14, windup: 18, cooldown: 240, kind: 'special' },
      dashFwd: 1.5, dashBack: 2.2, dashFrames: 14, walk: 2.6, height: 2.1,
    },
    bramble: {
      light: { name: 'Knuckle', reach: 1.1, dmg: 7, startup: 4, active: 3, recovery: 7, hitstop: 4, knock: 0.3, kind: 'light' },
      heavy: { name: 'Millstone Hook', reach: 1.7, dmg: 17, startup: 16, active: 4, recovery: 20, hitstop: 7, knock: 0.9, kind: 'heavy', armour: true },
      special: { name: 'Landslide Charge', reach: 4.5, dmg: 18, windup: 20, cooldown: 300, kind: 'special' },
      dashFwd: 1.8, dashBack: 1.8, dashFrames: 12, walk: 2.2, height: 1.6,
    },
  };

  SB.SHOVE = { name: 'Shove', reach: 0.9, dmg: 8, startup: 8, active: 3, recovery: 12, hitstop: 5, knock: 1.1, kind: 'shove' };

  SB.PARRY_WINDOW = 8; // frames after a block press in which a hit is a Perfect Parry
  SB.PARRY_FREEZE = 12; // both fighters freeze this long on a parry
  SB.PARRY_STAGGER = 40; // attacker stagger frames after a parried normal
  SB.PARRY_STAGGER_SPECIAL = 60; // attacker stagger frames after a parried special
  SB.BELL_LAG = 30; // frames open after a tapped block that parried nothing
  SB.CHIP = 0.2; // held block takes 20% chip damage
  SB.BLOCK_PUSH = 0.6; // metres pushed back on a held block
  SB.HITSTUN_LIGHT = 10;
  SB.HITSTUN_HEAVY = 16;
  SB.HITSTUN_SPECIAL = 22;
  SB.KO_FREEZE = 20;
  SB.KO_SLOWMO_MS = 500;

  SB.FIGHTERS = {
    kestra: {
      id: 'kestra', name: 'KESTRA VALE', title: 'the Lamplighter',
      blurb: 'Keeps you at the end of her pole. Longest reach in the game.',
      light: 'Wick Tap — 1.6 m · 5 dmg', heavy: 'Pole Sweep — 2.8 m · 12 dmg',
      special: 'Lantern Fling — 3–7 m · 14 dmg · leaves fire',
    },
    bramble: {
      id: 'bramble', name: 'BRAMBLE OKONKWO-HAST', title: 'the Quarry Porter',
      blurb: 'Walks through hits to get in close. Armour on his heavy.',
      light: 'Knuckle — 1.1 m · 7 dmg', heavy: 'Millstone Hook — 1.7 m · 17 dmg · armour',
      special: 'Landslide Charge — 4.5 m · 18 dmg · wall bounce',
    },
  };

  // Controls, per player. Two keys at most per action (keyboard ghosting).
  SB.CONTROLS = {
    p1: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', light: 'KeyF', heavy: 'KeyG', special: 'KeyH' },
    p2: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', light: 'KeyJ', heavy: 'KeyK', special: 'KeyL' },
  };
})();
