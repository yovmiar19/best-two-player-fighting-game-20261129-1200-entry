// SALTBELL — hud.js
// One job: the DOM overlay — health bars, timer, round pips, special
// cooldown rings, parry counters, banners, the move-list strip, and every
// menu (title, fighter select, pause, result). The 3D scene never touches it.
(function () {
  'use strict';

  var SB = window.SB;

  var $ = function (id) {
    return document.getElementById(id);
  };

  var el = {};

  function svgRing(id) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 36 36');
    svg.setAttribute('class', 'ring');
    var bg = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    bg.setAttribute('cx', '18');
    bg.setAttribute('cy', '18');
    bg.setAttribute('r', '15');
    bg.setAttribute('class', 'ring-bg');
    var fg = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    fg.setAttribute('cx', '18');
    fg.setAttribute('cy', '18');
    fg.setAttribute('r', '15');
    fg.setAttribute('class', 'ring-fg');
    fg.setAttribute('id', id);
    svg.appendChild(bg);
    svg.appendChild(fg);
    return svg;
  }

  SB.hud = {
    init: function () {
      el.hp0 = $('hp0');
      el.hp1 = $('hp1');
      el.hp0num = $('hp0num');
      el.hp1num = $('hp1num');
      el.name0 = $('name0');
      el.name1 = $('name1');
      el.timer = $('timer');
      el.pips0 = $('pips0');
      el.pips1 = $('pips1');
      el.roundLabel = $('round-label');
      el.banner = $('banner');
      el.bannerSub = $('banner-sub');
      el.combo = $('combo');
      el.tag = $('tag');
      el.cool0 = $('cool0');
      el.cool1 = $('cool1');
      el.parry0 = $('parry0');
      el.parry1 = $('parry1');
      el.cool0.appendChild(svgRing('ring0'));
      el.cool1.appendChild(svgRing('ring1'));
      el.ring0 = $('ring0');
      el.ring1 = $('ring1');
      el.title = $('screen-title');
      el.select = $('screen-select');
      el.pause = $('screen-pause');
      el.result = $('screen-result');
      el.resultTitle = $('result-title');
      el.resultStats = $('result-stats');
      el.moveStrip = $('move-strip');
      el.cursor = $('fake-cursor');
    },

    show: function (name) {
      ['title', 'select', 'pause', 'result'].forEach(function (n) {
        el[n].classList.toggle('hidden', n !== name);
      });
    },

    hideAllScreens: function () {
      ['title', 'select', 'pause', 'result'].forEach(function (n) {
        el[n].classList.add('hidden');
      });
    },

    setNames: function (n0, n1) {
      el.name0.textContent = n0;
      el.name1.textContent = n1;
    },

    setHp: function (hp0, hp1) {
      el.hp0.style.width = hp0 + '%';
      el.hp1.style.width = hp1 + '%';
      el.hp0num.textContent = Math.round(hp0);
      el.hp1num.textContent = Math.round(hp1);
      el.hp0.classList.toggle('low', hp0 <= 25);
      el.hp1.classList.toggle('low', hp1 <= 25);
    },

    setTimer: function (seconds, sudden) {
      el.timer.textContent = seconds;
      el.timer.classList.toggle('sudden', !!sudden);
    },

    setPips: function (w0, w1) {
      var html0 = '';
      var html1 = '';
      for (var i = 0; i < 2; i++) {
        html0 += '<span class="pip' + (i < w0 ? ' won' : '') + '"></span>';
        html1 += '<span class="pip' + (i < w1 ? ' won' : '') + '"></span>';
      }
      el.pips0.innerHTML = html0;
      el.pips1.innerHTML = html1;
    },

    setRound: function (round) {
      el.roundLabel.textContent = 'ROUND ' + round;
    },

    // Cooldown ring: fraction 1 = special ready, 0 = just used.
    setCooldown: function (player, frac) {
      var ring = player === 0 ? el.ring0 : el.ring1;
      var circ = 2 * Math.PI * 15;
      ring.style.strokeDashoffset = String(circ * (1 - frac));
      ring.parentElement.parentElement.classList.toggle('ready', frac >= 1);
    },

    setParries: function (p0, p1) {
      el.parry0.textContent = 'PARRY ×' + p0;
      el.parry1.textContent = 'PARRY ×' + p1;
    },

    setMoveStrip: function (k0, k1) {
      el.moveStrip.innerHTML =
        '<span class="p1">' + k0 + '</span><span class="sep">·</span>' +
        '<span class="mid">F/G/H special · S block · tap S to parry</span><span class="sep">·</span>' +
        '<span class="p2">' + k1 + '</span>';
    },

    banner: function (text, sub, cls, ms) {
      el.banner.textContent = text;
      el.bannerSub.textContent = sub || '';
      el.banner.parentElement.className = 'banner-wrap show ' + (cls || '');
      if (SB.hud._bt) clearTimeout(SB.hud._bt);
      if (ms) {
        SB.hud._bt = setTimeout(function () {
          SB.hud.clearBanner();
        }, ms);
      }
    },

    clearBanner: function () {
      el.banner.parentElement.className = 'banner-wrap';
      el.banner.textContent = '';
      el.bannerSub.textContent = '';
    },

    comboText: function (text) {
      if (!text) {
        el.combo.textContent = '';
        el.combo.classList.remove('show');
        return;
      }
      el.combo.textContent = text;
      el.combo.classList.add('show');
    },

    tag: function (text) {
      el.tag.textContent = text || '';
      el.tag.classList.toggle('show', !!text);
    },

    showResult: function (winnerName, winnerCls, statsHtml) {
      el.resultTitle.textContent = winnerName + ' WINS';
      el.resultTitle.className = 'result-title ' + winnerCls;
      el.resultStats.innerHTML = statsHtml;
      SB.hud.show('result');
    },

    fakeCursor: function (show, x, y) {
      el.cursor.classList.toggle('show', !!show);
      if (show) {
        el.cursor.style.left = x + 'px';
        el.cursor.style.top = y + 'px';
      }
    },

    // The HUD belongs to the fight: hide it under the title / select screens.
    setHudVisible: function (visible) {
      document.getElementById('hud').style.display = visible ? '' : 'none';
    },
  };
})();
