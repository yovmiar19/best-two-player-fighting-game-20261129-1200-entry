// SALTBELL — combat.js
// One job: the fighting itself — the state machine, the Parry Bell rules,
// hit resolution, specials, rounds, the timer and the KO. It reads input,
// writes fighter state, and queues events for the HUD and the sound.
// Everything runs at a fixed 60 Hz step.
(function () {
  'use strict';

  var SB = window.SB;
  var C = SB.COLORS;

  var combat = {
    fighters: [],
    round: 1,
    wins: [0, 0],
    phase: 'intro', // intro | fight | roundEnd | matchEnd
    phaseT: 0,
    timerFrames: SB.ROUND_SECONDS * 60,
    suddenDeath: false,
    hitstop: 0,
    slowmo: 0,
    shake: 0,
    projectiles: [],
    events: [],
    winner: -1,
    roundWinner: -1,
  };

  function ev(type, data) {
    data = data || {};
    data.type = type;
    combat.events.push(data);
  }

  function makeFighter(id, kind, alt) {
    var def = SB.MOVES[kind];
    return {
      id: id, kind: kind, alt: !!alt,
      x: id === 0 ? -SB.START_GAP / 2 : SB.START_GAP / 2,
      y: 0, vx: 0, vy: 0,
      facing: id === 0 ? 1 : -1,
      hp: 100,
      state: 'idle', stateT: 0,
      atk: null, // { def, t, hasHit, kind }
      blockHeld: false,
      blockPressFrame: -1000,
      parryWindow: 0,
      parried: false, // this block press already parried something
      specialCd: 0,
      combo: 0, comboT: 0,
      onGround: true,
      dashDir: 0, dashT: 0,
      chargeDist: 0,
      mesh: null,
      stats: { hits: 0, parries: 0, damage: 0, longestCombo: 0, blocks: 0 },
    };
  }

  function setState(f, state) {
    f.state = state;
    f.stateT = 0;
  }

  function startAttack(f, def, kind) {
    f.atk = { def: def, t: 0, hasHit: false, kind: kind };
    f._atk = f.atk;
    setState(f, 'attack');
    if (kind === 'special') f.specialCd = def.cooldown;
    SB.audio.whoosh();
  }

  // ---- hit resolution -----------------------------------------------------
  function applyDamage(att, def, move, opts) {
    opts = opts || {};
    var f = combat.fighters;
    // A held guard: 20% chip, no chip kill, pushed back 0.6 m.
    if (def.state === 'block' && !opts.shove) {
      var chip = Math.max(1, Math.ceil(move.dmg * SB.CHIP));
      def.hp = Math.max(1, def.hp - chip);
      def.x += (def.x < att.x ? -1 : 1) * SB.BLOCK_PUSH;
      def.x = Math.max(-SB.ARENA_HALF, Math.min(SB.ARENA_HALF, def.x));
      def.stats.blocks++;
      SB.effects.guardFlash(def.x, 1.2, def.facing);
      SB.audio.block();
      combat.hitstop = Math.max(combat.hitstop, 2);
      ev('block', { defender: def.id, chip: chip });
      return 'blocked';
    }
    // Armour on the Millstone Hook's startup absorbs one hit.
    if (def.state === 'attack' && def.atk && def.atk.def.armour && def.atk.t < def.atk.def.startup) {
      SB.effects.hitSparks(def.x, 1.2, C.brambleStone, false);
      combat.hitstop = Math.max(combat.hitstop, 2);
      ev('armour', { defender: def.id });
      return 'armoured';
    }
    // Clean hit.
    def.hp = Math.max(0, def.hp - move.dmg);
    att.stats.hits++;
    att.stats.damage += move.dmg;
    att.combo++;
    att.comboT = 45;
    if (att.combo > att.stats.longestCombo) att.stats.longestCombo = att.combo;
    var kb = move.knock || 0.3;
    def.vx = (def.x < att.x ? -1 : 1) * kb * 3;
    if (move.kind === 'special' && att.kind === 'bramble') {
      def.vy = 0.28; // launched into the air by the charge
      def.onGround = false;
    }
    var stun = move.kind === 'heavy' ? SB.HITSTUN_HEAVY : move.kind === 'special' ? SB.HITSTUN_SPECIAL : SB.HITSTUN_LIGHT;
    if (def.hp <= 0) {
      def.hp = 0;
      setState(def, 'ko');
      def.atk = null;
      def._atk = null;
      endRound(att.id, true);
    } else {
      setState(def, 'hitstun');
      def.stateT = 0;
      def._hitstun = stun;
    }
    SB.effects.hitSparks(def.x - def.facing * 0.3, 1.2, att.kind === 'kestra' ? C.kestra : C.bramble, move.kind !== 'light');
    SB.audio.hit(move.kind);
    combat.hitstop = Math.max(combat.hitstop, move.hitstop || 4);
    combat.shake = Math.max(combat.shake, move.kind === 'light' ? 0.06 : 0.16);
    ev('hit', { attacker: att.id, defender: def.id, dmg: move.dmg, combo: att.combo, kind: move.kind });
    return 'hit';
  }

  // A Perfect Parry: block pressed 8 frames or less before the hit lands.
  function perfectParry(att, def, move) {
    def.stats.parries++;
    def.parried = true;
    def.parryWindow = 0;
    var stagger = move.kind === 'special' ? SB.PARRY_STAGGER_SPECIAL : SB.PARRY_STAGGER;
    att.atk = null;
    att._atk = null;
    att.vx = 0;
    setState(att, 'stagger');
    att._stagger = stagger;
    combat.hitstop = Math.max(combat.hitstop, SB.PARRY_FREEZE);
    SB.effects.parryWave(def.x + def.facing * 0.4);
    SB.audio.parry();
    ev('parry', { defender: def.id, attacker: att.id });
    if (combat.arenaBell) SB.bellRing(combat.arenaBell, false);
  }

  // One swing's active frames: has it reached the defender yet?
  function tryHit(att, def, move) {
    if (!def || def.state === 'ko') return;
    if (att.atk.hasHit) return;
    var dist = Math.abs(def.x - att.x);
    var inFront = (def.x - att.x) * att.facing >= -0.2;
    if (!inFront || dist > move.reach + 0.25) return;
    // A Shove loses to any attack that is already out.
    if (move.kind === 'shove' && def.state === 'attack') return;
    att.atk.hasHit = true;
    // Parry check first: a tap within 8 frames of the hit.
    if (def.state === 'block' && def.parryWindow > 0 && !def.parried) {
      perfectParry(att, def, move);
      return;
    }
    if (move.kind === 'shove') {
      // A Shove beats a held block and a parry outright.
      def.hp = Math.max(0, def.hp - move.dmg);
      att.stats.hits++;
      att.stats.damage += move.dmg;
      def.x += (def.x < att.x ? -1 : 1) * 1.1;
      def.x = Math.max(-SB.ARENA_HALF, Math.min(SB.ARENA_HALF, def.x));
      if (def.hp <= 0) {
        def.hp = 0;
        setState(def, 'ko');
        endRound(att.id, true);
      } else {
        setState(def, 'hitstun');
        def._hitstun = SB.HITSTUN_LIGHT;
      }
      SB.effects.hitSparks(def.x, 1.1, C.gold, false);
      SB.audio.hit('heavy');
      combat.hitstop = Math.max(combat.hitstop, move.hitstop);
      ev('shove', { attacker: att.id, defender: def.id });
      return;
    }
    applyDamage(att, def, move);
  }

  function endRound(winnerId, byKo) {
    combat.roundWinner = winnerId;
    combat.wins[winnerId]++;
    combat.phase = 'roundEnd';
    combat.phaseT = 0;
    combat.hitstop = Math.max(combat.hitstop, SB.KO_FREEZE);
    combat.slowmo = 30;
    // The winner celebrates, the loser stays down, through the round end.
    var w = combat.fighters[winnerId];
    w.atk = null;
    w._atk = null;
    setState(w, 'win');
    SB.audio.ko();
    if (combat.arenaBell) SB.bellRing(combat.arenaBell, true);
    ev('ko', { winner: winnerId, byKo: byKo });
  }

  function resetPositions() {
    var f = combat.fighters;
    f[0].x = -SB.START_GAP / 2;
    f[1].x = SB.START_GAP / 2;
    for (var i = 0; i < 2; i++) {
      f[i].y = 0;
      f[i].vx = 0;
      f[i].vy = 0;
      f[i].hp = 100;
      f[i].facing = i === 0 ? 1 : -1;
      f[i].atk = null;
      f[i]._atk = null;
      f[i].specialCd = 0;
      f[i].combo = 0;
      f[i].onGround = true;
      f[i].blockHeld = false;
      f[i].parryWindow = 0;
      setState(f[i], 'idle');
    }
    combat.timerFrames = SB.ROUND_SECONDS * 60;
    combat.suddenDeath = false;
    combat.projectiles = [];
    SB.effects.clearPatches();
  }

  function startRound() {
    resetPositions();
    combat.phase = 'intro';
    combat.phaseT = 0;
    ev('round', { round: combat.round });
  }

  // ---- per-fighter step ----------------------------------------------------
  function stepFighter(f, foe, input) {
    var def = SB.MOVES[f.kind];
    f.stateT++;
    if (f.parryWindow > 0) f.parryWindow--;
    if (f.specialCd > 0) f.specialCd--;
    if (f.comboT > 0) {
      f.comboT--;
      if (f.comboT === 0) f.combo = 0;
    }

    // Facing: always turn toward the opponent while standing.
    if (f.state !== 'ko' && f.state !== 'win') {
      f.facing = foe.x >= f.x ? 1 : -1;
    }

    switch (f.state) {
      case 'idle':
      case 'walk': {
        var move = 0;
        if (input.left) move -= 1;
        if (input.right) move += 1;
        if (move !== 0) {
          setState(f, 'walk');
          f.x += move * def.walk / 60;
        } else if (f.state === 'walk') {
          setState(f, 'idle');
        }
        if (input.jumpPressed && f.onGround) {
          f.vy = SB.JUMP_VY;
          f.onGround = false;
          setState(f, 'jump');
          SB.audio.jump();
        }
        if (input.dashDir) {
          var back = input.dashDir !== f.facing;
          f.dashDir = input.dashDir;
          f.dashT = 0;
          f._dashDist = back ? def.dashBack : def.dashFwd;
          f._dashFrames = def.dashFrames;
          setState(f, 'dash');
          SB.audio.dash();
          SB.effects.dust(f.x, 0.1, 6, f.dashDir);
        }
        if (input.blockPressed) {
          f.blockHeld = true;
          f.blockPressFrame = combat.frame;
          // +1: the window is decremented once per step before the hit
          // check runs, so 9 here means a hit up to 8 frames after the
          // tap still counts as a Perfect Parry, per the spec.
          f.parryWindow = SB.PARRY_WINDOW + 1;
          f.parried = false;
          f.tapped = false;
          setState(f, 'block');
        } else if (input.lightPressed) {
          startAttack(f, def.light, 'light');
        } else if (input.heavyPressed) {
          startAttack(f, def.heavy, 'heavy');
        } else if (input.specialPressed && f.specialCd <= 0) {
          startAttack(f, def.special, 'special');
        }
        break;
      }

      case 'jump': {
        var jm = 0;
        if (input.left) jm -= 1;
        if (input.right) jm += 1;
        f.x += jm * def.walk * 0.7 / 60;
        if (input.lightPressed) startAttack(f, def.light, 'light');
        else if (input.heavyPressed) startAttack(f, def.heavy, 'heavy');
        break;
      }

      case 'dash': {
        f.dashT++;
        var step = f._dashDist / f._dashFrames;
        f.x += f.dashDir * step;
        if (f.dashT >= f._dashFrames) setState(f, 'idle');
        break;
      }

      case 'block': {
        // Shove needs the block still held: Block + Light.
        if (input.block && input.lightPressed) {
          startAttack(f, SB.SHOVE, 'shove');
          break;
        }
        if (!input.block) {
          f.blockHeld = false;
          if (f.parried) {
            // This press already parried something: clean release.
            setState(f, 'idle');
          } else if (f.parryWindow > 0) {
            // A tap released early: the parry window stays open until it
            // runs out — a hit inside it still parries. Only when the
            // window expires with no hit does the tap become Bell Lag.
            f.tapped = true;
          } else {
            // A held guard, released cleanly.
            setState(f, 'idle');
          }
        }
        // A tap whose window ran out with no hit: 30 frames of Bell Lag.
        if (f.tapped && f.parryWindow <= 0 && !f.parried) {
          f.tapped = false;
          setState(f, 'parrylag');
          f._lag = SB.BELL_LAG;
          ev('belllag', { fighter: f.id });
        }
        break;
      }

      case 'parrylag': {
        if (f.stateT >= (f._lag || SB.BELL_LAG)) setState(f, 'idle');
        break;
      }

      case 'attack': {
        var atk = f.atk;
        atk.t++;
        var d = atk.def;
        var inActive = atk.t > d.startup && atk.t <= d.startup + d.active;
        if (atk.kind === 'special' && f.kind === 'kestra') {
          // Lantern Fling: the lantern leaves the pole at the end of wind-up.
          if (atk.t === d.windup) {
            combat.projectiles.push({
              x: f.x + f.facing * 0.6, y: 1.7,
              vx: f.facing * 0.16, vy: 0.12,
              owner: f.id, dmg: d.dmg, mesh: SB.effects.makeProjectile(),
            });
            combat.projectiles[combat.projectiles.length - 1].mesh.visible = true;
            ev('special', { fighter: f.id, name: d.name });
          }
          if (atk.t >= d.windup + 14) {
            f.atk = null;
            f._atk = null;
            setState(f, 'idle');
          }
        } else if (atk.kind === 'special' && f.kind === 'bramble') {
          // Landslide Charge: wind up, then run 4.5 m through the opponent.
          // The charge only connects on contact (about 1.1 m), not at range.
          if (atk.t > d.windup) {
            var chargeFrames = 16;
            var ct = atk.t - d.windup;
            f.x += f.facing * (4.5 / chargeFrames);
            f.chargeDist += 4.5 / chargeFrames;
            if (ct % 3 === 0) SB.effects.dust(f.x - f.facing * 0.5, 0.1, 3, f.facing);
            if (ct <= chargeFrames && !atk.hasHit) {
              var cdist = Math.abs(foe.x - f.x);
              var cfront = (foe.x - f.x) * f.facing >= -0.2;
              if (cfront && cdist <= 1.15 && foe.state !== 'ko') {
                atk.hasHit = true;
                if (foe.state === 'block' && foe.parryWindow > 0 && !foe.parried) {
                  perfectParry(f, foe, d);
                } else if (foe.state === 'block') {
                  applyDamage(f, foe, d);
                } else {
                  applyDamage(f, foe, d);
                  ev('landslide', { attacker: f.id, defender: foe.id });
                  SB.effects.starburst(foe.x, 1.3, C.brambleTeal);
                }
              }
            }
            // A parry during the charge staggers the charger: stop here.
            if (f.state !== 'attack') {
              SB.effects.hideArc(f.id);
              return;
            }
            if (ct >= chargeFrames || Math.abs(f.x) >= SB.ARENA_HALF - 0.2) {
              if (Math.abs(f.x) >= SB.ARENA_HALF - 0.2 && ct <= chargeFrames) {
                SB.effects.dust(f.x, 0.5, 10, -f.facing);
              }
              f.atk = null;
              f._atk = null;
              setState(f, 'idle');
            }
          }
        } else {
          if (inActive) {
            SB.effects.showArc(f.id, f.x, f.facing, d.reach, f.kind === 'kestra' ? C.kestra : C.bramble);
            tryHit(f, foe, d);
          } else {
            SB.effects.hideArc(f.id);
          }
          if (atk.t >= d.startup + d.active + d.recovery) {
            SB.effects.hideArc(f.id);
            f.atk = null;
            f._atk = null;
            setState(f, 'idle');
          }
        }
        break;
      }

      case 'hitstun': {
        if (f.stateT >= (f._hitstun || SB.HITSTUN_LIGHT)) setState(f, 'idle');
        break;
      }

      case 'stagger': {
        if (f.stateT >= (f._stagger || SB.PARRY_STAGGER)) setState(f, 'idle');
        break;
      }

      case 'ko':
      case 'win':
        break;
    }

    // Gravity and landing (all velocities are metres per frame).
    if (!f.onGround) {
      f.vy -= SB.GRAVITY;
      f.y += f.vy;
      if (f.y <= 0) {
        f.y = 0;
        f.vy = 0;
        f.onGround = true;
        if (f.state === 'jump') setState(f, 'idle');
        SB.effects.dust(f.x, 0.05, 4, 1);
      }
    }
    // Knockback decay.
    if (f.vx !== 0) {
      f.x += f.vx / 60;
      f.vx *= 0.82;
      if (Math.abs(f.vx) < 0.05) f.vx = 0;
    }
    // Walls.
    f.x = Math.max(-SB.ARENA_HALF, Math.min(SB.ARENA_HALF, f.x));
  }

  function stepProjectiles() {
    var list = combat.projectiles;
    for (var i = list.length - 1; i >= 0; i--) {
      var p = list[i];
      p.vy -= 0.006;
      p.x += p.vx;
      p.y += p.vy;
      p.mesh.position.set(p.x, Math.max(0.15, p.y), 0.2);
      p.mesh.rotation.z += 0.2;
      var foe = combat.fighters[1 - p.owner];
      var hitFoe = foe.state !== 'ko' && Math.abs(foe.x - p.x) < 0.75 && p.y < 2.3 && p.y > -0.2;
      if (hitFoe) {
        var move = SB.MOVES[combat.fighters[p.owner].kind].special;
        if (foe.state === 'block' && foe.parryWindow > 0 && !foe.parried) {
          perfectParry(combat.fighters[p.owner], foe, move);
        } else {
          applyDamage(combat.fighters[p.owner], foe, move);
        }
        SB.effects.firePatch(p.x);
        p.mesh.visible = false;
        list.splice(i, 1);
        continue;
      }
      if (p.y <= 0.1) {
        SB.effects.firePatch(p.x);
        SB.effects.dust(p.x, 0.1, 6, 1);
        p.mesh.visible = false;
        list.splice(i, 1);
      }
    }
  }

  function pushApart() {
    var a = combat.fighters[0];
    var b = combat.fighters[1];
    var d = b.x - a.x;
    if (Math.abs(d) < SB.MIN_SEPARATION && a.state !== 'ko' && b.state !== 'ko') {
      var push = (SB.MIN_SEPARATION - Math.abs(d)) / 2;
      var dir = d >= 0 ? 1 : -1;
      a.x = Math.max(-SB.ARENA_HALF, a.x - push * dir);
      b.x = Math.min(SB.ARENA_HALF, b.x + push * dir);
    }
  }

  // ---- public API ----------------------------------------------------------
  combat.frame = 0;

  combat.newMatch = function (kind0, kind1, alt1) {
    combat.fighters = [makeFighter(0, kind0, false), makeFighter(1, kind1, !!alt1)];
    combat.round = 1;
    combat.wins = [0, 0];
    combat.winner = -1;
    combat.roundWinner = -1;
    combat.hitstop = 0;
    combat.slowmo = 0;
    combat.projectiles = [];
    combat.events = [];
    startRound();
    return combat.fighters;
  };

  combat.step = function (input0, input1) {
    combat.frame++;
    if (combat.hitstop > 0) {
      combat.hitstop--;
      return;
    }
    if (combat.slowmo > 0) combat.slowmo--;

    if (combat.phase === 'intro') {
      combat.phaseT++;
      if (combat.phaseT >= 80) {
        combat.phase = 'fight';
        combat.phaseT = 0;
        ev('fight', {});
      }
      return;
    }

    if (combat.phase === 'roundEnd') {
      combat.phaseT++;
      if (combat.phaseT >= 150) {
        if (combat.wins[combat.roundWinner] >= SB.ROUNDS_TO_WIN) {
          combat.phase = 'matchEnd';
          combat.phaseT = 0;
          combat.winner = combat.roundWinner;
          var w = combat.fighters[combat.winner];
          var l = combat.fighters[1 - combat.winner];
          setState(w, 'win');
          setState(l, 'ko');
          ev('matchEnd', { winner: combat.winner });
        } else {
          combat.round++;
          startRound();
        }
      }
      return;
    }

    if (combat.phase !== 'fight') return;

    // The round clock.
    combat.timerFrames--;
    if (combat.timerFrames <= 0) {
      var a = combat.fighters[0];
      var b = combat.fighters[1];
      if (a.hp !== b.hp) {
        endRound(a.hp > b.hp ? 0 : 1, false);
        ev('timeout', { winner: combat.roundWinner });
        return;
      }
      if (!combat.suddenDeath) {
        combat.suddenDeath = true;
        combat.timerFrames = SB.SUDDEN_DEATH_SECONDS * 60;
        ev('sudden', {});
      } else {
        // A drawn round: no pip, on to the next.
        combat.phase = 'roundEnd';
        combat.phaseT = 0;
        combat.roundWinner = -1;
        ev('draw', {});
        return;
      }
    }

    stepFighter(combat.fighters[0], combat.fighters[1], input0);
    stepFighter(combat.fighters[1], combat.fighters[0], input1);
    stepProjectiles();
    pushApart();

    // Fire patches burn anyone standing in them.
    SB.effects.updatePatches(1 / 60, function (x) {
      for (var i = 0; i < 2; i++) {
        var f = combat.fighters[i];
        if (f.state !== 'ko' && Math.abs(f.x - x) < 0.85 && f.onGround) {
          f.hp = Math.max(1, f.hp - 3); // fire never kills outright
          ev('burn', { fighter: i });
        }
      }
    });
  };

  SB.combat = combat;
})();
