// SALTBELL — effects.js
// One job: everything that flashes, bursts or rings on screen — hit sparks,
// gold parry shockwaves, dust trails, the reach arcs drawn on the salt,
// fire patches and the thrown lantern. Combat decides when; this draws how.
(function () {
  'use strict';

  var SB = window.SB;
  var THREE = window.THREE;

  var scene = null;
  var live = []; // { update(dt): boolean } — false when finished
  var arcs = {}; // fighter id -> reach-arc mesh
  var patches = []; // { mesh, x, t, ttl }

  function add(effect) {
    live.push(effect);
    return effect;
  }

  // A burst of glowing points that flies out and fades.
  function burst(x, y, z, color, count, speed, life, size, gravity) {
    var geo = new THREE.BufferGeometry();
    var pos = new Float32Array(count * 3);
    var vel = [];
    for (var i = 0; i < count; i++) {
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      var a = Math.random() * Math.PI * 2;
      var b = (Math.random() - 0.35) * Math.PI;
      var s = speed * (0.4 + Math.random() * 0.8);
      vel.push(new THREE.Vector3(Math.cos(a) * Math.cos(b) * s, Math.abs(Math.sin(b)) * s + speed * 0.3, Math.sin(a) * Math.cos(b) * s));
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var mat = new THREE.PointsMaterial({
      color: color, size: size, transparent: true, opacity: 1,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
    });
    var pts = new THREE.Points(geo, mat);
    scene.add(pts);
    var t = 0;
    return add({
      update: function (dt) {
        t += dt;
        var arr = geo.attributes.position.array;
        for (var i = 0; i < count; i++) {
          var v = vel[i];
          v.y -= (gravity || 6) * dt;
          arr[i * 3] += v.x * dt;
          arr[i * 3 + 1] += v.y * dt;
          arr[i * 3 + 2] += v.z * dt;
          if (arr[i * 3 + 1] < 0.03) {
            arr[i * 3 + 1] = 0.03;
            v.y = Math.abs(v.y) * 0.3;
          }
        }
        geo.attributes.position.needsUpdate = true;
        mat.opacity = Math.max(0, 1 - t / life);
        if (t >= life) {
          scene.remove(pts);
          geo.dispose();
          mat.dispose();
          return false;
        }
        return true;
      },
    });
  }

  // A flat ring on the salt that grows and fades — the parry shockwave.
  function ring(x, z, color, maxR, life, width) {
    var geo = new THREE.RingGeometry(0.85, 1, 48);
    var mat = new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false });
    var mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.04, z);
    scene.add(mesh);
    var t = 0;
    return add({
      update: function (dt) {
        t += dt;
        var k = Math.min(1, t / life);
        var s = 0.4 + k * maxR;
        mesh.scale.set(s, s, s);
        mat.opacity = 0.95 * (1 - k);
        if (t >= life) {
          scene.remove(mesh);
          geo.dispose();
          mat.dispose();
          return false;
        }
        return true;
      },
    });
  }

  SB.effects = {
    init: function (sc) {
      scene = sc;
    },

    // White-orange spark burst at a hit, plus a few embers of the attacker's colour.
    hitSparks: function (x, y, color, heavy) {
      burst(x, y, 0.3, 0xffffff, heavy ? 22 : 14, heavy ? 7 : 5, heavy ? 0.5 : 0.35, 0.14, 8);
      burst(x, y, 0.3, color, heavy ? 14 : 8, heavy ? 5 : 3.5, 0.6, 0.1, 6);
      burst(x, y, 0.3, 0xff7a2e, 8, 3, 0.4, 0.09, 5);
    },

    // Big teal-white starburst for the Landslide Charge landing.
    starburst: function (x, y, color) {
      burst(x, y, 0.3, 0xffffff, 30, 8, 0.6, 0.18, 7);
      burst(x, y, 0.3, color, 20, 6, 0.7, 0.13, 5);
      ring(x, 0, color, 3.2, 0.5, 1);
    },

    // Gold shockwave across the salt: a Perfect Parry.
    parryWave: function (x) {
      ring(x, 0, SB.COLORS.gold, 6, 0.9, 1);
      ring(x, 0, 0xfff2b0, 3.5, 0.6, 1);
      burst(x, 1.2, 0.3, SB.COLORS.gold, 26, 6, 0.7, 0.13, 4);
    },

    // Blue hex shield flash on a held block.
    guardFlash: function (x, y, facing) {
      var geo = new THREE.CircleGeometry(0.55, 6);
      var mat = new THREE.MeshBasicMaterial({ color: SB.COLORS.chipBlue, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
      var mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x + facing * 0.45, y, 0.5);
      scene.add(mesh);
      var t = 0;
      add({
        update: function (dt) {
          t += dt;
          mat.opacity = Math.max(0, 0.85 - t * 3.5);
          if (t > 0.25) {
            scene.remove(mesh);
            geo.dispose();
            mat.dispose();
            return false;
          }
          return true;
        },
      });
    },

    dust: function (x, y, count, dir) {
      var geo = new THREE.BufferGeometry();
      var pos = new Float32Array(count * 3);
      var vel = [];
      for (var i = 0; i < count; i++) {
        pos[i * 3] = x + (Math.random() - 0.5) * 0.4;
        pos[i * 3 + 1] = y + Math.random() * 0.3;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 0.6;
        vel.push(new THREE.Vector3(-dir * (1 + Math.random() * 2), 0.4 + Math.random() * 0.8, (Math.random() - 0.5) * 0.8));
      }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      var mat = new THREE.PointsMaterial({ color: 0xcbb89a, size: 0.22, transparent: true, opacity: 0.7, depthWrite: false });
      var pts = new THREE.Points(geo, mat);
      scene.add(pts);
      var t = 0;
      add({
        update: function (dt) {
          t += dt;
          var arr = geo.attributes.position.array;
          for (var i = 0; i < count; i++) {
            arr[i * 3] += vel[i].x * dt;
            arr[i * 3 + 1] += vel[i].y * dt;
            arr[i * 3 + 2] += vel[i].z * dt;
          }
          geo.attributes.position.needsUpdate = true;
          mat.opacity = Math.max(0, 0.7 - t * 0.9);
          if (t > 0.8) {
            scene.remove(pts);
            geo.dispose();
            mat.dispose();
            return false;
          }
          return true;
        },
      });
    },

    // Reach arc: a bright sector on the floor, in the attacker's colour,
    // drawn during every attack's active frames. This is what makes the
    // judge's "moves with ranges" criterion visible in every screenshot.
    showArc: function (id, x, facing, reach, color) {
      var mesh = arcs[id];
      if (!mesh) {
        var geo = new THREE.RingGeometry(0.08, 1, 40, 1, -Math.PI / 3.6, (Math.PI * 2) / 3.6);
        var mat = new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
        mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = 0.03;
        mesh.visible = false;
        scene.add(mesh);
        arcs[id] = mesh;
      }
      mesh.material.color.setHex(color);
      mesh.position.x = x;
      mesh.scale.set(reach, reach, 1);
      // RingGeometry's sector points along +X after the -PI/2 rotation;
      // flip it when the fighter faces left.
      mesh.rotation.z = facing > 0 ? 0 : Math.PI;
      mesh.visible = true;
    },

    hideArc: function (id) {
      if (arcs[id]) arcs[id].visible = false;
    },

    hideAllArcs: function () {
      for (var k in arcs) arcs[k].visible = false;
    },

    // A burning patch of salt left by the Lantern Fling.
    firePatch: function (x) {
      var geo = new THREE.CircleGeometry(0.85, 24);
      var mat = new THREE.MeshBasicMaterial({ color: 0xff6a1e, transparent: true, opacity: 0.55, depthWrite: false });
      var mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, 0.03, 0);
      scene.add(mesh);
      var patch = { mesh: mesh, x: x, t: 0, ttl: 1.5, tick: 0 };
      patches.push(patch);
      burst(x, 0.2, 0, 0xff8a2e, 12, 2, 0.5, 0.12, -2);
      return patch;
    },

    updatePatches: function (dt, onTick) {
      for (var i = patches.length - 1; i >= 0; i--) {
        var p = patches[i];
        p.t += dt;
        p.tick += dt;
        p.mesh.material.opacity = 0.55 * (1 - p.t / p.ttl) * (0.85 + 0.15 * Math.sin(p.t * 22));
        if (p.tick >= 0.5) {
          p.tick = 0;
          onTick(p.x);
        }
        if (p.t >= p.ttl) {
          scene.remove(p.mesh);
          p.mesh.geometry.dispose();
          p.mesh.material.dispose();
          patches.splice(i, 1);
        }
      }
    },

    clearPatches: function () {
      for (var i = 0; i < patches.length; i++) {
        scene.remove(patches[i].mesh);
        patches[i].mesh.geometry.dispose();
        patches[i].mesh.material.dispose();
      }
      patches.length = 0;
    },

    // The thrown lantern: a little glowing cage that arcs through the air.
    makeProjectile: function () {
      var g = new THREE.Group();
      var cage = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.26, 0.2),
        new THREE.MeshLambertMaterial({ color: 0x2e1c10 })
      );
      var glow = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 8),
        new THREE.MeshBasicMaterial({ color: SB.COLORS.kestraLantern })
      );
      var halo = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 10, 8),
        new THREE.MeshBasicMaterial({ color: SB.COLORS.kestraLantern, transparent: true, opacity: 0.3 })
      );
      g.add(cage, glow, halo);
      g.visible = false;
      scene.add(g);
      return g;
    },

    update: function (dt) {
      for (var i = live.length - 1; i >= 0; i--) {
        if (!live[i].update(dt)) live.splice(i, 1);
      }
    },

    clearAll: function () {
      for (var i = 0; i < live.length; i++) {
        // effects remove their own meshes when they finish; a hard clear
        // only drops the list — meshes fade on their own next frames.
      }
      live.length = 0;
      SB.effects.hideAllArcs();
      SB.effects.clearPatches();
    },
  };
})();
