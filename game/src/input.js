// SALTBELL — input.js
// One job: the keyboard. Two players on one keyboard, at most two keys per
// action (ghosting), double-tap a direction to dash. It turns raw key events
// into per-player, per-step intents the combat engine consumes exactly once.
(function () {
  'use strict';

  var SB = window.SB;

  var held = new Set();
  var pressed = new Set(); // codes pressed since the last combat step
  var lastTap = {}; // code -> frame of the last press (dash detection)
  var dashQueue = { p1: 0, p2: 0 }; // -1 | 0 | 1, consumed by combat

  var DOUBLE_TAP_MS = 300;

  var keyToPlayer = {};
  var C = SB.CONTROLS;
  ['left', 'right', 'jump', 'block', 'light', 'heavy', 'special'].forEach(function (action) {
    keyToPlayer[C.p1[action]] = { player: 0, action: action };
    keyToPlayer[C.p2[action]] = { player: 1, action: action };
  });

  function dirOf(player, action) {
    if (action === 'left') return -1;
    if (action === 'right') return 1;
    return 0;
  }

  function onKeyDown(e) {
    var code = e.code;
    if (code === 'Escape') {
      SB.main.togglePause();
      return;
    }
    if (!keyToPlayer[code]) return;
    // Keep the page from scrolling on arrows / space.
    e.preventDefault();
    if (e.repeat) return;
    held.add(code);
    pressed.add(code);
    var map = keyToPlayer[code];
    var dir = dirOf(map.player, map.action);
    if (dir !== 0) {
      var now = performance.now();
      var prev = lastTap[code] || 0;
      if (now - prev < DOUBLE_TAP_MS) {
        if (map.player === 0) dashQueue.p1 = dir;
        else dashQueue.p2 = dir;
      }
      lastTap[code] = now;
    }
  }

  function onKeyUp(e) {
    held.delete(e.code);
  }

  function onBlur() {
    held.clear();
    pressed.clear();
    dashQueue.p1 = 0;
    dashQueue.p2 = 0;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  // One player's intent for the coming combat step. Pressed flags are
  // consumed here so a single keypress never fires twice.
  function playerIntent(player) {
    var ctl = player === 0 ? C.p1 : C.p2;
    var intent = {
      left: held.has(ctl.left),
      right: held.has(ctl.right),
      block: held.has(ctl.block),
      jumpPressed: pressed.has(ctl.jump),
      blockPressed: pressed.has(ctl.block),
      lightPressed: pressed.has(ctl.light),
      heavyPressed: pressed.has(ctl.heavy),
      specialPressed: pressed.has(ctl.special),
      dashDir: 0,
    };
    if (player === 0) {
      intent.dashDir = dashQueue.p1;
      dashQueue.p1 = 0;
    } else {
      intent.dashDir = dashQueue.p2;
      dashQueue.p2 = 0;
    }
    return intent;
  }

  SB.input = {
    // Read both intents for a step and clear the pressed queue.
    step: function () {
      var i0 = playerIntent(0);
      var i1 = playerIntent(1);
      pressed.clear();
      return [i0, i1];
    },
    // Held keys, for menus that only care about "is anything down".
    anyHeld: function () {
      return held.size > 0;
    },
    // A one-off probe used by the screenshot harness: pretend a key is down.
    press: function (code) {
      held.add(code);
      pressed.add(code);
    },
    release: function (code) {
      held.delete(code);
    },
  };
})();
