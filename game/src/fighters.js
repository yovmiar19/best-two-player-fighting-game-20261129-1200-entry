// SALTBELL — fighters.js
// One job: the two fighters' low-poly 3D bodies and every pose they strike.
// Kestra Vale, the Lamplighter: 2.1 m, thin, vermilion coat, cream scarf,
// a 2.4 m lamp-pole held diagonally, amber lantern on the tip.
// Bramble Okonkwo-Hast, the Quarry Porter: 1.6 m, 1.3 m wide, cobalt clothes,
// grey stone gauntlets with teal cracks, a cracked millstone on his back.
// Models are built facing +X; the game flips them with rotation.y.
(function () {
  'use strict';

  var SB = window.SB;
  var THREE = window.THREE;

  function lambert(color, opts) {
    var m = new THREE.MeshLambertMaterial({ color: color });
    if (opts) {
      if (opts.emissive !== undefined) m.emissive = new THREE.Color(opts.emissive);
      if (opts.emissiveIntensity !== undefined) m.emissiveIntensity = opts.emissiveIntensity;
    }
    return m;
  }

  function box(w, h, d, color, opts) {
    var mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lambert(color, opts));
    mesh.castShadow = true;
    return mesh;
  }

  function cyl(rt, rb, h, color, opts, seg) {
    var mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 10), lambert(color, opts));
    mesh.castShadow = true;
    return mesh;
  }

  function sph(r, color, opts, w, h) {
    var mesh = new THREE.Mesh(new THREE.SphereGeometry(r, w || 12, h || 9), lambert(color, opts));
    mesh.castShadow = true;
    return mesh;
  }

  function pivot(x, y, z) {
    var g = new THREE.Group();
    g.position.set(x, y, z);
    return g;
  }

  // ---- Kestra -------------------------------------------------------------
  function buildKestra(alt) {
    var coat = alt ? SB.COLORS.kestraAlt : SB.COLORS.kestra;
    var root = new THREE.Group();
    var body = pivot(0, 0, 0); // bobs with the walk; y set by pose
    root.add(body);

    // Stilts: short wooden legs.
    var legL = cyl(0.05, 0.06, 0.55, 0x5a3a22, null, 6);
    legL.position.set(0, 0.28, 0.09);
    var legR = legL.clone();
    legR.position.z = -0.09;
    body.add(legL, legR);
    var footL = box(0.22, 0.06, 0.1, 0x3a2412);
    footL.position.set(0.06, 0.03, 0.09);
    var footR = footL.clone();
    footR.position.z = -0.09;
    body.add(footL, footR);

    // Long vermilion coat, flared at the hem.
    var coatMesh = cyl(0.16, 0.34, 1.05, coat, null, 8);
    coatMesh.position.y = 1.05;
    body.add(coatMesh);
    var collar = cyl(0.2, 0.24, 0.14, 0x7a1e0e, null, 8);
    collar.position.y = 1.58;
    body.add(collar);

    // Head + wide-brim lamplighter hat.
    var head = sph(0.14, 0xe8c39a);
    head.position.y = 1.78;
    body.add(head);
    var brim = cyl(0.3, 0.3, 0.03, 0x2e1c10, null, 12);
    brim.position.y = 1.88;
    var crown = cyl(0.13, 0.16, 0.16, 0x2e1c10, null, 10);
    crown.position.y = 1.96;
    body.add(brim, crown);

    // Cream scarf trailing behind her — long enough to read at a glance.
    var scarf = pivot(-0.12, 1.68, 0);
    var scarfMesh = box(0.75, 0.14, 0.05, SB.COLORS.kestraScarf);
    scarfMesh.position.set(-0.38, 0, 0);
    scarf.add(scarfMesh);
    var scarfTip = box(0.42, 0.11, 0.04, SB.COLORS.kestraScarf);
    scarfTip.position.set(-0.9, -0.08, 0);
    scarf.add(scarfTip);
    body.add(scarf);

    // Arms: thin, reaching forward to the pole.
    var armL = pivot(0.05, 1.52, 0.16);
    var armLm = cyl(0.045, 0.04, 0.55, coat, null, 6);
    armLm.position.y = -0.26;
    armL.add(armLm);
    var armR = pivot(0.05, 1.52, -0.16);
    var armRm = cyl(0.045, 0.04, 0.55, coat, null, 6);
    armRm.position.y = -0.26;
    armR.add(armRm);
    body.add(armL, armR);

    // The lamp-pole: 2.4 m, held diagonally, lantern glowing on the tip.
    var pole = pivot(0.1, 1.35, 0);
    var poleMesh = cyl(0.045, 0.045, 2.4, 0x4a2f18, null, 8);
    poleMesh.rotation.z = Math.PI / 2;
    pole.add(poleMesh);
    var hook = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 6, 12), lambert(0x2e1c10));
    hook.position.set(1.15, 0.1, 0);
    pole.add(hook);
    var lantern = pivot(1.22, -0.05, 0);
    var cage = box(0.16, 0.22, 0.16, 0x2e1c10);
    var glow = sph(0.11, SB.COLORS.kestraLantern, { emissive: SB.COLORS.kestraLantern, emissiveIntensity: 1.8 });
    var halo = sph(0.24, SB.COLORS.kestraLantern, { emissive: SB.COLORS.kestraLantern, emissiveIntensity: 0.9 });
    halo.material.transparent = true;
    halo.material.opacity = 0.35;
    lantern.add(cage, glow, halo);
    pole.add(lantern);
    // a small counterweight knob on the butt end
    var butt = sph(0.06, 0x2e1c10);
    butt.position.set(-1.2, 0, 0);
    pole.add(butt);
    pole.rotation.z = 0.5; // diagonal rest
    body.add(pole);

    return {
      group: root, body: body,
      parts: { legL: legL, legR: legR, armL: armL, armR: armR, pole: pole, scarf: scarf, lantern: lantern, head: head },
    };
  }

  // ---- Bramble ------------------------------------------------------------
  function buildBramble(alt) {
    var cloth = alt ? SB.COLORS.brambleAlt : SB.COLORS.bramble;
    var root = new THREE.Group();
    var body = pivot(0, 0, 0);
    root.add(body);

    // Short thick legs, brass-buckled boots.
    var legL = cyl(0.14, 0.16, 0.4, 0x2a2f3a, null, 8);
    legL.position.set(0, 0.2, 0.22);
    var legR = legL.clone();
    legR.position.z = -0.22;
    body.add(legL, legR);
    var bootL = box(0.34, 0.14, 0.24, 0x3a2412);
    bootL.position.set(0.06, 0.07, 0.22);
    var bootR = bootL.clone();
    bootR.position.z = -0.22;
    body.add(bootL, bootR);
    var buckleL = box(0.05, 0.08, 0.1, SB.COLORS.brass, { emissive: SB.COLORS.brass, emissiveIntensity: 0.4 });
    buckleL.position.set(0.24, 0.08, 0.22);
    var buckleR = buckleL.clone();
    buckleR.position.z = -0.22;
    body.add(buckleL, buckleR);

    // Wide hunched torso, leaning forward like a boulder.
    var torso = box(0.62, 0.72, 1.05, cloth);
    torso.position.set(0, 0.85, 0);
    torso.rotation.z = 0.12;
    body.add(torso);
    var belt = box(0.66, 0.12, 1.08, 0x2a1c10);
    belt.position.set(-0.04, 0.55, 0);
    body.add(belt);
    var buckle = box(0.08, 0.1, 0.16, SB.COLORS.brass, { emissive: SB.COLORS.brass, emissiveIntensity: 0.5 });
    buckle.position.set(0.3, 0.55, 0);
    body.add(buckle);

    // Head, low between the shoulders, with a flat quarry cap.
    var head = sph(0.19, 0xc98d5f);
    head.position.set(0.22, 1.32, 0);
    body.add(head);
    var cap = cyl(0.22, 0.22, 0.07, cloth, null, 10);
    cap.position.set(0.22, 1.48, 0);
    body.add(cap);
    // bushy moustache, because he is cheerful and stubborn
    var mo = box(0.08, 0.05, 0.24, 0x2e1c10);
    mo.position.set(0.4, 1.26, 0);
    body.add(mo);

    // The cracked millstone strapped to his back.
    var stone = pivot(-0.34, 1.0, 0);
    var disc = cyl(0.52, 0.52, 0.14, SB.COLORS.brambleStone, null, 16);
    disc.rotation.z = Math.PI / 2;
    stone.add(disc);
    var hub = cyl(0.12, 0.12, 0.2, 0x5a5e66, null, 10);
    hub.rotation.z = Math.PI / 2;
    stone.add(hub);
    // glowing teal crack across the stone
    var crack = box(0.02, 0.7, 0.05, SB.COLORS.brambleTeal, { emissive: SB.COLORS.brambleTeal, emissiveIntensity: 1.2 });
    crack.position.set(-0.09, 0.1, 0);
    crack.rotation.z = 0.5;
    stone.add(crack);
    body.add(stone);

    // Arms ending in oversized stone gauntlets with teal cracks.
    function gauntletArm(z) {
      var arm = pivot(0.18, 1.18, z);
      var fore = cyl(0.09, 0.08, 0.42, cloth, null, 8);
      fore.position.y = -0.2;
      arm.add(fore);
      var fist = box(0.34, 0.34, 0.34, SB.COLORS.brambleStone);
      fist.position.y = -0.5;
      arm.add(fist);
      var crackF = box(0.36, 0.05, 0.05, SB.COLORS.brambleTeal, { emissive: SB.COLORS.brambleTeal, emissiveIntensity: 1.4 });
      crackF.position.set(0, -0.42, 0.16);
      crackF.rotation.z = 0.6;
      arm.add(crackF);
      return arm;
    }
    var armL = gauntletArm(0.42);
    var armR = gauntletArm(-0.42);
    body.add(armL, armR);

    return {
      group: root, body: body,
      parts: { legL: legL, legR: legR, armL: armL, armR: armR, stone: stone, head: head, torso: torso },
    };
  }

  SB.buildFighter = function (kind, alt) {
    return kind === 'kestra' ? buildKestra(alt) : buildBramble(alt);
  };

  // ---- Poses --------------------------------------------------------------
  // pose(f, state, t, phase) sets every joint for one frame. t is a global
  // clock (seconds) for idle bob; phase is frames spent in the current state.
  function easeOut(x) {
    return 1 - (1 - x) * (1 - x);
  }

  SB.poseFighter = function (f, kind, state, phase, t, facing) {
    var p = f.parts;
    var b = f.body;
    var bob = Math.sin(t * 2.4 + (facing > 0 ? 0 : 1.3)) * 0.02;
    b.position.y = bob;
    b.rotation.set(0, 0, 0);
    var armL = p.armL, armR = p.armR;

    // reset arms to a neutral guard
    armL.rotation.set(0, 0, -0.5);
    armR.rotation.set(0, 0, -0.5);
    if (p.pole) p.pole.rotation.set(0, 0, 0.5);
    // The scarf hangs down behind her and flutters; it never sticks
    // straight out like a plank.
    if (p.scarf) p.scarf.rotation.set(0, 0, 0.34 + Math.sin(t * 3.1) * 0.08);
    if (p.stone) p.stone.rotation.set(0, 0, 0);

    if (state === 'walk') {
      var sw = Math.sin(t * 10) * 0.35;
      p.legL.rotation.z = sw;
      p.legR.rotation.z = -sw;
      b.position.y = Math.abs(Math.sin(t * 10)) * 0.03;
      if (p.scarf) p.scarf.rotation.z = 0.35;
    } else {
      p.legL.rotation.z = 0;
      p.legR.rotation.z = 0;
    }

    if (state === 'jump') {
      p.legL.rotation.z = 0.5;
      p.legR.rotation.z = -0.4;
      armL.rotation.z = -2.4;
      armR.rotation.z = -2.4;
      if (p.pole) p.pole.rotation.z = 0.9;
    }

    if (state === 'dash') {
      b.rotation.z = -0.25 * facing;
      p.legL.rotation.z = 0.7;
      p.legR.rotation.z = -0.7;
      if (p.scarf) p.scarf.rotation.z = 0.9;
    }

    if (state === 'block') {
      armL.rotation.set(0, 0.5, -1.9);
      armR.rotation.set(0, -0.5, -1.9);
      b.rotation.z = -0.08 * facing;
      if (p.pole) p.pole.rotation.set(0, 0, 1.35); // pole held across the body
    }

    if (state === 'parrylag') {
      armL.rotation.z = -2.6;
      armR.rotation.z = -2.6;
      b.rotation.z = 0.12 * facing;
    }

    if (state === 'hitstun') {
      var k = Math.min(1, phase / 6);
      b.rotation.z = -0.22 * facing * easeOut(k);
      b.position.x = -0.12 * facing * easeOut(k);
      armL.rotation.z = -2.2;
      armR.rotation.z = -2.2;
      if (p.pole) p.pole.rotation.z = 1.1;
      if (p.scarf) p.scarf.rotation.z = 0.8;
    }

    if (state === 'stagger') {
      b.rotation.z = 0.4 * facing * (0.6 + 0.4 * Math.sin(phase * 0.5));
      b.position.y = -0.06;
      b.rotation.x = -0.18; // head thrown back
      armL.rotation.z = -2.9;
      armR.rotation.z = -2.9;
      if (p.pole) p.pole.rotation.z = 1.6;
    }

    if (state === 'ko') {
      if (kind === 'bramble') {
        // kneels on one knee
        b.position.y = -0.55;
        b.rotation.z = 0.18 * facing;
        p.legL.rotation.z = 1.2;
        p.legR.rotation.z = 0.15;
        armL.rotation.z = -0.3;
        armR.rotation.z = -0.3;
      } else {
        b.position.y = -0.9;
        b.rotation.z = -1.35 * facing; // flat on her back
        p.legL.rotation.z = 0.3;
        p.legR.rotation.z = -0.2;
      }
    }

    if (state === 'win') {
      if (kind === 'kestra') {
        // lantern raised high
        if (p.pole) p.pole.rotation.z = 1.9;
        armL.rotation.z = -2.6;
        armR.rotation.z = -2.6;
        b.position.y = 0.04 + Math.sin(t * 3) * 0.02;
      } else {
        armL.rotation.z = -2.9;
        armR.rotation.z = -2.9;
        b.position.y = 0.06 + Math.abs(Math.sin(t * 4)) * 0.08; // bouncing cheer
      }
    }

    if (state === 'attack') {
      SB.poseAttack(f, kind, phase);
    }
  };

  // Attack poses are driven by the attack's phase timing, which combat.js
  // stores on f._atk = { def, t, total }. t counts frames since the swing began.
  SB.poseAttack = function (f, kind, phase) {
    var atk = f._atk;
    if (!atk) return;
    var def = atk.def;
    var t = atk.t;
    var p = f.parts;
    var b = f.body;
    var startup = def.startup;
    var active = def.active;
    var total = startup + active + def.recovery;

    if (kind === 'kestra') {
      if (def.kind === 'light') {
        // quick forward poke with the pole butt
        var k1 = t < startup ? easeOut(t / startup) : 1;
        var k2 = t < startup + active ? 1 : Math.max(0, 1 - (t - startup - active) / def.recovery);
        p.pole.rotation.z = 0.5 - 0.55 * k1 * k2;
        p.pole.position.x = 0.1 + 0.45 * k1 * k2;
        p.armL.rotation.z = -0.5 - 0.6 * k1 * k2;
        p.armR.rotation.z = -0.5 - 0.6 * k1 * k2;
        b.rotation.z = 0.1 * k1 * k2;
      } else if (def.kind === 'heavy') {
        // Pole Sweep: wind the pole back, then sweep it horizontal
        if (t < startup) {
          var w = easeOut(t / startup);
          p.pole.rotation.z = 0.5 + 0.9 * w;
          p.pole.rotation.y = -0.7 * w;
          b.rotation.z = -0.18 * w;
        } else if (t < startup + active) {
          p.pole.rotation.z = 0.12;
          p.pole.rotation.y = 0.9;
          b.rotation.z = 0.22;
        } else {
          var r = (t - startup - active) / def.recovery;
          p.pole.rotation.z = 0.12 + 0.38 * r;
          p.pole.rotation.y = 0.9 - 0.9 * r;
          b.rotation.z = 0.22 - 0.22 * r;
        }
      } else if (def.kind === 'special') {
        // Lantern Fling: raise the pole, then throw the lantern forward
        if (t < def.windup) {
          var w2 = easeOut(t / def.windup);
          p.pole.rotation.z = 0.5 + 1.1 * w2;
          p.armL.rotation.z = -0.5 - 1.6 * w2;
          p.armR.rotation.z = -0.5 - 1.6 * w2;
        } else {
          p.pole.rotation.z = 0.5 - 0.4;
          p.armL.rotation.z = -2.4;
          p.armR.rotation.z = -2.4;
        }
      } else if (def.kind === 'shove') {
        var s = t < def.startup ? easeOut(t / def.startup) : 1;
        p.armL.rotation.z = -0.5 - 1.2 * s;
        p.armR.rotation.z = -0.5 - 1.2 * s;
        b.rotation.z = 0.14 * s;
        b.position.x = 0.15 * s;
      }
    } else {
      if (def.kind === 'light') {
        var k3 = t < startup ? easeOut(t / startup) : 1;
        var k4 = t < startup + active ? 1 : Math.max(0, 1 - (t - startup - active) / def.recovery);
        p.armR.rotation.z = -0.5 - 1.5 * k3 * k4;
        p.armR.rotation.y = -0.6 * k3 * k4;
        b.rotation.z = 0.12 * k3 * k4;
      } else if (def.kind === 'heavy') {
        // Millstone Hook: big overhead swing of the gauntlet
        if (t < startup) {
          var w3 = easeOut(t / startup);
          p.armR.rotation.z = -0.5 - 2.2 * w3;
          p.armR.rotation.y = 0.5 * w3;
          b.rotation.z = -0.2 * w3;
          if (p.stone) p.stone.rotation.z = -0.3 * w3;
        } else if (t < startup + active) {
          p.armR.rotation.z = 0.9;
          p.armR.rotation.y = -0.4;
          b.rotation.z = 0.25;
        } else {
          var r2 = (t - startup - active) / def.recovery;
          p.armR.rotation.z = 0.9 - 1.4 * r2;
          p.armR.rotation.y = -0.4 + 0.4 * r2;
          b.rotation.z = 0.25 - 0.25 * r2;
        }
      } else if (def.kind === 'special') {
        // Landslide Charge: shoulders down, leaning into the run
        b.rotation.z = 0.35;
        p.armL.rotation.z = -0.9;
        p.armR.rotation.z = -0.9;
        p.legL.rotation.z = 0.6;
        p.legR.rotation.z = -0.6;
      } else if (def.kind === 'shove') {
        var s2 = t < def.startup ? easeOut(t / def.startup) : 1;
        p.armL.rotation.z = -0.5 - 1.2 * s2;
        p.armR.rotation.z = -0.5 - 1.2 * s2;
        b.rotation.z = 0.14 * s2;
        b.position.x = 0.15 * s2;
      }
    }
    void total;
  };
})();
