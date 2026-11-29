// SALTBELL — shots.js
// One job: the four staged screenshots. ?shot=cover|special|block|winner
// builds the exact moment from the Opus plan out of the game's own state —
// real fighters, real HUD, real effects — then freezes the clock so the
// frame Playwright captures is the staged one. Normal play never sees this.
(function () {
  'use strict';

  var SB = window.SB;
  var C = SB.COLORS;

  function setFighter(f, x, y, state, hp) {
    f.x = x;
    f.y = y || 0;
    f.vx = 0;
    f.vy = 0;
    f.hp = hp;
    f.state = state;
    f.stateT = 6;
    f.atk = null;
    f._atk = null;
    f.onGround = (y || 0) === 0;
    f.blockHeld = state === 'block';
  }

  function startAttackPose(f, kind, defName, t) {
    var def = kind === 'shove' ? SB.SHOVE : SB.MOVES[f.kind][defName];
    f.atk = { def: def, t: t, hasHit: true, kind: kind };
    f._atk = f.atk;
    f.state = 'attack';
    f.stateT = t;
  }

  SB.shots = {
    // The staged state for one shot. `api` is handed in by main.js.
    apply: function (name, api) {
      var combat = api.combat;
      var hud = api.hud;
      var fx = api.effects;
      var bell = api.arena.bell;

      hud.hideAllScreens();
      hud.setHudVisible(true);
      api.setFrozen(true);
      api.setPoseTime(1.7); // fixed clock: idle bob is identical every run
      api.setCamera({ dist: 4.8, height: 1.9, lookY: 1.45 });

      var f0, f1;
      if (name === 'winner') {
        combat.newMatch('kestra', 'bramble', false);
        f0 = combat.fighters[0];
        f1 = combat.fighters[1];
        combat.phase = 'matchEnd';
        combat.phaseT = 0;
        combat.winner = 0;
        combat.roundWinner = 0;
        combat.wins = [2, 1];
        combat.round = 3;
        combat.timerFrames = 0;
        // Flank the stats panel so both fighters stay visible.
        setFighter(f0, -2.4, 0, 'win', 34);
        setFighter(f1, 2.4, 0, 'ko', 0);
        api.setCamera({ dist: 5.6, height: 1.9, lookY: 1.4 });
        f0.stats = { hits: 23, parries: 3, damage: 187, longestCombo: 5, blocks: 6 };
        f1.stats = { hits: 19, parries: 1, damage: 152, longestCombo: 4, blocks: 9 };
        SB.bellRing(bell, true);
        api.advanceBell(0.55); // bell caught mid-swing
        hud.setNames('KESTRA VALE', 'BRAMBLE OKONKWO-HAST');
        hud.setHp(34, 0);
        hud.setTimer(0, false);
        hud.setPips(2, 1);
        hud.setRound(3);
        hud.setCooldown(0, 1);
        hud.setCooldown(1, 0.4);
        hud.setParries(3, 1);
        hud.setMoveStrip('Wick Tap · Pole Sweep · Lantern Fling', 'Knuckle · Millstone Hook · Landslide Charge');
        hud.comboText('');
        hud.tag('');
        hud.clearBanner();
        var stats =
          '<div class="stat-row"><span>Hits</span><b>23 — 19</b></div>' +
          '<div class="stat-row"><span>Parries</span><b>3 — 1</b></div>' +
          '<div class="stat-row"><span>Damage dealt</span><b>187 — 152</b></div>' +
          '<div class="stat-row"><span>Longest combo</span><b>5 — 4</b></div>';
        hud.showResult('KESTRA', 'p1', stats);
        // The mouse cursor, hovering Rematch.
        var btn = document.getElementById('btn-rematch');
        if (btn) {
          var r = btn.getBoundingClientRect();
          hud.fakeCursor(true, r.left + r.width * 0.72, r.top + r.height * 0.55);
        }
        api.syncMeshes();
        return;
      }

      combat.newMatch('kestra', 'bramble', false);
      f0 = combat.fighters[0];
      f1 = combat.fighters[1];
      combat.phase = 'fight';
      combat.phaseT = 0;
      combat.hitstop = 0;
      hud.setNames('KESTRA VALE', 'BRAMBLE OKONKWO-HAST');
      hud.setMoveStrip('Wick Tap · Pole Sweep · Lantern Fling', 'Knuckle · Millstone Hook · Landslide Charge');
      hud.clearBanner();
      hud.tag('');

      if (name === 'cover') {
        // Pole Sweep lands at full 2.8 m extension, frozen in hitstop.
        combat.round = 2;
        combat.wins = [1, 1];
        combat.timerFrames = 41 * 60;
        setFighter(f0, -1.4, 0, 'attack', 72);
        setFighter(f1, 1.4, 0, 'hitstun', 54);
        f1._hitstun = 600;
        startAttackPose(f0, 'heavy', 'heavy', SB.MOVES.kestra.heavy.startup + 1);
        fx.showArc(0, f0.x, 1, 2.8, C.kestra);
        fx.hitSparks(f1.x - 0.5, 1.2, C.kestra, true);
        fx.update(0.14); // let the burst open up, then freeze it
        hud.setHp(72, 54);
        hud.setTimer(41, false);
        hud.setPips(1, 1);
        hud.setRound(2);
        hud.setCooldown(0, 1);
        hud.setCooldown(1, 0.6);
        hud.setParries(1, 0);
        hud.comboText('3 HIT');
      } else if (name === 'special') {
        // Landslide Charge connects: Kestra airborne, scarf flying.
        combat.round = 2;
        combat.wins = [0, 1];
        combat.timerFrames = 33 * 60;
        setFighter(f0, 0.9, 1.15, 'hitstun', 38);
        f0._hitstun = 600;
        f0.onGround = false;
        f0.vy = 0;
        setFighter(f1, -0.6, 0, 'attack', 61);
        f1.specialCd = SB.MOVES.bramble.special.cooldown; // ring empty
        startAttackPose(f1, 'special', 'special', SB.MOVES.bramble.special.windup + 8);
        fx.dust(-1.8, 0.1, 22, 1);
        fx.starburst(0.45, 1.3, C.brambleTeal);
        fx.update(0.16);
        hud.setHp(38, 61);
        hud.setTimer(33, false);
        hud.setPips(0, 1);
        hud.setRound(2);
        hud.setCooldown(0, 0.35);
        hud.setCooldown(1, 0);
        hud.setParries(0, 1);
        hud.comboText('');
        hud.banner('LANDSLIDE!', 'Bramble charges clean through the pole', 'special');
      } else if (name === 'block') {
        // Kestra perfect-parries the Millstone Hook.
        combat.round = 1;
        combat.wins = [0, 0];
        combat.timerFrames = 52 * 60;
        setFighter(f0, -0.9, 0, 'block', 81);
        f0.parryWindow = 4;
        setFighter(f1, 0.8, 0, 'stagger', 63);
        f1._stagger = 600;
        startAttackPose(f1, 'heavy', 'heavy', SB.MOVES.bramble.heavy.startup + 1);
        // The parry pose: Bramble's swing is interrupted mid-arc.
        f1.atk = null;
        f1._atk = null;
        f1.state = 'stagger';
        fx.parryWave(-0.2);
        fx.update(0.3); // shockwave ring half spread
        SB.bellRing(bell, false);
        api.advanceBell(0.4);
        hud.setHp(81, 63);
        hud.setTimer(52, false);
        hud.setPips(0, 0);
        hud.setRound(1);
        hud.setCooldown(0, 1);
        hud.setCooldown(1, 0.2);
        hud.setParries(2, 0);
        hud.comboText('');
        hud.banner('PERFECT PARRY', 'the bell rings for the defender', 'parry');
        hud.tag('HOLD = block · TAP = parry (8f)');
      }

      api.syncMeshes();
    },
  };
})();
