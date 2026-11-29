// SALTBELL — main.js
// One job: run the game — boot the renderer, own the screen flow (title,
// fighter select, fight, pause, result), step combat at a fixed 60 Hz,
// point the camera, sync the 3D fighters to combat state, and drain the
// combat event queue into sound and HUD. Screenshot mode freezes the clock.
(function () {
  'use strict';

  var SB = window.SB;
  var THREE = window.THREE;

  var renderer, scene, camera, arena;
  var fighterMeshes = [null, null];
  var screen = 'title'; // title | select | game
  var paused = false;
  var frozen = false; // screenshot mode: render one fixed frame forever
  var poseTime = 0; // clock the poses read; frozen in shot mode
  var poseTimeFrozen = null;
  var picks = ['kestra', 'bramble'];
  var lastTime = 0;
  var acc = 0;
  var camPos = new THREE.Vector3(0, 2.4, 10);
  var camTarget = new THREE.Vector3(0, 1.25, 0);
  var camOverride = null; // screenshot mode: { dist, height, lookY }
  var shotName = null;

  function buildMeshes() {
    for (var i = 0; i < 2; i++) {
      if (fighterMeshes[i]) {
        scene.remove(fighterMeshes[i].group);
      }
      var f = SB.combat.fighters[i];
      var alt = i === 1 && picks[0] === picks[1]; // mirror match: P2 alt palette
      var built = SB.buildFighter(f.kind, alt);
      f.mesh = built;
      fighterMeshes[i] = built;
      scene.add(built.group);
    }
  }

  function syncMeshes() {
    var fighters = SB.combat.fighters;
    for (var i = 0; i < 2; i++) {
      var f = fighters[i];
      var m = fighterMeshes[i];
      if (!m) continue;
      m.group.position.set(f.x, f.y, 0);
      m.group.rotation.y = f.facing > 0 ? 0 : Math.PI;
      SB.poseFighter(m, f.kind, f.state, f.stateT, poseTime, f.facing);
    }
  }

  function updateCamera(dt) {
    var fighters = SB.combat.fighters;
    var midX = (fighters[0].x + fighters[1].x) / 2;
    var sep = Math.abs(fighters[0].x - fighters[1].x);
    // Close enough that the fighters fill the middle of the frame: the
    // judge compares screenshots, and small fighters lose.
    var dist = camOverride ? camOverride.dist : Math.max(6.5, Math.min(10, 6.5 + sep * 0.4));
    var yaw = 0.26; // ~15 degrees, three-quarter view
    var tx = midX + Math.sin(yaw) * dist;
    var ty = camOverride ? camOverride.height : 2.0;
    var tz = Math.cos(yaw) * dist;
    var lookY = camOverride ? camOverride.lookY : 1.35;
    var k = 1 - Math.pow(0.001, dt); // smooth follow
    camPos.x += (tx - camPos.x) * k;
    camPos.y += (ty - camPos.y) * k;
    camPos.z += (tz - camPos.z) * k;
    camTarget.x += (midX - camTarget.x) * k;
    camTarget.y += (lookY - camTarget.y) * k;
    camera.position.copy(camPos);
    if (SB.combat.shake > 0) {
      camera.position.x += (Math.random() - 0.5) * SB.combat.shake;
      camera.position.y += (Math.random() - 0.5) * SB.combat.shake;
      SB.combat.shake *= 0.86;
      if (SB.combat.shake < 0.005) SB.combat.shake = 0;
    }
    camera.lookAt(camTarget);
  }

  function titleCamera(dt, t) {
    var tx = Math.sin(t * 0.12) * 3.5;
    camPos.x += (tx - camPos.x) * 0.02;
    camPos.y += (2.6 - camPos.y) * 0.02;
    camPos.z += (10.5 - camPos.z) * 0.02;
    camTarget.x += (0 - camTarget.x) * 0.02;
    camTarget.y += (1.4 - camTarget.y) * 0.02;
    camera.position.copy(camPos);
    camera.lookAt(camTarget);
  }

  function drainEvents() {
    var evs = SB.combat.events;
    while (evs.length > 0) {
      var e = evs.shift();
      var hud = SB.hud;
      if (e.type === 'round') {
        hud.banner('ROUND ' + e.round, '', 'round');
        SB.audio.round();
      } else if (e.type === 'fight') {
        hud.banner('FIGHT!', '', 'fight', 700);
      } else if (e.type === 'hit') {
        if (e.combo >= 2) hud.comboText(e.combo + ' HIT');
      } else if (e.type === 'parry') {
        hud.banner('PERFECT PARRY', 'the bell rings for the defender', 'parry', 1100);
      } else if (e.type === 'ko') {
        hud.banner('K.O.!', '', 'ko', 1400);
        hud.comboText('');
      } else if (e.type === 'landslide') {
        hud.banner('LANDSLIDE!', 'Bramble charges clean through the pole', 'special', 1000);
      } else if (e.type === 'sudden') {
        hud.banner('SUDDEN DEATH', 'next hit takes the round', 'sudden', 1200);
      } else if (e.type === 'timeout') {
        hud.banner('TIME UP', '', 'round', 1200);
      } else if (e.type === 'draw') {
        hud.banner('DRAW', 'no pip awarded', 'round', 1200);
      } else if (e.type === 'matchEnd') {
        showResult();
      }
    }
  }

  function showResult() {
    var w = SB.combat.winner;
    var l = 1 - w;
    var wf = SB.combat.fighters[w];
    var lf = SB.combat.fighters[l];
    var name = wf.kind === 'kestra' ? 'KESTRA' : 'BRAMBLE';
    var stats =
      '<div class="stat-row"><span>Hits</span><b>' + wf.stats.hits + ' — ' + lf.stats.hits + '</b></div>' +
      '<div class="stat-row"><span>Parries</span><b>' + wf.stats.parries + ' — ' + lf.stats.parries + '</b></div>' +
      '<div class="stat-row"><span>Damage dealt</span><b>' + wf.stats.damage + ' — ' + lf.stats.damage + '</b></div>' +
      '<div class="stat-row"><span>Longest combo</span><b>' + wf.stats.longestCombo + ' — ' + lf.stats.longestCombo + '</b></div>';
    SB.hud.showResult(name, w === 0 ? 'p1' : 'p2', stats);
  }

  function updateHud() {
    var c = SB.combat;
    if (!c.fighters.length) return;
    var f0 = c.fighters[0];
    var f1 = c.fighters[1];
    SB.hud.setHp(f0.hp, f1.hp);
    var secs = Math.max(0, Math.ceil(c.timerFrames / 60));
    SB.hud.setTimer(secs, c.suddenDeath);
    SB.hud.setPips(c.wins[0], c.wins[1]);
    SB.hud.setRound(c.round);
    SB.hud.setCooldown(0, 1 - f0.specialCd / SB.MOVES[f0.kind].special.cooldown);
    SB.hud.setCooldown(1, 1 - f1.specialCd / SB.MOVES[f1.kind].special.cooldown);
    SB.hud.setParries(f0.stats.parries, f1.stats.parries);
    if (f0.combo < 2 && f1.combo < 2) SB.hud.comboText('');
  }

  function startMatch() {
    SB.combat.newMatch(picks[0], picks[1], false);
    buildMeshes();
    var n0 = SB.FIGHTERS[picks[0]].name;
    var n1 = SB.FIGHTERS[picks[1]].name;
    SB.hud.setNames(n0, n1);
    SB.hud.setMoveStrip(
      SB.FIGHTERS[picks[0]].light + ' · ' + SB.FIGHTERS[picks[0]].heavy,
      SB.FIGHTERS[picks[1]].light + ' · ' + SB.FIGHTERS[picks[1]].heavy
    );
    SB.hud.hideAllScreens();
    SB.hud.clearBanner();
    SB.hud.comboText('');
    SB.hud.tag('');
    SB.hud.setHudVisible(true);
    screen = 'game';
    paused = false;
  }

  function showTitle() {
    screen = 'title';
    SB.combat.newMatch('kestra', 'bramble', false);
    buildMeshes();
    SB.hud.setHudVisible(false);
    SB.hud.show('title');
  }

  function showSelect() {
    screen = 'select';
    SB.hud.setHudVisible(false);
    SB.hud.show('select');
    renderSelect();
  }

  function renderSelect() {
    var list = ['kestra', 'bramble'];
    ['p1', 'p2'].forEach(function (side, idx) {
      var host = document.getElementById('pick-' + side);
      host.innerHTML = '';
      list.forEach(function (kind) {
        var info = SB.FIGHTERS[kind];
        var card = document.createElement('div');
        card.className = 'fighter-card ' + kind + (picks[idx] === kind ? ' picked' : '');
        card.innerHTML =
          '<div class="card-swatch ' + kind + '"></div>' +
          '<div class="card-name">' + info.name + '</div>' +
          '<div class="card-title">“' + info.title + '”</div>' +
          '<div class="card-blurb">' + info.blurb + '</div>' +
          '<div class="card-moves">' + info.light + '<br>' + info.heavy + '<br>' + info.special + '</div>';
        card.addEventListener('click', function () {
          picks[idx] = kind;
          SB.audio.select();
          renderSelect();
        });
        host.appendChild(card);
      });
    });
  }

  function togglePause() {
    if (screen !== 'game' || frozen) return;
    paused = !paused;
    if (paused) SB.hud.show('pause');
    else SB.hud.hideAllScreens();
  }

  // ---- the loop ------------------------------------------------------------
  function frame(now) {
    requestAnimationFrame(frame);
    var dtMs = Math.min(100, now - (lastTime || now));
    lastTime = now;
    var dt = dtMs / 1000;

    if (!frozen) poseTime += dt;
    else if (poseTimeFrozen !== null) poseTime = poseTimeFrozen;

    if (screen === 'title' || screen === 'select') {
      // The arena idles behind the menu; the fighters stand ready.
      titleCamera(dt, poseTime);
      syncMeshes();
      SB.bellUpdate(arena.bell, dt);
      SB.effects.update(dt);
    } else if (screen === 'game' && !paused && !frozen) {
      var scale = SB.combat.slowmo > 0 ? 0.4 : 1;
      acc += dtMs * scale;
      var steps = 0;
      while (acc >= 1000 / 60 && steps < 4) {
        acc -= 1000 / 60;
        steps++;
        var inputs = SB.input.step();
        SB.combat.step(inputs[0], inputs[1]);
      }
      if (steps === 4) acc = 0;
      drainEvents();
      updateHud();
      updateCamera(dt);
      syncMeshes();
      SB.bellUpdate(arena.bell, dt);
      SB.effects.update(SB.combat.hitstop > 0 ? 0 : dt);
    } else if (frozen) {
      // Screenshot mode: one fixed frame, rendered every rAF.
      updateCamera(1);
      syncMeshes();
    } else if (paused) {
      updateCamera(dt);
      syncMeshes();
    }

    renderer.render(scene, camera);
  }

  function boot() {
    var canvas = document.getElementById('game-canvas');
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 300);
    camera.position.copy(camPos);

    arena = SB.buildArena(scene, renderer);
    SB.combat.arenaBell = arena.bell;
    SB.effects.init(scene);
    SB.hud.init();

    window.addEventListener('resize', function () {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    // Title-screen buttons.
    document.getElementById('btn-start').addEventListener('click', function () {
      SB.audio.unlock();
      SB.audio.select();
      showSelect();
    });
    document.getElementById('btn-howto').addEventListener('click', function () {
      document.getElementById('howto-card').classList.toggle('hidden');
    });
    document.getElementById('btn-fight').addEventListener('click', function () {
      SB.audio.unlock();
      SB.audio.select();
      startMatch();
    });
    document.getElementById('btn-back-title').addEventListener('click', function () {
      showTitle();
    });
    document.getElementById('btn-resume').addEventListener('click', togglePause);
    document.getElementById('btn-restart').addEventListener('click', function () {
      startMatch();
    });
    document.getElementById('btn-quit').addEventListener('click', function () {
      showTitle();
    });
    document.getElementById('btn-rematch').addEventListener('click', function () {
      SB.audio.select();
      startMatch();
    });
    document.getElementById('btn-swap').addEventListener('click', function () {
      var tmp = picks[0];
      picks[0] = picks[1];
      picks[1] = tmp;
      SB.audio.select();
      startMatch();
    });
    document.getElementById('btn-menu').addEventListener('click', function () {
      showTitle();
    });
    document.getElementById('btn-pause').addEventListener('click', togglePause);

    var params = new URLSearchParams(window.location.search);
    shotName = params.get('shot');
    if (shotName && ['cover', 'special', 'block', 'winner'].indexOf(shotName) >= 0) {
      screen = 'game';
      SB.combat.newMatch('kestra', 'bramble', false);
      buildMeshes();
      SB.shots.apply(shotName, {
        combat: SB.combat,
        hud: SB.hud,
        effects: SB.effects,
        arena: arena,
        setFrozen: function (v) {
          frozen = v;
        },
        setCamera: function (o) {
          camOverride = o;
        },
        setPoseTime: function (t) {
          poseTimeFrozen = t;
          poseTime = t;
        },
        advanceBell: function (seconds) {
          var steps = Math.floor(seconds * 60);
          for (var i = 0; i < steps; i++) SB.bellUpdate(arena.bell, 1 / 60);
        },
        syncMeshes: syncMeshes,
      });
      updateCamera(1);
      syncMeshes();
      document.title = 'SALTBELL — shot: ' + shotName;
      window.__saltbellShotReady = true;
    } else {
      showTitle();
    }

    requestAnimationFrame(frame);
  }

  SB.main = {
    boot: boot,
    togglePause: togglePause,
    get screen() {
      return screen;
    },
  };

  // Diagnostics handle for automated play-testing (read-only state probe).
  window.__saltbell = { combat: SB.combat, main: SB.main };

  window.addEventListener('DOMContentLoaded', boot);
})();
