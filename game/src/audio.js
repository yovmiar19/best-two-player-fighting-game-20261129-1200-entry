// SALTBELL — audio.js
// One job: every sound the game makes, synthesized live with WebAudio.
// No audio files, no network. Silent until the first user gesture unlocks it.
(function () {
  'use strict';

  var SB = window.SB;
  var ctx = null;
  var master = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    } catch (e) {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ensure()) return;
    var t0 = ctx.currentTime + (delay || 0);
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol || 0.5, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g);
    g.connect(master);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  function noise(dur, vol, lowpass, delay) {
    if (!ensure()) return;
    var t0 = ctx.currentTime + (delay || 0);
    var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lowpass || 1200;
    var g = ctx.createGain();
    g.gain.setValueAtTime(vol || 0.4, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t0);
  }

  SB.audio = {
    unlock: ensure,

    // The signature sound: a bronze bell, struck once, ringing out.
    bell: function (big) {
      if (!ensure()) return;
      var base = big ? 196 : 262;
      tone(base, 2.2, 'sine', 0.55);
      tone(base * 2.76, 1.4, 'sine', 0.22);
      tone(base * 5.4, 0.8, 'sine', 0.1);
      tone(base * 0.5, 2.6, 'triangle', 0.25);
    },

    hit: function (kind) {
      if (kind === 'heavy') {
        noise(0.12, 0.5, 900);
        tone(140, 0.16, 'sine', 0.6, 55);
      } else if (kind === 'special') {
        noise(0.18, 0.6, 700);
        tone(110, 0.25, 'sine', 0.7, 40);
        tone(880, 0.1, 'square', 0.12, 440);
      } else {
        noise(0.07, 0.4, 1600);
        tone(220, 0.08, 'sine', 0.45, 90);
      }
    },

    block: function () {
      tone(520, 0.08, 'triangle', 0.3, 380);
      noise(0.05, 0.2, 2400);
    },

    // Perfect Parry: bright chime over the bell.
    parry: function () {
      tone(1046, 0.5, 'sine', 0.4);
      tone(1568, 0.4, 'sine', 0.25);
      tone(2093, 0.3, 'sine', 0.15);
      SB.audio.bell(false);
    },

    whoosh: function () {
      noise(0.16, 0.3, 3000);
    },

    jump: function () {
      tone(300, 0.12, 'sine', 0.18, 520);
    },

    dash: function () {
      noise(0.1, 0.25, 2000);
    },

    ko: function () {
      SB.audio.bell(true);
      noise(0.5, 0.5, 500);
      tone(98, 0.6, 'sine', 0.6, 35);
    },

    round: function () {
      tone(523, 0.12, 'square', 0.2);
      tone(784, 0.25, 'square', 0.25, null, 0.12);
    },

    select: function () {
      tone(660, 0.07, 'triangle', 0.3);
      tone(880, 0.09, 'triangle', 0.3, null, 0.07);
    },
  };
})();
