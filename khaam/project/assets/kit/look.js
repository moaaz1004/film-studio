/* look.js — a semi-realistic WWI world layer on top of the khaam-stickman kit.
 * Keeps the kit's API (World.init / place / anchor / prop / setTime / follow / sun) and adds:
 *   places: trench, field, city, sky, blank
 *   props:  bomber, searchlight, sandbag, wire, facade, glow, moon, craters, tent
 * Flat 2D characters from people.js still stand inside it (the reference look).
 */
(function () {
  "use strict";
  const T = window.THREE;
  const W = window.World;
  const orig = { place: W.place.bind(W), anchor: W.anchor.bind(W), prop: W.prop.bind(W), init: W.init.bind(W), setTime: W.setTime.bind(W) };

  // ---------- procedural textures ----------
  function cv(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  const cache = {};
  function tex(key, make, rx, ry) {
    if (cache[key]) return cache[key];
    const c = make();
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(rx || 1, ry || 1);
    t.anisotropy = 4;
    cache[key] = t;
    return t;
  }
  function noiseFill(c, base, amp, n) {
    const x = c.getContext("2d");
    x.fillStyle = base; x.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < (n || 9000); i++) {
      const g = (Math.random() - 0.5) * amp;
      x.fillStyle = "rgba(" + (128 + g) + "," + (120 + g) + "," + (110 + g) + ",0.30)";
      const s = 1 + Math.random() * 3;
      x.fillRect(Math.random() * c.width, Math.random() * c.height, s, s);
    }
  }
  function dirtTex() {
    return tex("dirt", () => {
      const c = cv(512, 512); noiseFill(c, "#6b5a44", 90, 14000);
      const x = c.getContext("2d");
      for (let i = 0; i < 40; i++) { // puddles and stones
        x.beginPath(); x.ellipse(Math.random() * 512, Math.random() * 512, 8 + Math.random() * 40, 5 + Math.random() * 22, Math.random() * 3, 0, 7);
        x.fillStyle = "rgba(60,52,40," + (0.10 + Math.random() * 0.18) + ")"; x.fill();
      }
      return c;
    }, 12, 12);
  }
  function mudTex() {
    return tex("mud", () => { const c = cv(512, 512); noiseFill(c, "#4a3d2d", 70, 12000); return c; }, 8, 8);
  }
  function woodTex() {
    return tex("wood", () => {
      const c = cv(256, 256); const x = c.getContext("2d");
      x.fillStyle = "#6b4a2c"; x.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 60; i++) { x.strokeStyle = "rgba(40,26,14," + (0.05 + Math.random() * 0.25) + ")"; x.lineWidth = 1 + Math.random() * 2; x.beginPath(); const y = Math.random() * 256; x.moveTo(0, y); x.bezierCurveTo(80, y + (Math.random() - 0.5) * 10, 160, y + (Math.random() - 0.5) * 10, 256, y); x.stroke(); }
      return c;
    }, 3, 1);
  }
  function stoneTex() {
    return tex("stone", () => { const c = cv(512, 512); noiseFill(c, "#8b8579", 60, 9000); return c; }, 6, 6);
  }
  function burlapTex() {
    return tex("burlap", () => {
      const c = cv(128, 128); const x = c.getContext("2d");
      x.fillStyle = "#8c7b5c"; x.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 128; i += 4) { x.fillStyle = "rgba(60,50,34,0.18)"; x.fillRect(i, 0, 2, 128); x.fillRect(0, i, 128, 2); }
      return c;
    }, 2, 2);
  }
  // a fake-Paris facade: painted canvas with dark windows and a roof line
  function facadeTex(opts) {
    const key = "facade" + (opts.lit ? "L" : "D") + (opts.cols || 4) + (opts.rows || 3);
    return tex(key, () => {
      const c = cv(512, 512), x = c.getContext("2d");
      x.fillStyle = opts.bg || "#b9ae9a"; x.fillRect(0, 0, 512, 512);
      // grime
      for (let i = 0; i < 300; i++) { x.fillStyle = "rgba(90,84,70," + Math.random() * 0.10 + ")"; x.fillRect(Math.random() * 512, Math.random() * 512, 30, 6); }
      const cols = opts.cols || 4, rows = opts.rows || 3;
      const ww = 512 / cols, wh = 512 / (rows + 0.6);
      for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
        const px = k * ww + ww * 0.22, py = 60 + r * wh, pw = ww * 0.56, ph = wh * 0.62;
        x.fillStyle = opts.lit && Math.random() < 0.55 ? "#ffd98a" : "#2b2b2f";
        x.fillRect(px, py, pw, ph);
        x.strokeStyle = "rgba(30,28,26,0.5)"; x.lineWidth = 3; x.strokeRect(px, py, pw, ph);
      }
      x.fillStyle = "rgba(40,38,36,0.55)"; x.fillRect(0, 0, 512, 46);
      return c;
    }, 1, 1);
  }
  function skyTex(night) {
    return tex("sky" + (night ? "n" : "d"), () => {
      const c = cv(64, 512), x = c.getContext("2d");
      const g = x.createLinearGradient(0, 0, 0, 512);
      if (night) { g.addColorStop(0, "#0d1730"); g.addColorStop(0.55, "#1b2a4a"); g.addColorStop(0.82, "#2d3d5e"); g.addColorStop(1, "#4a4a58"); }
      else { g.addColorStop(0, "#5f7fa8"); g.addColorStop(0.6, "#9fb4c6"); g.addColorStop(1, "#c9c2b2"); }
      x.fillStyle = g; x.fillRect(0, 0, 64, 512);
      return c;
    }, 1, 1);
  }

  let vseed = 1;
  function jitter(hex, k) {
    const c = new T.Color(hex);
    const f = 1 + (((Math.sin(vseed++ * 12.9898) * 43758.5453) % 1) - 0.5) * (k || 0.12);
    c.r = Math.min(1, c.r * f); c.g = Math.min(1, c.g * f); c.b = Math.min(1, c.b * f);
    return c;
  }
  const mat = (color, map, rough, metal) => new T.MeshStandardMaterial({
    color: jitter(color || 0xffffff, 0.10), map: map || null,
    bumpMap: map || null, bumpScale: map ? 0.035 : 0,
    roughness: rough == null ? 0.92 : rough, metalness: metal == null ? 0.03 : metal,
  });
  const box = (w, h, d, m, p) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); if (p) o.position.set(p[0], p[1], p[2]); o.castShadow = true; o.receiveShadow = true; return o; };
  const cyl = (r1, r2, h, m, p, seg) => { const o = new T.Mesh(new T.CylinderGeometry(r1, r2, h, seg || 14), m); if (p) o.position.set(p[0], p[1], p[2]); o.castShadow = true; o.receiveShadow = true; return o; };

  function ground(size, map) {
    const g = new T.PlaneGeometry(size, size, 60, 60);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      pos.setZ(i, Math.sin(x * 0.7) * 0.06 + Math.cos(y * 0.9) * 0.05 + (Math.random() - 0.5) * 0.03);
    }
    g.computeVertexNormals();
    const m = new T.Mesh(g, mat(0xffffff, map, 0.98));
    m.rotation.x = -Math.PI / 2;
    m.receiveShadow = true;
    return m;
  }

  // ---------- places ----------
  const mine = {};   // name -> { group, anchors }

  function register(name, build) {
    if (!mine[name]) {
      const g = new T.Group();
      const anchors = build(g) || {};
      mine[name] = { group: g, anchors };
    }
    return mine[name].group;
  }

  function sandbagWall(n, x, z, along) {
    const g = new T.Group(), m = mat(0xb7a583, burlapTex(), 0.95);
    for (let i = 0; i < n; i++) {
      const row = i % 2, k = Math.floor(i / 2);
      const s = new T.Mesh(new T.SphereGeometry(0.15 + (i % 3) * 0.03, 10, 7), m);
      s.scale.set(1.35 + (i % 4) * 0.12, 0.7 + (i % 2) * 0.1, 1);
      s.position.set(along === "z" ? x + (row ? 0.12 : -0.12) : x + k * 0.52 - (n / 4) * 0.52,
        0.14 + row * 0.2,
        along === "z" ? z + k * 0.52 - (n / 4) * 0.52 : z + (row ? 0.12 : -0.12));
      s.castShadow = s.receiveShadow = true;
      g.add(s);
    }
    return g;
  }

  function trenchPlace(g) {
    const wallM = mat(0x6b5a44, dirtTex(), 0.98), floorM = mat(0x6b4a2c, woodTex(), 0.9);
    // the ground is only outside the trench: two lips, so the cut is open
    for (const side of [-1, 1]) {
      const lip = new T.Mesh(new T.PlaneGeometry(30, 40, 1, 1), mat(0xffffff, mudTex(), 0.98));
      lip.rotation.x = -Math.PI / 2;
      lip.position.set(side * 17.5, 2.35, 0);
      lip.receiveShadow = true; g.add(lip);
    }
    // trench walls and plank floor
    for (const side of [-1, 1]) g.add(box(0.7, 2.4, 30, wallM, [side * 2.35, 1.2, 0]));
    g.add(box(4.0, 0.2, 30, floorM, [0, -0.1, 0]));
    for (let i = -14; i <= 14; i++) g.add(box(3.8, 0.06, 0.44, floorM, [0, 0.02, i]));
    // sandbag parapets on both lips
    for (let z = -13; z <= 13; z += 1.05) { const sb1 = sandbagWall(6, -2.75, z, "z"); sb1.position.y = 2.3; g.add(sb1); const sb2 = sandbagWall(6, 2.75, z, "z"); sb2.position.y = 2.3; g.add(sb2); }
    // posts and wire on the far lip
    for (let z = -13; z <= 13; z += 2.4) {
      g.add(cyl(0.06, 0.06, 1.6, mat(0x3a2a1c, woodTex()), [-4.0, 3.0, z], 8));
      for (let k = 0; k < 3; k++) { const w2 = cyl(0.012, 0.012, 2.4, mat(0x8a8a86, null, 0.5), [-4.0, 2.9 + k * 0.32, z + 1.2], 6); w2.rotation.x = Math.PI / 2; g.add(w2); }
    }
    // craters on the far ground
    const cr = mat(0x3b3226, mudTex(), 1);
    for (let i = 0; i < 16; i++) {
      const r = 1.0 + Math.random() * 2.6;
      const c = new T.Mesh(new T.CylinderGeometry(r, r * 0.7, 0.5, 16, 1, true), cr);
      c.position.set(-10 - Math.random() * 8, 2.2, -16 + Math.random() * 32);
      c.rotation.y = Math.random() * 3; c.receiveShadow = true; g.add(c);
    }
    return { center: { x: 0, z: 0, y: 0 }, floor: { x: 0, z: 0, y: 0 }, lip: { x: 2.4, z: 0, y: 2.3 }, far: { x: -4.2, z: 4, y: 3.2 }, wall: { x: 2.1, z: 0, y: 1.2 }, wide: { x: 0, z: 6, y: 1.0 } };
  }

  function fieldPlace(g) {
    const gm = ground(80, dirtTex()); g.add(gm);
    // distant tree line
    const tm = mat(0x2a2b1e, null, 1);
    for (let i = 0; i < 40; i++) {
      const t = new T.Mesh(new T.SphereGeometry(1.2 + Math.random() * 2.2, 8, 6), tm);
      t.position.set(-38 + i * 1.9, 1.2, -26 + Math.random() * 4); t.scale.y = 1.6; t.castShadow = true; g.add(t);
    }
    // a river band (the Seine)
    const river = new T.Mesh(new T.PlaneGeometry(70, 9), new T.MeshStandardMaterial({ color: 0x2c3a44, roughness: 0.15, metalness: 0.5 }));
    river.rotation.x = -Math.PI / 2; river.position.set(0, 0.02, 14); g.add(river);
    return { center: { x: 0, z: 0, y: 0 }, site: { x: 0, z: 2, y: 0 }, river: { x: 0, z: 13, y: 0 }, skyline: { x: 0, z: -24, y: 0 }, far: { x: 12, z: -6, y: 0 } };
  }

  function cityPlace(g) {
    const street = new T.Mesh(new T.PlaneGeometry(26, 90, 1, 1), mat(0x8d8579, stoneTex(), 0.82, 0.08));
    street.rotation.x = -Math.PI / 2; street.receiveShadow = true; g.add(street);
    // two rows of painted canvas facades, set well back from the street
    for (const side of [-1, 1]) {
      for (let i = 0; i < 9; i++) {
        const w = 7 + (i % 3) * 1.6, h = 9 + (i % 4) * 1.8;
        const m = new T.MeshStandardMaterial({ color: 0xffffff, map: facadeTex({ lit: true, cols: 5, rows: 5 }), emissive: 0x3a342a, emissiveIntensity: 1.8, roughness: 0.95 });
        const f = new T.Mesh(new T.BoxGeometry(0.5, h, w), m);
        f.position.set(side * 11, h / 2, -30 + i * 7.6);
        f.castShadow = f.receiveShadow = true; g.add(f);
        g.add(box(1.4, 0.6, w + 0.6, mat(0x33333a, stoneTex(), 0.9), [side * 11, h + 0.25, -30 + i * 7.6]));
      }
      // pavement
      g.add(box(3.2, 0.18, 90, mat(0x8f8a80, stoneTex(), 0.95), [side * 9.2, 0.09, 0]));
      // window frames and a roof rail: the details that make the block read as built, not painted
      for (let i = 0; i < 9; i++) {
        const zc = -30 + i * 7.6;
        for (let f = 0; f < 4; f++) {
          const y = 1.6 + f * 2.1;
          g.add(box(0.10, 0.10, 2.6, mat(0x6a6358, stoneTex(), 0.9), [side * 10.7, y, zc]));
        }
        g.add(box(0.08, 0.9, 7.0, mat(0x2b2b30, null, 0.7, 0.6), [side * 10.7, 10.6, zc]));
      }
      // lamps
      for (let z = -26; z <= 26; z += 9) {
        g.add(cyl(0.07, 0.09, 4.6, mat(0x24242a, null, 0.6), [side * 8.2, 2.3, z], 8));
        const bulb = new T.Mesh(new T.SphereGeometry(0.24, 10, 8), new T.MeshStandardMaterial({ color: 0xffd98a, emissive: 0xffcf6a, emissiveIntensity: 4.5, roughness: 0.4 }));
        bulb.position.set(side * 8.2, 4.75, z); g.add(bulb);
      }
    }
    // foreground layer: things between the camera and the action, so a truck move shows parallax
    const fg = new T.Group();
    fg.add(cyl(0.09, 0.11, 5.2, mat(0x24242a, null, 0.55, 0.5), [-3.4, 2.6, 6.2], 10));
    const lampHead = new T.Mesh(new T.SphereGeometry(0.26, 10, 8), new T.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffcf6a, emissiveIntensity: 5, roughness: 0.35 }));
    lampHead.position.set(-3.4, 5.3, 6.2); fg.add(lampHead);
    for (let i = 0; i < 7; i++) fg.add(box(0.16 + Math.random() * 0.24, 0.08 + Math.random() * 0.14, 0.16 + Math.random() * 0.2, mat(0x6b6157, stoneTex(), 0.95), [(i % 2 ? -1 : 1) * (2.2 + Math.random() * 2.0), 0.06, 5.2 + Math.random() * 1.4]));
    for (let i = 0; i < 3; i++) { const w = cyl(0.012, 0.012, 6.5, mat(0x8a8a86, null, 0.45, 0.7), [-2.8, 1.6 + i * 0.3, 5.0], 6); w.rotation.z = Math.PI / 2; fg.add(w); }
    g.add(fg);
    // a flag on a pole at the far end of the street
    const pole = cyl(0.05, 0.05, 7.5, mat(0x2a2a30, null, 0.6, 0.5), [-8.4, 3.75, -14], 8); g.add(pole);
    const flag = new T.Mesh(new T.PlaneGeometry(2.4, 1.5, 12, 6), new T.MeshStandardMaterial({ color: 0x9c2b2b, roughness: 0.95, side: T.DoubleSide }));
    flag.position.set(-7.2, 6.6, -14); flag.name = "flag"; g.add(flag);
    myProps.push({ g: flag, type: "flag", phase: 0 });
    return { center: { x: 0, z: 0, y: 0 }, street: { x: 0, z: 4, y: 0 }, roof: { x: -11, z: -6, y: 11 }, boulevard: { x: 0, z: -14, y: 0 }, far: { x: 0, z: -26, y: 0 }, front: { x: 0, z: 5.5, y: 0 } };
  }

  function skyPlace(g) {
    // an empty dark sky with stars and a moon; the ground is far below (out of frame)
    const stars = new T.BufferGeometry(), n = 900, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const r = 60 + Math.random() * 40, a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI * 0.5; pos[i * 3] = Math.cos(a) * Math.cos(b) * r; pos[i * 3 + 1] = Math.sin(b) * r + 6; pos[i * 3 + 2] = Math.sin(a) * Math.cos(b) * r; }
    stars.setAttribute("position", new T.BufferAttribute(pos, 3));
    const st = new T.Points(stars, new T.PointsMaterial({ color: 0xdfe6ff, size: 0.42, sizeAttenuation: true, transparent: true, opacity: 0.9 }));
    g.add(st);
    const moon = new T.Mesh(new T.SphereGeometry(3.2, 24, 18), new T.MeshStandardMaterial({ color: 0xf2f0e4, emissive: 0xd8d6c8, emissiveIntensity: 0.9, roughness: 1 }));
    moon.position.set(-16, 22, -34); g.add(moon);
    return { center: { x: 0, z: 0, y: 6 }, high: { x: 0, z: 0, y: 14 }, moon: { x: -16, z: -34, y: 22 } };
  }

  function blankPlace(g) { return { center: { x: 0, z: 0, y: 0 } }; }

  const PLACES = { trench: trenchPlace, field: fieldPlace, city: cityPlace, sky: skyPlace, blank: blankPlace };

  W.place = function (name) {
    if (PLACES[name]) {
      const g = register(name, PLACES[name]);
      if (scene) {
        if (!g.parent) scene.add(g);
        for (const k of Object.keys(mine)) mine[k].group.visible = (k === name);
      }
      // hide the kit's own places
      for (const n of origNames) { try { const p = orig.place(n); if (p) p.visible = false; } catch (e) { } }
      return g;
    }
    return orig.place(name);
  };
  W.anchor = function (place, name) {
    if (mine[place]) { const a = mine[place].anchors[name]; return a ? { x: a.x, z: a.z, y: a.y || 0 } : null; }
    return orig.anchor(place, name);
  };

  // ---------- props ----------
  function bomber(o) {
    o = o || {};
    const g = new T.Group(), m = mat(o.color || 0x555a66, null, 0.75), wing = mat(0x6b7180, null, 0.8);
    g.add(cyl(0.28, 0.16, 2.6, m, [0, 0, 0], 12));                      // fuselage
    const w1 = box(7.2, 0.12, 1.1, wing, [0, 0.35, 0]); g.add(w1);      // upper wing
    const w2 = box(6.2, 0.1, 0.95, wing, [0, -0.3, 0.1]); g.add(w2);    // lower wing
    for (const s of [-1, 1]) { g.add(box(0.12, 0.7, 0.12, m, [s * 2.2, 0.02, 0])); g.add(box(0.1, 0.6, 0.1, m, [s * 1.1, 0.02, 0])); }
    g.add(box(2.6, 0.1, 0.8, wing, [0, 0.05, -1.5]));                    // tail
    const eng = cyl(0.22, 0.22, 0.5, mat(0x14141a, null, 0.6), [0, 0.1, 1.15], 10); eng.rotation.x = Math.PI / 2; g.add(eng);
    const prop = new T.Mesh(new T.PlaneGeometry(1.5, 0.14), new T.MeshStandardMaterial({ color: 0x1a1a1a, transparent: true, opacity: 0.55, side: T.DoubleSide }));
    prop.position.set(0, 0.1, 1.45); g.add(prop); g.userData.prop = prop;
    const lamp = new T.Mesh(new T.SphereGeometry(0.08, 8, 6), new T.MeshStandardMaterial({ color: 0xff6a4a, emissive: 0xff4a2a, emissiveIntensity: 3 }));
    lamp.position.set(0, -0.1, -2.1); g.add(lamp);
    if (o.scale) g.scale.setScalar(o.scale);
    return g;
  }
  function searchlight(o) {
    o = o || {};
    const g = new T.Group();
    g.add(cyl(0.35, 0.5, 1.2, mat(0x2b2b30, null, 0.7), [0, 0.6, 0], 12));
    const head = cyl(0.42, 0.42, 0.6, mat(0x1f1f24, null, 0.6), [0, 1.35, 0], 12); g.add(head);
    const beam = new T.Mesh(new T.ConeGeometry(o.r || 2.4, o.len || 26, 20, 1, true),
      new T.MeshBasicMaterial({ color: 0xcfe4ff, transparent: true, opacity: o.op || 0.10, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }));
    beam.position.set(0, 1.35 + (o.len || 26) / 2 - 0.4, 0);
    beam.rotation.z = o.tilt != null ? o.tilt : 0.25;
    g.add(beam);
    const lens = new T.Mesh(new T.CircleGeometry(0.36, 16), new T.MeshBasicMaterial({ color: 0xffffff }));
    lens.position.set(0, 1.7, 0); lens.rotation.x = -Math.PI / 2; g.add(lens);
    return g;
  }
  function facade(o) {
    o = o || {};
    const g = new T.Group();
    const m = new T.MeshStandardMaterial({ color: 0xffffff, map: facadeTex({ lit: o.lit !== false, cols: o.cols || 4, rows: o.rows || 3, bg: o.bg }), emissive: 0x3a342a, emissiveIntensity: 1.8, roughness: 0.95 });
    const panel = new T.Mesh(new T.BoxGeometry(o.w || 6, o.h || 7, 0.25), m);
    panel.position.y = (o.h || 7) / 2; panel.castShadow = panel.receiveShadow = true; g.add(panel);
    // wooden frame behind the canvas
    const wm = mat(0x5b4028, woodTex(), 0.9);
    for (const s of [-1, 1]) g.add(box(0.14, (o.h || 7), 0.14, wm, [s * ((o.w || 6) / 2 - 0.1), (o.h || 7) / 2, -0.2]));
    g.add(box((o.w || 6), 0.14, 0.14, wm, [0, (o.h || 7) - 0.1, -0.2]));
    return g;
  }
  function glow(o) {
    o = o || {};
    const g = new T.Group();
    const s = new T.Mesh(new T.SphereGeometry(o.r || 0.18, 10, 8), new T.MeshStandardMaterial({ color: o.color || 0xffd98a, emissive: o.color || 0xffd98a, emissiveIntensity: o.ei || 3, roughness: 0.4 }));
    g.add(s);
    return g;
  }
  function sandbag(o) {
    o = o || {};
    const m = mat(0xb7a583, burlapTex(), 0.95), g = new T.Group();
    const n = o.n || 3;
    for (let i = 0; i < n; i++) {
      const s = new T.Mesh(new T.SphereGeometry(0.2, 10, 7), m);
      s.scale.set(1.5, 0.75, 1); s.position.set((i % 2) * 0.12 - 0.06, 0.14 + Math.floor(i / 2) * 0.2, 0);
      s.castShadow = s.receiveShadow = true; g.add(s);
    }
    return g;
  }
  function wire(o) {
    o = o || {};
    const g = new T.Group(), m = mat(0x7d7d78, null, 0.55);
    const n = o.n || 4;
    for (let i = 0; i < n; i++) {
      g.add(cyl(0.05, 0.05, 1.4, mat(0x3a2a1c, woodTex()), [i * 1.6, 0.7, 0], 8));
      for (let k = 0; k < 3; k++) {
        const w = cyl(0.01, 0.01, 1.7, m, [i * 1.6 + 0.8, 0.5 + k * 0.3, 0], 6);
        w.rotation.z = Math.PI / 2; g.add(w);
      }
    }
    return g;
  }
  function puffTex() {
    return tex("puff", () => {
      const c = cv(128, 128), x = c.getContext("2d");
      const g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
      g.addColorStop(0, "rgba(255,255,255,0.95)");
      g.addColorStop(0.45, "rgba(210,210,215,0.55)");
      g.addColorStop(1, "rgba(180,180,190,0)");
      x.fillStyle = g; x.fillRect(0, 0, 128, 128);
      return c;
    }, 1, 1);
  }
  function smoke(o) {
    o = o || {};
    const g = new T.Group(), n = o.n || 7, t0 = puffTex();
    for (let i = 0; i < n; i++) {
      const m = new T.SpriteMaterial({ map: t0, transparent: true, opacity: 0.34, depthWrite: false, color: o.color || 0x9aa0aa });
      const sp = new T.Sprite(m);
      const k = i / n;
      sp.position.set((Math.random() - 0.5) * 2.2, k * 2.4 + Math.random() * 0.5, (Math.random() - 0.5) * 2.2);
      sp.scale.setScalar(1.6 + k * 2.2);
      g.add(sp);
    }
    return g;
  }
  function flak(o) {
    o = o || {};
    const g = new T.Group(), t0 = puffTex();
    for (let i = 0; i < (o.n || 4); i++) {
      const m = new T.SpriteMaterial({ map: t0, transparent: true, opacity: 0.9, depthWrite: false, color: 0xfff3d0 });
      const sp = new T.Sprite(m);
      sp.position.set((Math.random() - 0.5) * (o.spread || 14), (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 8);
      sp.scale.setScalar(0.6);
      g.add(sp);
    }
    return g;
  }
  const PROPS = { bomber, searchlight, facade, glow, sandbag, wire, smoke, flak };

  W.prop = function (type, o) {
    if (PROPS[type]) {
      const g = PROPS[type](o);
      if (g) { g.userData.type = type; if (type !== "facade") myProps.push({ g, type, phase: Math.random() * 6.28 }); }
      return g;
    }
    return orig.prop(type, o);
  };

  // ---------- scene dressing: fog + sky ----------
  let scene = null, skyDome = null, hemi = null, moonLight = null;
  const origNames = ["street", "workshop", "room", "souq", "desert", "sea", "classroom", "house", "shop"];
  W.init = function (sc) {
    scene = sc;
    orig.init(sc);
    sc.fog = new T.FogExp2(0x0a0f1a, 0.014);
    hemi = new T.HemisphereLight(0xc3d4f0, 0x6a5c46, 2.9);
    sc.add(hemi);
    const dome = new T.Mesh(new T.SphereGeometry(120, 24, 16), new T.MeshBasicMaterial({ map: skyTex(true), side: T.BackSide, depthWrite: false }));
    dome.position.y = 20; skyDome = dome; sc.add(dome);
    if (sc.userData && sc.userData.renderer) {}
    const moon = new T.DirectionalLight(0xdae6ff, 3.2);
    moon.position.set(-24, 30, -18); moon.castShadow = true;
    moon.shadow.mapSize.set(1024, 1024);
    moon.shadow.camera.left = -18; moon.shadow.camera.right = 18; moon.shadow.camera.top = 18; moon.shadow.camera.bottom = -18;
    moon.shadow.camera.far = 120;
    sc.add(moon); moonLight = moon;
    sc.add(new T.AmbientLight(0x5a6480, 1.35));
    // three-point: a warm key from camera-left, a cool fill from camera-right, a rim from behind
    const key = new T.DirectionalLight(0xffd7a3, 1.5); key.position.set(9, 11, 7); sc.add(key);
    const fill = new T.DirectionalLight(0x9fc4ff, 0.85); fill.position.set(-10, 6, 5); sc.add(fill);
    const rim = new T.DirectionalLight(0xffe9c4, 2.0); rim.position.set(-4, 8, -14); sc.add(rim);
    if (window.Engine && window.Engine.renderer) {
      const r = window.Engine.renderer;
      r.shadowMap.enabled = true;
      if (T.PCFSoftShadowMap != null) r.shadowMap.type = T.PCFSoftShadowMap;
    }
  };
  W.setTime = function (name, mix, next) {
    const tm = orig.setTime(name, mix, next);
    if (window.Engine && window.Engine.renderer) window.Engine.renderer.toneMappingExposure = 1.45;
    const night = name === "night" || name === "dawn" || name === "sunset";
    if (skyDome) { skyDome.material.map = skyTex(night); skyDome.material.needsUpdate = true; }
    if (scene && scene.fog) scene.fog.color.set(night ? 0x0b1220 : 0x9aa3a8);
    if (hemi) { hemi.intensity = night ? 2.9 : 0.8; hemi.color.set(night ? 0xc3d4f0 : 0xaabbcc); }
    if (moonLight) moonLight.intensity = night ? 3.2 : 0.35;
    return tm;
  };
  // ---------- motion: everything moves on the film's clock ----------
  const myProps = [];           // { g, type, base, phase }
  W.tick = function (t) {
    for (let i = 0; i < myProps.length; i++) {
      const p = myProps[i], g = p.g;
      if (!g.parent || !g.visible) continue;
      if (!p.base) p.base = { x: g.position.x, y: g.position.y, z: g.position.z };
      if (p.type === "bomber") {
        const s = ((t * 0.30 + p.phase) % 1);
        g.position.x = p.base.x + (s - 0.5) * 5;
        g.position.z = p.base.z - Math.abs(Math.sin(s * Math.PI)) * 3;
        g.position.y = p.base.y + Math.sin(t * 0.9 + p.phase * 6) * 0.3;
        g.rotation.z = Math.sin(t * 0.7 + p.phase * 4) * 0.07;
        g.rotation.y = 0.30 + Math.sin(t * 0.45 + p.phase * 3) * 0.06;
        if (g.userData.prop) g.userData.prop.rotation.z = t * 26;
      } else if (p.type === "glow") {
        const k = 1 + 0.35 * Math.sin(t * 7.3 + p.phase * 9) + 0.15 * Math.sin(t * 17.1 + p.phase * 3);
        g.children.forEach((c) => { if (c.material && c.material.emissiveIntensity != null) c.material.emissiveIntensity = 3.2 * k; });
      } else if (p.type === "searchlight") {
        const beam = g.children[2];
        if (beam) { beam.rotation.z = (p.base.tilt || 0.3) + Math.sin(t * 0.8 + p.phase) * 0.22; beam.rotation.x = Math.cos(t * 0.6 + p.phase) * 0.12; }
      } else if (p.type === "smoke") {
        g.children.forEach((sp, i) => {
          const k = ((t * 0.18 + i / g.children.length) % 1);
          sp.position.y = k * 5.0;
          sp.scale.setScalar(1.4 + k * 3.4);
          sp.material.opacity = 0.42 * (1 - k) * (0.6 + 0.4 * Math.sin(t * 2 + i));
        });
      } else if (p.type === "flak") {
        g.children.forEach((sp, i) => {
          const k = ((t * 0.55 + i * 0.37) % 1);
          const pop = Math.max(0, 1 - Math.abs(k - 0.15) * 6);
          sp.scale.setScalar(0.5 + pop * 2.6);
          sp.material.opacity = pop * 0.85;
        });
      } else if (p.type === "flag") {
        const pos = g.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          pos.setZ(i, Math.sin(x * 2.2 + t * 4.2) * 0.18 * (x + 1.2) * 0.25);
        }
        pos.needsUpdate = true; g.geometry.computeVertexNormals();
      } else if (p.type === "wire") {
        g.rotation.y = Math.sin(t * 0.4 + p.phase) * 0.02;
      }
    }
  };
  W.realPlaces = Object.keys(PLACES);
})();
