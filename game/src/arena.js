// SALTBELL — arena.js
// One job: the Saltbell Flats stage — sky, sun, fog, salt ground, the bell
// gallows, mesas and the arena-edge cairns. Nothing here knows about fighters.
(function () {
  'use strict';

  var SB = window.SB;
  var THREE = window.THREE;

  // Canvas texture: cracked blue-grey salt crust in hexagon tiles.
  function saltTexture() {
    var c = document.createElement('canvas');
    c.width = 1024;
    c.height = 1024;
    var g = c.getContext('2d');
    g.fillStyle = '#8b98ab';
    g.fillRect(0, 0, 1024, 1024);
    var r = 46;
    var w = Math.sqrt(3) * r;
    for (var row = -1; row < 14; row++) {
      for (var col = -1; col < 14; col++) {
        var cx = col * w + (row % 2 ? w / 2 : 0);
        var cy = row * r * 1.5;
        var shade = 132 + Math.floor(Math.random() * 26);
        g.fillStyle = 'rgb(' + shade + ',' + (shade + 8) + ',' + (shade + 26) + ')';
        g.beginPath();
        for (var k = 0; k < 6; k++) {
          var a = (Math.PI / 3) * k + Math.PI / 6;
          var px = cx + r * 0.94 * Math.cos(a);
          var py = cy + r * 0.94 * Math.sin(a);
          if (k === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(52,64,84,0.55)';
        g.lineWidth = 3;
        g.stroke();
        // a crack or two across some tiles
        if (Math.random() < 0.35) {
          g.strokeStyle = 'rgba(40,50,68,0.5)';
          g.lineWidth = 1.5;
          g.beginPath();
          g.moveTo(cx - r * 0.5, cy);
          g.lineTo(cx, cy + r * 0.3);
          g.lineTo(cx + r * 0.45, cy - r * 0.2);
          g.stroke();
        }
      }
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    tex.anisotropy = 4;
    return tex;
  }

  // Canvas texture: dusk gradient, peach at the horizon to violet above.
  function skyTexture() {
    var c = document.createElement('canvas');
    c.width = 16;
    c.height = 512;
    var g = c.getContext('2d');
    var grad = g.createLinearGradient(0, 0, 0, 512);
    // Canvas y=0 is the zenith (v=1); y=256 is the horizon (v=0.5).
    // The peach band sits right at the horizon so the dusk reads.
    grad.addColorStop(0, '#3a2a66');
    grad.addColorStop(0.38, '#6a4a8a');
    grad.addColorStop(0.48, '#d97a5a');
    grad.addColorStop(0.54, '#f7b98a');
    grad.addColorStop(0.62, '#e8a878');
    grad.addColorStop(1, '#7a5a6a');
    g.fillStyle = grad;
    g.fillRect(0, 0, 16, 512);
    var tex = new THREE.CanvasTexture(c);
    return tex;
  }

  function lambert(color, opts) {
    var m = new THREE.MeshLambertMaterial({ color: color });
    if (opts) {
      if (opts.emissive !== undefined) m.emissive = new THREE.Color(opts.emissive);
      if (opts.emissiveIntensity !== undefined) m.emissiveIntensity = opts.emissiveIntensity;
      if (opts.transparent) {
        m.transparent = true;
        m.opacity = opts.opacity !== undefined ? opts.opacity : 1;
      }
    }
    return m;
  }

  function box(w, h, d, color, opts) {
    var mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lambert(color, opts));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  function cyl(rt, rb, h, color, opts, seg) {
    var mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 12), lambert(color, opts));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  // The huge bronze bell on its timber gallows, ~40 m back. It is the only
  // thing that moves in the background: it swings on parries and KOs.
  function buildBellGallows(scene) {
    var group = new THREE.Group();
    var timber = 0x6b4a2a;
    var postL = cyl(0.35, 0.45, 11, timber, null, 8);
    postL.position.set(-4.2, 5.5, 0);
    var postR = cyl(0.35, 0.45, 11, timber, null, 8);
    postR.position.set(4.2, 5.5, 0);
    var beam = cyl(0.4, 0.4, 10.4, timber, null, 8);
    beam.rotation.z = Math.PI / 2;
    beam.position.set(0, 10.6, 0);
    group.add(postL, postR, beam);
    // cross braces
    var brace = box(0.25, 6.4, 0.25, timber);
    brace.position.set(-2.1, 8.2, 0);
    brace.rotation.z = 0.5;
    var brace2 = box(0.25, 6.4, 0.25, timber);
    brace2.position.set(2.1, 8.2, 0);
    brace2.rotation.z = -0.5;
    group.add(brace, brace2);

    // The bell itself: a lathe profile, bronze, hanging from the beam.
    var pts = [];
    pts.push(new THREE.Vector2(0.01, 0));
    pts.push(new THREE.Vector2(1.5, 0));
    pts.push(new THREE.Vector2(1.85, 0.25));
    pts.push(new THREE.Vector2(1.7, 0.9));
    pts.push(new THREE.Vector2(1.25, 2.2));
    pts.push(new THREE.Vector2(0.85, 3.1));
    pts.push(new THREE.Vector2(0.5, 3.6));
    pts.push(new THREE.Vector2(0.28, 3.9));
    var bellGeo = new THREE.LatheGeometry(pts, 20);
    var bellMat = new THREE.MeshLambertMaterial({ color: 0xb08a3e, emissive: 0x1a1200 });
    var bell = new THREE.Mesh(bellGeo, bellMat);
    bell.castShadow = true;
    var pivot = new THREE.Group();
    pivot.position.set(0, 10.4, 0);
    bell.position.y = -4.1;
    var clapper = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), lambert(0x3a2c14));
    clapper.position.y = -4.35;
    var chain = cyl(0.06, 0.06, 0.6, 0x2e2110, null, 6);
    chain.position.y = -0.3;
    pivot.add(chain, bell, clapper);
    group.add(pivot);

    // Gold ripple ring that flashes around the bell when it rings.
    var ripple = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.09, 8, 40),
      new THREE.MeshBasicMaterial({ color: SB.COLORS.gold, transparent: true, opacity: 0 })
    );
    ripple.position.set(0, 6.4, 0.4);
    group.add(ripple);

    group.position.set(0, 0, -40);
    scene.add(group);
    return { group: group, pivot: pivot, bell: bell, ripple: ripple, swing: 0, swingVel: 0, rippleT: 0 };
  }

  function buildMesa(scene, x, z, w, h, d) {
    var mesa = new THREE.Group();
    var rock = 0x7a6a72;
    var base = box(w, h, d, rock);
    base.position.y = h / 2;
    var cap = box(w * 0.82, h * 0.22, d * 0.82, 0x8d7a80);
    cap.position.y = h + h * 0.1;
    mesa.add(base, cap);
    mesa.position.set(x, 0, z);
    scene.add(mesa);
    return mesa;
  }

  function buildCairn(scene, x) {
    var cairn = new THREE.Group();
    var s1 = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.5, 7), lambert(0x9aa7b8));
    s1.position.y = 0.75;
    s1.rotation.z = 0.22;
    var s2 = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.0, 7), lambert(0x8b98ab));
    s2.position.set(0.15, 1.75, 0.1);
    s2.rotation.z = -0.3;
    s1.castShadow = s2.castShadow = true;
    cairn.add(s1, s2);
    cairn.position.set(x, 0, -0.6);
    scene.add(cairn);
    return cairn;
  }

  SB.buildArena = function (scene, renderer) {
    // Sky dome: gradient texture, back side, fog does not touch it.
    var sky = new THREE.Mesh(
      new THREE.SphereGeometry(120, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false })
    );
    scene.add(sky);

    scene.fog = new THREE.Fog(SB.COLORS.fog, 25, 90);

    // Low sun, camera-left, warm rim light.
    var sun = new THREE.DirectionalLight(0xffd9a0, 1.25);
    sun.position.set(-18, 14, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -14;
    sun.shadow.camera.right = 14;
    sun.shadow.camera.top = 14;
    sun.shadow.camera.bottom = -14;
    sun.shadow.camera.far = 80;
    scene.add(sun);
    var hemi = new THREE.HemisphereLight(0x8a7ab8, 0x4a4458, 0.75);
    scene.add(hemi);

    // Salt ground.
    var ground = new THREE.Mesh(
      new THREE.PlaneGeometry(220, 220),
      new THREE.MeshLambertMaterial({ map: saltTexture() })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Arena bounds: two leaning salt cairns mark the invisible walls.
    buildCairn(scene, -SB.ARENA_HALF - 0.4);
    buildCairn(scene, SB.ARENA_HALF + 0.4);

    // Backdrop mesas, softened by fog.
    buildMesa(scene, -26, -46, 16, 13, 10);
    buildMesa(scene, 26, -48, 19, 16, 11);
    buildMesa(scene, -38, -30, 10, 8, 8);
    buildMesa(scene, 38, -32, 11, 9, 8);

    var bell = buildBellGallows(scene);

    // A faint centre line of darker salt, so the middle of the stage reads.
    var line = new THREE.Mesh(
      new THREE.PlaneGeometry(0.18, 9),
      new THREE.MeshBasicMaterial({ color: 0x5a6678, transparent: true, opacity: 0.35 })
    );
    line.rotation.x = -Math.PI / 2;
    line.position.set(0, 0.01, 0);
    scene.add(line);

    return { bell: bell, sun: sun };
  };

  // Bell physics: a damped pendulum. ring() gives it a push; update() swings it.
  SB.bellRing = function (bell, big) {
    bell.swingVel += big ? 0.9 : 0.55;
    bell.rippleT = 1;
  };

  SB.bellUpdate = function (bell, dt) {
    var accel = -0.9 * Math.sin(bell.swing) - 0.25 * bell.swingVel;
    bell.swingVel += accel * dt;
    bell.swing += bell.swingVel * dt;
    bell.pivot.rotation.z = bell.swing * 0.35;
    if (bell.rippleT > 0) {
      bell.rippleT = Math.max(0, bell.rippleT - dt * 0.8);
      var s = 1 + (1 - bell.rippleT) * 2.2;
      bell.ripple.scale.set(s, s, s);
      bell.ripple.material.opacity = bell.rippleT * 0.9;
    } else {
      bell.ripple.material.opacity = 0;
    }
  };
})();
