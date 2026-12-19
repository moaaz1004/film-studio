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
    const river = new T.Mesh(new T.PlaneGeometry(70, 9, 20, 6), new T.MeshStandardMaterial({ color: 0x2c3a44, roughness: 0.15, metalness: 0.5 }));
    river.rotation.x = -Math.PI / 2; river.position.set(0, 0.02, 14); g.add(river);
    myProps.push({ g: river, type: "sea", phase: 0.4 });
    // a low ridge and scattered stones: a horizon, so the field is not a flat sheet
    const hillM = mat(0x5d6247, dirtTex(), 0.98);
    for (let i = 0; i < 7; i++) {
      const h = new T.Mesh(new T.SphereGeometry(6 + Math.random() * 7, 10, 8), hillM);
      h.scale.set(1.7, 0.30 + Math.random() * 0.15, 1);
      h.position.set(-34 + i * 12, -0.6, 30 + Math.random() * 8);
      h.receiveShadow = true; g.add(h);
    }
    const stoneM = mat(0x8a8071, stoneTex(), 0.95);
    for (let i = 0; i < 14; i++) {
      const st = new T.Mesh(new T.SphereGeometry(0.3 + Math.random() * 0.9, 8, 6), stoneM);
      st.scale.set(1.3, 0.6, 1.0);
      st.position.set(-16 + Math.random() * 32, 0.1, -8 + Math.random() * 22);
      st.castShadow = st.receiveShadow = true; g.add(st);
    }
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


  // ---------- places for the "what if" film ----------
  function tileTex() {
    return tex("tile", () => {
      const c = cv(256, 256), x = c.getContext("2d");
      x.fillStyle = "#d8d3c6"; x.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
        x.fillStyle = (i + j) % 2 ? "rgba(180,175,160,0.35)" : "rgba(235,232,224,0.35)";
        x.fillRect(i * 32, j * 32, 32, 32);
      }
      for (let i = 0; i < 400; i++) { x.fillStyle = "rgba(60,55,45," + Math.random() * 0.18 + ")"; x.fillRect(Math.random() * 256, Math.random() * 256, 3, 2); }
      return c;
    }, 4, 8);
  }
  function grassTex() {
    return tex("grass", () => {
      const c = cv(256, 256), x = c.getContext("2d");
      x.fillStyle = "#3f5a2a"; x.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 6000; i++) {
        const g = 40 + Math.random() * 90;
        x.strokeStyle = "rgba(" + (30 + Math.random() * 40) + "," + g + "," + (20 + Math.random() * 30) + ",0.7)";
        x.lineWidth = 1; const px = Math.random() * 256, py = Math.random() * 256;
        x.beginPath(); x.moveTo(px, py); x.lineTo(px + (Math.random() - 0.5) * 4, py - 3 - Math.random() * 5); x.stroke();
      }
      return c;
    }, 8, 8);
  }
  function rockTex() {
    return tex("rock", () => {
      const c = cv(256, 256); noiseFill(c, "#9a8d78", 80, 9000);
      const x = c.getContext("2d");
      for (let i = 0; i < 22; i++) { x.strokeStyle = "rgba(70,60,48,0.25)"; x.lineWidth = 1 + Math.random() * 2; x.beginPath(); x.moveTo(0, Math.random() * 256); x.bezierCurveTo(80, Math.random() * 256, 170, Math.random() * 256, 256, Math.random() * 256); x.stroke(); }
      return c;
    }, 3, 3);
  }

  function tunnelPlace(g) {
    const tm = mat(0xd8d3c6, tileTex(), 0.75, 0.05), floorM = mat(0x6b6459, rockTex(), 0.9);
    const wallM = mat(0xbdb8ab, tileTex(), 0.8, 0.05);
    g.add(box(8.4, 0.3, 60, floorM, [0, -0.15, 0]));
    for (const side of [-1, 1]) {
      g.add(box(0.4, 6.0, 60, wallM, [side * 4.1, 3.0, 0]));
      g.add(box(0.06, 2.2, 60, tm, [side * 3.87, 1.1, 0]));
      g.add(box(0.16, 0.16, 60, mat(0x9a9a96, null, 0.35, 0.85), [side * 3.75, 2.35, 0]));
    }
    g.add(box(8.4, 0.3, 60, mat(0x8f8a80, stoneTex(), 0.95), [0, 6.15, 0]));
    // the track: two rails on sleepers, and the concrete edge of the platform
    for (const side of [-1, 1]) g.add(box(0.10, 0.14, 60, mat(0xb0b0ac, null, 0.3, 0.9), [side * 0.72, 0.07, 0]));
    for (let z = -28; z <= 28; z += 1.4) g.add(box(2.4, 0.10, 0.30, mat(0x4a3a28, woodTex(), 0.95), [0, 0.0, z]));
    g.add(box(1.6, 0.9, 60, mat(0x8b8579, stoneTex(), 0.95), [2.6, 0.45, 0]));
    g.add(box(1.7, 0.10, 60, mat(0xcfcabd, null, 0.7, 0.05), [2.6, 0.92, 0]));
    // lamps down the ceiling, three of them dead
    for (let z = -26; z <= 26; z += 6.5) {
      const idx = Math.round((z + 26) / 6.5), live = idx % 3 !== 1;
      g.add(box(1.1, 0.10, 0.36, new T.MeshStandardMaterial({ color: live ? 0xfff0c8 : 0x2a2a28, emissive: live ? 0xffe6a8 : 0x000000, emissiveIntensity: live ? 4.2 : 0, roughness: 0.5 }), [0, 5.55, z]));
      g.add(box(0.08, 0.5, 0.08, mat(0x3a3a38, null, 0.6, 0.5), [0, 5.85, z]));
    }
    const water = new T.Mesh(new T.PlaneGeometry(7.6, 60, 16, 40), new T.MeshStandardMaterial({ color: 0x2b3a3f, roughness: 0.10, metalness: 0.6, transparent: true, opacity: 0.92 }));
    water.rotation.x = -Math.PI / 2; water.position.set(0, 0.24, 0); water.name = "water"; g.add(water);
    myProps.push({ g: water, type: "water", phase: 0.7 });
    return { center: { x: 0, z: -2, y: 1.2 }, floor: { x: 0, z: 6, y: 0.3 }, deep: { x: 0, z: -16, y: 1.0 }, rail: { x: 0.7, z: 2, y: 0.1 }, wall: { x: 3.4, z: 0, y: 1.6 }, plat: { x: 2.6, z: 4, y: 1.0 } };
  }

  function ruinsPlace(g) {
    const street = new T.Mesh(new T.PlaneGeometry(30, 90), mat(0x6f6a5e, stoneTex(), 0.95));
    street.rotation.x = -Math.PI / 2; street.receiveShadow = true; g.add(street);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const w = 6 + (i % 3) * 2, h = 4 + ((i * 7) % 9);
        const m = new T.MeshStandardMaterial({ color: jitter(0x9c958a, 0.18), map: facadeTex({ lit: false, cols: 4, rows: 3, bg: "#8d8579" }), emissive: 0x0a0a08, roughness: 0.95 });
        const b = new T.Mesh(new T.BoxGeometry(0.6, h, w), m);
        b.position.set(side * (8 + (i % 2) * 1.2), h / 2 - 0.4, -30 + i * 8);
        b.rotation.z = (i % 2 ? 1 : -1) * 0.04;
        b.castShadow = b.receiveShadow = true; g.add(b);
        for (let k = 0; k < 5; k++) g.add(box(0.4 + Math.random() * 0.9, 0.2 + Math.random() * 0.5, 0.4 + Math.random() * 0.9, mat(0x8b8579, stoneTex(), 0.95), [side * (5.4 + Math.random() * 1.6), 0.1, -30 + i * 8 + (Math.random() - 0.5) * 5]));
      }
    }
    const grass = new T.Mesh(new T.PlaneGeometry(22, 88), mat(0x5f7a3e, grassTex(), 0.98));
    grass.rotation.x = -Math.PI / 2; grass.position.y = 0.02; grass.receiveShadow = true; g.add(grass);
    return { center: { x: 0, z: 0, y: 0 }, street: { x: 0, z: 6, y: 0 }, wall: { x: 7.5, z: -6, y: 3 }, far: { x: 0, z: -24, y: 0 }, front: { x: 0, z: 7, y: 0 } };
  }

  function coastPlace(g) {
    const sand = new T.Mesh(new T.PlaneGeometry(120, 40), mat(0xa89a7d, dirtTex(), 0.95));
    sand.rotation.x = -Math.PI / 2; sand.position.set(0, 0, -16); sand.receiveShadow = true; g.add(sand);
    const sea = new T.Mesh(new T.PlaneGeometry(120, 60, 40, 30), new T.MeshStandardMaterial({ color: 0x274a5c, roughness: 0.10, metalness: 0.65 }));
    sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.05, 26); sea.name = "sea"; sea.receiveShadow = true; g.add(sea);
    myProps.push({ g: sea, type: "sea", phase: 1.1 });
    const rockM = mat(0x6f6a60, rockTex(), 0.95);
    for (let i = 0; i < 10; i++) {
      const r = new T.Mesh(new T.SphereGeometry(0.6 + Math.random() * 2.0, 9, 7), rockM);
      r.scale.set(1.2, 0.55 + Math.random() * 0.5, 1.0);
      r.position.set(-14 + Math.random() * 28, 0.1, -12 + Math.random() * 10);
      r.castShadow = r.receiveShadow = true; g.add(r);
    }
    const head = new T.Mesh(new T.SphereGeometry(16, 12, 9), mat(0x4c5348, rockTex(), 0.98));
    head.scale.set(1.6, 0.42, 1); head.position.set(-30, -2.0, 34); g.add(head);
    const foam = new T.Mesh(new T.PlaneGeometry(60, 1.6), new T.MeshStandardMaterial({ color: 0xdfeaf0, roughness: 0.6, transparent: true, opacity: 0.22 }));
    foam.rotation.x = -Math.PI / 2; foam.position.set(0, 0.07, -2.5); g.add(foam);
    myProps.push({ g: foam, type: "foam", phase: 2.1 });
    return { center: { x: 0, z: -6, y: 0.4 }, shore: { x: 0, z: -2, y: 0.2 }, sea: { x: 0, z: 10, y: 0.2 }, far: { x: 0, z: 24, y: 0 } };
  }

  function strataPlace(g) {
    const beds = [[0x8d7f66, 1.6], [0x9c8f74, 1.1], [0x7d7360, 2.0], [0xa89a7d, 0.9], [0x6f6653, 1.4], [0x8a8069, 1.8], [0x5e5747, 1.2], [0x94876d, 2.2]];
    let y = -6;
    beds.forEach((b) => {
      const h = b[1];
      g.add(box(40, h, 26, mat(b[0], rockTex(), 0.95), [0, y + h / 2, 0]));
      y += h;
    });
    g.add(box(40, 0.10, 26, mat(0x5b5b5e, null, 0.6, 0.2), [0, 4.0, 0]));
    for (let i = 0; i < 9; i++) g.add(box(0.18 + Math.random() * 0.3, 0.07, 0.18 + Math.random() * 0.3, mat(0x3f3f42, null, 0.5, 0.35), [-14 + Math.random() * 28, 4.0, -6 + Math.random() * 12]));
    return { center: { x: 0, z: 8, y: 4.0 }, line: { x: 0, z: 8, y: 4.0 }, above: { x: 0, z: 8, y: 8 }, below: { x: 0, z: 8, y: -1 } };
  }

  // ---------- interiors for the "sleeping world" film ----------
  function clothTex(hex) {
    return tex("cloth" + hex, () => {
      const c = cv(128, 128), x = c.getContext("2d");
      x.fillStyle = hex; x.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 1400; i++) { x.fillStyle = "rgba(0,0,0," + Math.random() * 0.06 + ")"; x.fillRect(Math.random() * 128, Math.random() * 128, 2, 1); }
      for (let i = 0; i < 128; i += 6) { x.fillStyle = "rgba(255,255,255,0.05)"; x.fillRect(0, i, 128, 1); }
      return c;
    }, 3, 3);
  }
  function woodFloorTex() {
    return tex("woodfloor", () => {
      const c = cv(256, 256), x = c.getContext("2d");
      x.fillStyle = "#6b4a2c"; x.fillRect(0, 0, 256, 256);
      for (let r = 0; r < 8; r++) {
        x.fillStyle = "rgba(" + (60 + Math.random() * 40) + "," + (40 + Math.random() * 24) + ",24,0.25)";
        x.fillRect(0, r * 32, 256, 30);
        x.strokeStyle = "rgba(24,14,8,0.5)"; x.lineWidth = 2; x.beginPath(); x.moveTo(0, r * 32); x.lineTo(256, r * 32); x.stroke();
      }
      for (let i = 0; i < 400; i++) { x.strokeStyle = "rgba(30,18,10," + Math.random() * 0.2 + ")"; x.beginPath(); const y = Math.random() * 256; x.moveTo(0, y); x.lineTo(256, y + (Math.random() - 0.5) * 6); x.stroke(); }
      return c;
    }, 4, 4);
  }
  function roomPlace(g) {
    g.add(box(9, 0.2, 11, mat(0x8a6a48, woodFloorTex(), 0.9), [0, -0.1, 0]));
    g.add(box(9, 3.2, 0.2, mat(0xd9d2c4, null, 0.95), [0, 1.6, -5.4]));
    g.add(box(0.2, 3.2, 11, mat(0xd3ccbe, null, 0.95), [-4.4, 1.6, 0]));
    g.add(box(9, 0.2, 11, mat(0xe4ded2, null, 0.95), [0, 3.2, 0]));
    const win = new T.Mesh(new T.PlaneGeometry(2.6, 1.6), new T.MeshStandardMaterial({ color: 0xf2f4f8, emissive: 0xdfe8f5, emissiveIntensity: 2.4, roughness: 1 }));
    win.position.set(0.6, 2.0, -5.28); g.add(win);
    g.add(box(2.7, 0.08, 0.1, mat(0xf0ece4, null, 0.9), [0.6, 2.0, -5.22]));
    g.add(box(0.08, 1.7, 0.1, mat(0xf0ece4, null, 0.9), [0.6, 2.0, -5.22]));
    g.add(box(1.7, 0.32, 2.1, mat(0x6b5a48, woodTex(), 0.9), [-2.6, 0.16, -3.2]));
    g.add(box(1.6, 0.22, 2.0, mat(0xe8e2d4, clothTex("#e8e2d4"), 0.95), [-2.6, 0.42, -3.2]));
    g.add(box(0.9, 0.14, 0.45, mat(0xf4f0e6, clothTex("#f4f0e6"), 0.95), [-2.6, 0.56, -4.0]));
    g.add(box(1.6, 0.10, 1.2, mat(0x9aa8b4, clothTex("#9aa8b4"), 0.95), [-2.6, 0.55, -2.5]));
    g.add(box(1.75, 1.0, 0.12, mat(0x6b5a48, woodTex(), 0.9), [-2.6, 0.5, -4.3]));
    g.add(box(2.0, 0.42, 0.9, mat(0x6b7a6a, clothTex("#6b7a6a"), 0.95), [1.9, 0.21, -3.4]));
    g.add(box(2.0, 0.7, 0.22, mat(0x5e6c5d, clothTex("#5e6c5d"), 0.95), [1.9, 0.7, -3.8]));
    g.add(box(0.22, 0.5, 0.9, mat(0x5e6c5d, clothTex("#5e6c5d"), 0.95), [2.85, 0.5, -3.4]));
    g.add(box(1.2, 0.36, 0.7, mat(0x7a6248, woodTex(), 0.85), [1.4, 0.18, -1.4]));
    g.add(cyl(0.06, 0.05, 0.11, mat(0xf2efe6, null, 0.6), [1.2, 0.42, -1.4], 10));
    g.add(cyl(0.055, 0.055, 0.01, mat(0x3a2418, null, 0.4), [1.2, 0.475, -1.4], 10));
    g.add(box(3.2, 0.03, 2.4, mat(0x8a5a4a, clothTex("#8a5a4a"), 1), [0.6, 0.02, 0.6]));
    const lamp = new T.Mesh(new T.SphereGeometry(0.22, 12, 10), new T.MeshStandardMaterial({ color: 0xfff2d8, emissive: 0xffe6b8, emissiveIntensity: 3.4, roughness: 0.5 }));
    lamp.position.set(0.4, 2.7, 0); g.add(lamp);
    g.add(cyl(0.02, 0.02, 0.5, mat(0x3a3a3a, null, 0.6), [0.4, 3.0, 0], 6));
    return { center: { x: 0, z: 0, y: 1.0 }, bed: { x: -2.6, z: -3.2, y: 0.5 }, sofa: { x: 1.9, z: -3.4, y: 0.5 }, table: { x: 1.4, z: -1.4, y: 0.4 }, window: { x: 0.6, z: -5.0, y: 2.0 }, floor: { x: 0, z: 1.5, y: 0.05 } };
  }
  function officePlace(g) {
    g.add(box(18, 0.2, 18, mat(0x5a5f63, null, 0.95), [0, -0.1, 0]));
    g.add(box(18, 3.4, 0.2, mat(0xcfcabc, null, 0.95), [0, 1.7, -8.9]));
    for (const s of [-1, 1]) g.add(box(0.2, 3.4, 18, mat(0xc6c1b4, null, 0.95), [s * 8.9, 1.7, 0]));
    g.add(box(18, 0.2, 18, mat(0xd8d4c8, null, 0.95), [0, 3.4, 0]));
    for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) {
      g.add(box(2.6, 0.08, 0.5, new T.MeshStandardMaterial({ color: 0xf6f8fa, emissive: 0xeaf2ff, emissiveIntensity: 2.6, roughness: 0.6 }), [i * 5.2, 3.28, k * 5.2]));
    }
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const x = -5 + c * 5, z = -5 + r * 5;
      g.add(box(2.2, 0.07, 1.0, mat(0x9a8f7e, woodTex(), 0.85), [x, 0.74, z]));
      for (const s of [-1, 1]) { g.add(box(0.07, 0.74, 0.07, mat(0x4a4a4a, null, 0.7, 0.5), [x + s * 1.0, 0.37, z - 0.4])); g.add(box(0.07, 0.74, 0.07, mat(0x4a4a4a, null, 0.7, 0.5), [x + s * 1.0, 0.37, z + 0.4])); }
      g.add(box(0.9, 0.5, 0.05, mat(0x2b2b2e, null, 0.6, 0.4), [x, 1.05, z - 0.25]));
      const scr = new T.Mesh(new T.PlaneGeometry(0.82, 0.44), new T.MeshStandardMaterial({ color: 0x2a3a4a, emissive: 0x2e6a9a, emissiveIntensity: 1.6, roughness: 0.5 }));
      scr.position.set(x, 1.05, z - 0.22); g.add(scr);
      g.add(box(0.22, 0.06, 0.16, mat(0x2b2b2e, null, 0.7), [x, 0.8, z - 0.25]));
      g.add(box(0.5, 0.42, 0.5, mat(0x3a3a40, clothTex("#3a3a40"), 0.95), [x, 0.42, z + 0.9]));
      g.add(box(0.5, 0.55, 0.08, mat(0x33333a, clothTex("#33333a"), 0.95), [x, 0.75, z + 1.15]));
      g.add(cyl(0.05, 0.05, 0.4, mat(0x4a4a4a, null, 0.7, 0.5), [x, 0.2, z + 0.9], 8));
      g.add(box(0.28, 0.02, 0.22, mat(0xf0ece0, null, 0.9), [x + 0.6, 0.79, z + 0.1]));
    }
    const blind = new T.Mesh(new T.PlaneGeometry(6, 2.2), new T.MeshStandardMaterial({ color: 0xe8e4d8, roughness: 0.95, side: T.DoubleSide }));
    blind.position.set(0, 2.1, -8.8); g.add(blind);
    myProps.push({ g: blind, type: "curtain", phase: 0.4 });
    return { center: { x: 0, z: -1, y: 1.0 }, desk1: { x: -5, z: -5, y: 0.8 }, desk2: { x: 0, z: 0, y: 0.8 }, desk3: { x: 5, z: 5, y: 0.8 }, aisle: { x: -2.5, z: 2, y: 0 }, window: { x: 0, z: -8.6, y: 2.1 } };
  }
  function airportPlace(g) {
    g.add(box(30, 0.2, 30, mat(0x8d8f92, null, 0.35, 0.25), [0, -0.1, 0]));
    g.add(box(30, 8, 0.2, new T.MeshStandardMaterial({ color: 0xa8c4d8, transparent: true, opacity: 0.18, roughness: 0.1, metalness: 0.4 }), [0, 4, -12]));
    for (let i = -5; i <= 5; i++) g.add(box(0.14, 8, 0.24, mat(0x9a9a96, null, 0.5, 0.7), [i * 3, 4, -12]));
    g.add(box(30, 0.25, 0.3, mat(0x9a9a96, null, 0.5, 0.7), [0, 8, -12]));
    g.add(box(30, 0.2, 30, mat(0xdedad0, null, 0.9), [0, 8, 0]));
    const fus = cyl(1.7, 1.7, 14, mat(0xe8eaec, null, 0.5, 0.3), [-3, 2.6, -20], 16); fus.rotation.z = Math.PI / 2; g.add(fus);
    const nose = new T.Mesh(new T.SphereGeometry(1.7, 12, 10), mat(0xe8eaec, null, 0.5, 0.3)); nose.position.set(4, 2.6, -20); nose.scale.set(1.4, 1, 1); g.add(nose);
    g.add(box(3.2, 0.28, 11, mat(0xdfe2e6, null, 0.5, 0.3), [-1.5, 2.2, -20]));
    g.add(box(0.3, 2.4, 2.6, mat(0xdfe2e6, null, 0.5, 0.3), [-9, 3.4, -20]));
    for (const s of [-1, 1]) g.add(cyl(0.7, 0.7, 0.5, mat(0x2b2b2e, null, 0.7), [-2, 1.5, -20 + s * 4.5], 10));
    for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) {
      const x = -6 + c * 1.05, z = 1 + r * 2.4;
      g.add(box(0.9, 0.12, 0.8, mat(0x3a5a6a, clothTex("#3a5a6a"), 0.95), [x, 0.44, z]));
      g.add(box(0.9, 0.6, 0.1, mat(0x35525f, clothTex("#35525f"), 0.95), [x, 0.75, z + 0.38]));
      g.add(box(0.08, 0.42, 0.08, mat(0x7a7a7a, null, 0.5, 0.6), [x, 0.21, z]));
    }
    for (let i = 0; i < 4; i++) g.add(box(2.6, 1.1, 0.8, mat(0xb8b2a4, null, 0.85), [-9 + i * 3.2, 0.55, -8]));
    g.add(box(6, 2.0, 0.14, mat(0x1e2226, null, 0.7), [0, 5.4, -11.8]));
    const scr = new T.Mesh(new T.PlaneGeometry(5.6, 1.7), new T.MeshStandardMaterial({ color: 0x14202a, emissive: 0x1c6a4a, emissiveIntensity: 1.4, roughness: 0.6 }));
    scr.position.set(0, 5.4, -11.7); g.add(scr);
    return { center: { x: 0, z: 0, y: 1.2 }, seats: { x: -3, z: 4, y: 0.6 }, gate: { x: 0, z: -10, y: 1.2 }, board: { x: 0, z: -11.4, y: 5.4 }, plane: { x: -3, z: -20, y: 2.6 }, floor: { x: 0, z: 6, y: 0.05 } };
  }
  function hospitalPlace(g) {
    g.add(box(16, 0.2, 18, mat(0xc8cfc8, null, 0.9), [0, -0.1, 0]));
    g.add(box(16, 3.0, 0.2, mat(0xe4e8e2, null, 0.95), [0, 1.5, -8.9]));
    for (const s of [-1, 1]) g.add(box(0.2, 3.0, 18, mat(0xdde2dc, null, 0.95), [s * 7.9, 1.5, 0]));
    g.add(box(16, 0.2, 18, mat(0xe8ece6, null, 0.95), [0, 3.0, 0]));
    for (let i = 0; i < 4; i++) {
      const z = -6 + i * 4, x = -1.5;
      g.add(box(1.2, 0.12, 2.2, mat(0x9aa4a8, null, 0.7, 0.4), [x, 0.62, z]));
      g.add(box(1.15, 0.2, 2.1, mat(0xf0f4f0, clothTex("#f0f4f0"), 0.95), [x, 0.78, z]));
      g.add(box(0.7, 0.12, 0.4, mat(0xfafcf8, clothTex("#fafcf8"), 0.95), [x, 0.92, z - 0.8]));
      for (const s of [-1, 1]) g.add(box(0.06, 0.6, 0.06, mat(0x8a9498, null, 0.5, 0.6), [x + s * 0.5, 0.3, z + 0.9]));
      g.add(cyl(0.03, 0.03, 1.6, mat(0x9aa4a8, null, 0.5, 0.7), [x + 1.2, 0.8, z - 0.9], 6));
      g.add(box(0.34, 0.4, 0.24, mat(0x2b2b2e, null, 0.7), [x + 1.2, 1.7, z - 0.9]));
      const ms = new T.Mesh(new T.PlaneGeometry(0.28, 0.32), new T.MeshStandardMaterial({ color: 0x102a1a, emissive: 0x2ac06a, emissiveIntensity: 1.6, roughness: 0.5 }));
      ms.position.set(x + 1.2, 1.7, z - 0.77); g.add(ms);
      const curt = new T.Mesh(new T.PlaneGeometry(0.1, 2.0, 1, 6), mat(0x9ec4c8, clothTex("#9ec4c8"), 0.95));
      curt.position.set(x - 1.3, 1.4, z); curt.material.side = T.DoubleSide; g.add(curt);
      myProps.push({ g: curt, type: "curtain", phase: Math.random() * 6 });
    }
    return { center: { x: 0, z: -1, y: 1.0 }, bed1: { x: -1.5, z: -6, y: 0.9 }, bed2: { x: -1.5, z: -2, y: 0.9 }, bed3: { x: -1.5, z: 2, y: 0.9 }, bed4: { x: -1.5, z: 6, y: 0.9 } };
  }

  function blankPlace(g) { return { center: { x: 0, z: 0, y: 0 } }; }

  const PLACES = { trench: trenchPlace, field: fieldPlace, city: cityPlace, sky: skyPlace, blank: blankPlace,
    tunnel: tunnelPlace, ruins: ruinsPlace, coast: coastPlace, strata: strataPlace,
    room: roomPlace, office: officePlace, airport: airportPlace, hospital: hospitalPlace };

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

  // ---------- props for the "what if" film: each one moves on the film's clock ----------
  function leafTex() {
    return tex("leaf", () => {
      const c = cv(256, 256), x = c.getContext("2d");
      x.fillStyle = "#2f4a24"; x.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 2600; i++) {
        const g = 50 + Math.random() * 90;
        x.fillStyle = "rgba(" + (28 + Math.random() * 30) + "," + g + "," + (24 + Math.random() * 26) + ",0.85)";
        const px = Math.random() * 256, py = Math.random() * 256, r = 2 + Math.random() * 5;
        x.beginPath(); x.ellipse(px, py, r, r * 0.6, Math.random() * 3, 0, 7); x.fill();
      }
      return c;
    }, 2, 2);
  }
  function barkTex() {
    return tex("bark", () => {
      const c = cv(128, 256), x = c.getContext("2d");
      x.fillStyle = "#4a3a2a"; x.fillRect(0, 0, 128, 256);
      for (let i = 0; i < 90; i++) { x.strokeStyle = "rgba(24,18,12," + (0.15 + Math.random() * 0.4) + ")"; x.lineWidth = 1 + Math.random() * 3; const px = Math.random() * 128; x.beginPath(); x.moveTo(px, 0); x.lineTo(px + (Math.random() - 0.5) * 8, 256); x.stroke(); }
      return c;
    }, 1, 2);
  }
  function birdTex() {
    return tex("bird", () => {
      const c = cv(64, 64), x = c.getContext("2d");
      x.clearRect(0, 0, 64, 64); x.fillStyle = "#1b1b20";
      x.beginPath(); x.moveTo(4, 40); x.quadraticCurveTo(20, 18, 32, 34); x.quadraticCurveTo(44, 18, 60, 40);
      x.quadraticCurveTo(44, 30, 32, 44); x.quadraticCurveTo(20, 30, 4, 40); x.fill();
      return c;
    }, 1, 1);
  }
  function paperTex() {
    return tex("paper", () => {
      const c = cv(64, 64), x = c.getContext("2d");
      x.fillStyle = "#e8e2d2"; x.fillRect(0, 0, 64, 64);
      x.fillStyle = "rgba(90,88,80,0.35)"; for (let i = 8; i < 60; i += 7) x.fillRect(6, i, 50, 2);
      return c;
    }, 1, 1);
  }

  function tree(o) {
    o = o || {};
    const g = new T.Group(), bark = mat(0x5a4632, barkTex(), 0.95), leaf = mat(0x39561f, leafTex(), 0.95);
    const h = o.h || 4.2;
    const trunk = cyl(0.10, 0.22, h, bark, [0, h / 2, 0], 10); g.add(trunk);
    for (let i = 0; i < 3; i++) {
      const b = cyl(0.05, 0.10, h * 0.45, bark, [0, h * 0.62, 0], 7);
      b.rotation.z = (i - 1) * 0.5; b.rotation.x = (i === 1 ? 0.35 : -0.2); g.add(b);
    }
    const crown = new T.Group(); crown.position.y = h * 0.92; g.add(crown);
    const n = o.n || 5;
    for (let i = 0; i < n; i++) {
      const r = 0.9 + Math.random() * 0.8;
      const s2 = new T.Mesh(new T.SphereGeometry(r, 9, 7), leaf);
      s2.position.set((Math.random() - 0.5) * 1.7, Math.random() * 1.5, (Math.random() - 0.5) * 1.7);
      s2.scale.y = 0.85; s2.castShadow = s2.receiveShadow = true; crown.add(s2);
    }
    g.userData.crown = crown;
    return g;
  }

  function bladeTex() {
    return tex("blade", () => {
      const c = cv(128, 128), x = c.getContext("2d");
      x.clearRect(0, 0, 128, 128);
      for (let i = 0; i < 26; i++) {
        const bx = 8 + Math.random() * 112, h = 50 + Math.random() * 74, w = 2 + Math.random() * 3;
        const g = 90 + Math.random() * 80;
        x.strokeStyle = "rgba(" + (40 + Math.random() * 40) + "," + g + "," + (30 + Math.random() * 40) + ",0.95)";
        x.lineWidth = w; x.lineCap = "round";
        x.beginPath(); x.moveTo(bx, 128);
        x.quadraticCurveTo(bx + (Math.random() - 0.5) * 24, 128 - h * 0.6, bx + (Math.random() - 0.5) * 40, 128 - h);
        x.stroke();
      }
      return c;
    }, 1, 1);
  }
  function grassTuft(o) {
    o = o || {};
    const g = new T.Group();
    const t0 = bladeTex();
    const m = new T.MeshStandardMaterial({ map: t0, transparent: true, alphaTest: 0.35, roughness: 0.95, side: T.DoubleSide, depthWrite: true });
    const n = o.n || 5;
    for (let i = 0; i < n; i++) {
      const h = 0.45 + Math.random() * 0.55, w = h * 0.9;
      const b = new T.Mesh(new T.PlaneGeometry(w, h), m);
      b.position.set((Math.random() - 0.5) * 0.8, h / 2, (Math.random() - 0.5) * 0.8);
      b.rotation.y = Math.random() * 3.14; g.add(b);
    }
    return g;
  }

  function deer(o) {
    o = o || {};
    const g = new T.Group(), hide = mat(0x8b6a45, null, 0.88), dark = mat(0x4e3a26, null, 0.9), pale = mat(0xcfc0a4, null, 0.9);
    const body = new T.Mesh(new T.SphereGeometry(0.5, 12, 10), hide);
    body.scale.set(1.35, 0.62, 0.60); body.position.set(0, 1.02, 0); body.castShadow = true; g.add(body);
    const chest = new T.Mesh(new T.SphereGeometry(0.32, 10, 8), hide);
    chest.scale.set(0.9, 0.95, 0.85); chest.position.set(0.42, 1.05, 0); g.add(chest);
    const rump = new T.Mesh(new T.SphereGeometry(0.16, 9, 8), pale);
    rump.scale.set(0.7, 0.9, 0.9); rump.position.set(-0.62, 1.12, 0); g.add(rump);
    const neck = cyl(0.10, 0.15, 0.62, hide, [0.56, 1.42, 0], 8); neck.rotation.z = -0.30; g.add(neck);
    const head = new T.Mesh(new T.SphereGeometry(0.15, 10, 8), hide);
    head.scale.set(1.5, 0.95, 0.9); head.position.set(0.76, 1.68, 0); g.add(head);
    const snout = new T.Mesh(new T.SphereGeometry(0.09, 8, 7), dark);
    snout.scale.set(1.4, 0.8, 0.9); snout.position.set(0.92, 1.63, 0); g.add(snout);
    for (const sgn of [-1, 1]) {
      const ear = new T.Mesh(new T.SphereGeometry(0.07, 8, 6), hide);
      ear.scale.set(0.5, 1.5, 0.8); ear.position.set(0.66, 1.85, sgn * 0.11); ear.rotation.x = sgn * 0.5; g.add(ear);
      const ant = cyl(0.014, 0.022, 0.40, dark, [0.70, 1.94, sgn * 0.05], 5); ant.rotation.z = 0.22; ant.rotation.x = sgn * 0.26; g.add(ant);
      const ant2 = cyl(0.010, 0.016, 0.22, dark, [0.78, 2.02, sgn * 0.12], 5); ant2.rotation.z = -0.5; g.add(ant2);
    }
    const tail = new T.Mesh(new T.SphereGeometry(0.07, 8, 6), pale); tail.scale.set(0.7, 1.3, 0.7); tail.position.set(-0.70, 1.22, 0); g.add(tail);
    const legs = [];
    const lp = [[0.40, 0.15], [0.40, -0.15], [-0.40, 0.15], [-0.40, -0.15]];
    for (const [lx, lz] of lp) {
      const leg = cyl(0.038, 0.052, 0.84, hide, [lx, 0.44, lz], 7);
      leg.userData.x = lx; leg.userData.z = lz; legs.push(leg); g.add(leg);
      const hoof = cyl(0.045, 0.035, 0.09, dark, [lx, 0.045, lz], 7); hoof.userData.leg = leg; g.add(hoof);
    }
    g.userData.legs = legs;
    g.scale.setScalar(o.scale || 1);
    return g;
  }

  function birds(o) {
    o = o || {};
    const g = new T.Group(), t0 = birdTex(), n = o.n || 6;
    for (let i = 0; i < n; i++) {
      const sp = new T.Sprite(new T.SpriteMaterial({ map: t0, transparent: true, depthWrite: false, color: 0x1c1c22 }));
      sp.position.set((Math.random() - 0.5) * 3.0, (Math.random() - 0.5) * 1.1, (Math.random() - 0.5) * 2.0);
      sp.scale.setScalar(0.28 + Math.random() * 0.12);
      sp.userData.ph = Math.random() * 6.28;
      g.add(sp);
    }
    return g;
  }

  function papers(o) {
    o = o || {};
    const g = new T.Group(), t0 = paperTex(), n = o.n || 8;
    for (let i = 0; i < n; i++) {
      const m = new T.Mesh(new T.PlaneGeometry(0.20, 0.27), new T.MeshStandardMaterial({ map: t0, side: T.DoubleSide, roughness: 0.9 }));
      m.position.set((Math.random() - 0.5) * 3.4, 0.2 + Math.random() * 1.6, (Math.random() - 0.5) * 3.4);
      m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      m.userData.ph = Math.random() * 6.28;
      g.add(m);
    }
    return g;
  }

  function dust(o) {
    o = o || {};
    const g = new T.Group(), t0 = puffTex(), n = o.n || 26, col = o.color || 0xd8d2c4;
    for (let i = 0; i < n; i++) {
      const sp = new T.Sprite(new T.SpriteMaterial({ map: t0, transparent: true, opacity: 0.35, depthWrite: false, color: col }));
      sp.position.set((Math.random() - 0.5) * 7, Math.random() * 4, (Math.random() - 0.5) * 7);
      sp.scale.setScalar(0.10 + Math.random() * 0.16);
      sp.userData.ph = Math.random() * 6.28;
      g.add(sp);
    }
    return g;
  }

  function snow(o) {
    o = o || {};
    const g = new T.Group(), t0 = puffTex(), n = o.n || 30;
    for (let i = 0; i < n; i++) {
      const sp = new T.Sprite(new T.SpriteMaterial({ map: t0, transparent: true, opacity: 0.85, depthWrite: false, color: 0xffffff }));
      sp.position.set((Math.random() - 0.5) * 8, Math.random() * 7, (Math.random() - 0.5) * 8);
      sp.scale.setScalar(0.05 + Math.random() * 0.07);
      sp.userData.ph = Math.random() * 6.28;
      g.add(sp);
    }
    return g;
  }

  function drips(o) {
    o = o || {};
    const g = new T.Group(), m = new T.MeshStandardMaterial({ color: 0xa9d4e6, roughness: 0.1, metalness: 0.3 });
    for (let i = 0; i < (o.n || 8); i++) {
      const d = new T.Mesh(new T.SphereGeometry(0.025, 7, 6), m);
      d.scale.y = 2.2;
      d.position.set((Math.random() - 0.5) * 3.2, 2.0 + Math.random() * 1.2, (Math.random() - 0.5) * 3.2);
      d.userData.ph = Math.random(); d.userData.y0 = d.position.y;
      g.add(d);
    }
    return g;
  }

  function bag(o) {
    o = o || {};
    const g = new T.Group();
    const m = new T.MeshStandardMaterial({ color: 0xe6e6e0, roughness: 0.35, metalness: 0.0, side: T.DoubleSide, transparent: true, opacity: 0.92 });
    const w = new T.Mesh(new T.PlaneGeometry(0.42, 0.52, 8, 8), m);
    w.position.y = 0.28; g.add(w);
    g.userData.cloth = w;
    return g;
  }

  function cloud(o) {
    o = o || {};
    const g = new T.Group(), t0 = puffTex();
    for (let i = 0; i < (o.n || 5); i++) {
      const sp = new T.Sprite(new T.SpriteMaterial({ map: t0, transparent: true, opacity: 0.5, depthWrite: false, color: 0xdfe4ea }));
      sp.position.set((Math.random() - 0.5) * 6, Math.random() * 1.2, (Math.random() - 0.5) * 2);
      sp.scale.setScalar(2.2 + Math.random() * 2.4);
      g.add(sp);
    }
    return g;
  }

  function boat(o) {
    o = o || {};
    const g = new T.Group(), rust = mat(0x7a4a34, null, 0.95, 0.35);
    const hull = box(3.0, 0.7, 1.1, rust, [0, 0.25, 0]); g.add(hull);
    const bow = box(0.8, 0.7, 0.9, rust, [1.7, 0.25, 0]); bow.rotation.y = 0.5; g.add(bow);
    const cab = box(1.1, 0.8, 0.9, rust, [-0.4, 0.95, 0]); g.add(cab);
    const mast = cyl(0.05, 0.06, 1.6, mat(0x6a5040, woodTex(), 0.95), [0.3, 1.6, 0], 6); g.add(mast);
    return g;
  }

  function rebar(o) {
    o = o || {};
    const g = new T.Group(), m = mat(0x8a4a2e, null, 0.85, 0.55);
    for (let i = 0; i < (o.n || 7); i++) {
      const b = cyl(0.025, 0.025, 1.4 + Math.random() * 1.2, m, [(Math.random() - 0.5) * 0.3, 0.7, (Math.random() - 0.5) * 0.3], 5);
      b.rotation.z = (Math.random() - 0.5) * 0.7; b.rotation.x = (Math.random() - 0.5) * 0.5; g.add(b);
    }
    return g;
  }


  function waterProp(o) {
    o = o || {};
    const sz = o.size || 14;
    const m = new T.Mesh(new T.PlaneGeometry(sz, sz, 24, 24), new T.MeshStandardMaterial({ color: o.color || 0x2b3a3f, roughness: 0.12, metalness: 0.6, transparent: true, opacity: o.op == null ? 0.92 : o.op }));
    m.rotation.x = -Math.PI / 2; m.position.y = o.y == null ? 0.06 : o.y; m.receiveShadow = true;
    return m;
  }
  function spray(o) {
    o = o || {};
    const g = new T.Group(), t0 = puffTex();
    for (let i = 0; i < (o.n || 14); i++) {
      const sp = new T.Sprite(new T.SpriteMaterial({ map: t0, transparent: true, opacity: 0.7, depthWrite: false, color: 0xdcecf5 }));
      sp.position.set((Math.random() - 0.5) * 0.8, Math.random() * 1.6, (Math.random() - 0.5) * 0.8);
      sp.scale.setScalar(0.10 + Math.random() * 0.16);
      sp.userData.ph = Math.random() * 6.28; g.add(sp);
    }
    return g;
  }

  // ---------- people as low-poly figures (they are the subject of this film) ----------
  function person(o) {
    o = o || {};
    const pose = o.pose || "stand";
    const shirt = mat(o.shirt == null ? 0x3f5a6b : o.shirt, null, 0.9);
    const pants = mat(o.pants == null ? 0x2f3540 : o.pants, null, 0.9);
    const skin = mat(o.skin == null ? 0xc98f6a : o.skin, null, 0.8);
    const hair = mat(o.hair == null ? 0x241a14 : o.hair, null, 0.9);
    const g = new T.Group();
    const S = o.scale || 1;
    if (pose === "lie") {
      const torso = cyl(0.17, 0.19, 0.62, shirt, [0, 0.20, 0], 10); torso.rotation.z = Math.PI / 2; g.add(torso);
      const hips = new T.Mesh(new T.SphereGeometry(0.18, 10, 8), pants); hips.scale.set(1.1, 0.9, 1); hips.position.set(-0.36, 0.18, 0); g.add(hips);
      for (const s of [-1, 1]) {
        const leg = cyl(0.075, 0.09, 0.78, pants, [-0.78, 0.13, s * 0.09], 8); leg.rotation.z = Math.PI / 2; g.add(leg);
        const arm = cyl(0.055, 0.06, 0.58, shirt, [0.14, 0.14, s * 0.21], 8); arm.rotation.z = Math.PI / 2; arm.rotation.y = s * 0.22; g.add(arm);
        const hand = new T.Mesh(new T.SphereGeometry(0.06, 8, 6), skin); hand.position.set(0.44, 0.13, s * 0.27); g.add(hand);
        const foot = box(0.2, 0.09, 0.11, mat(0x2a2a2a, null, 0.9), [-1.2, 0.09, s * 0.09]); g.add(foot);
      }
      const neck = cyl(0.06, 0.07, 0.1, skin, [0.42, 0.20, 0], 8); neck.rotation.z = Math.PI / 2; g.add(neck);
      const head = new T.Mesh(new T.SphereGeometry(0.13, 12, 10), skin); head.scale.set(1.15, 1, 0.95); head.position.set(0.60, 0.19, 0); g.add(head);
      const cap = new T.Mesh(new T.SphereGeometry(0.135, 12, 10), hair); cap.scale.set(1.05, 0.92, 1); cap.position.set(0.62, 0.235, 0); g.add(cap);
      g.userData.torso = torso;
    } else if (pose === "sit") {
      const hips = new T.Mesh(new T.SphereGeometry(0.18, 10, 8), pants); hips.scale.set(1.1, 0.9, 1); hips.position.set(0, 0.46, 0); g.add(hips);
      const torso = cyl(0.17, 0.19, 0.58, shirt, [0, 0.78, 0], 10); g.add(torso);
      for (const s of [-1, 1]) {
        const thigh = cyl(0.075, 0.09, 0.42, pants, [0.20, 0.46, s * 0.10], 8); thigh.rotation.z = Math.PI / 2; g.add(thigh);
        const shin = cyl(0.065, 0.075, 0.44, pants, [0.40, 0.24, s * 0.10], 8); g.add(shin);
        const foot = box(0.18, 0.08, 0.11, mat(0x2a2a2a, null, 0.9), [0.46, 0.04, s * 0.10]); g.add(foot);
        const arm = cyl(0.055, 0.06, 0.5, shirt, [0.03, 0.78, s * 0.20], 8); arm.rotation.x = s * 0.12; g.add(arm);
      }
      const neck = cyl(0.06, 0.07, 0.1, skin, [0, 1.08, 0], 8); g.add(neck);
      const head = new T.Mesh(new T.SphereGeometry(0.13, 12, 10), skin); head.scale.set(1.1, 1, 0.95); head.position.set(0.04, 1.22, 0); g.add(head);
      const cap = new T.Mesh(new T.SphereGeometry(0.135, 12, 10), hair); cap.scale.set(1.02, 0.9, 1); cap.position.set(0.04, 1.26, 0); g.add(cap);
      g.userData.torso = torso;
    } else {
      for (const s of [-1, 1]) {
        const leg = cyl(0.075, 0.085, 0.82, pants, [0, 0.41, s * 0.10], 8); g.add(leg);
        const foot = box(0.24, 0.08, 0.12, mat(0x2a2a2a, null, 0.9), [0.05, 0.04, s * 0.10]); g.add(foot);
        const arm = cyl(0.055, 0.06, 0.6, shirt, [0, 1.06, s * 0.20], 8); arm.rotation.z = s * 0.05; g.add(arm);
        const hand = new T.Mesh(new T.SphereGeometry(0.055, 8, 6), skin); hand.position.set(0, 0.76, s * 0.21); g.add(hand);
      }
      const torso = cyl(0.17, 0.19, 0.6, shirt, [0, 1.12, 0], 10); g.add(torso);
      const neck = cyl(0.06, 0.07, 0.1, skin, [0, 1.46, 0], 8); g.add(neck);
      const head = new T.Mesh(new T.SphereGeometry(0.13, 12, 10), skin); head.scale.set(1.1, 1, 0.95); head.position.set(0, 1.6, 0); g.add(head);
      const cap = new T.Mesh(new T.SphereGeometry(0.135, 12, 10), hair); cap.scale.set(1.02, 0.9, 1); cap.position.set(0, 1.64, 0); g.add(cap);
      g.userData.torso = torso;
    }
    g.scale.setScalar(S);
    g.userData.pose = pose;
    return g;
  }

  function car(o) {
    o = o || {};
    const g = new T.Group();
    const paint = mat(o.color == null ? 0x8a3a32 : o.color, null, 0.45, 0.35);
    g.add(box(1.9, 0.55, 4.2, paint, [0, 0.62, 0]));
    g.add(box(1.7, 0.5, 2.0, paint, [0, 1.08, -0.1]));
    g.add(box(1.62, 0.36, 1.9, new T.MeshStandardMaterial({ color: 0x22303a, roughness: 0.15, metalness: 0.5 }), [0, 1.1, -0.1]));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const w = cyl(0.34, 0.34, 0.24, mat(0x1a1a1c, null, 0.9), [sx * 0.92, 0.34, sz * 1.35], 12);
      w.rotation.z = Math.PI / 2; g.add(w);
    }
    for (const sx of [-1, 1]) {
      const lamp = new T.Mesh(new T.SphereGeometry(0.13, 8, 6), new T.MeshStandardMaterial({ color: 0xfff4d0, emissive: 0xffe9a8, emissiveIntensity: 2.4, roughness: 0.4 }));
      lamp.position.set(sx * 0.7, 0.66, 2.05); g.add(lamp);
    }
    return g;
  }

  // ---------- small props for the interior shots ----------
  function tap(o) {
    o = o || {};
    const g = new T.Group(), cer = mat(0xf0f2f0, null, 0.25, 0.05), met = mat(0xb8bcc0, null, 0.3, 0.85);
    g.add(box(0.7, 0.22, 0.45, cer, [0, 0.78, 0]));
    g.add(box(0.66, 0.06, 0.41, met, [0, 0.72, 0]));
    g.add(cyl(0.03, 0.03, 0.34, met, [0, 1.0, -0.16], 8));
    const spout = cyl(0.028, 0.028, 0.22, met, [0, 1.14, -0.05], 8); spout.rotation.x = Math.PI / 2; g.add(spout);
    g.add(box(0.1, 0.03, 0.04, met, [0, 1.18, -0.15]));
    return g;
  }
  function phone(o) {
    o = o || {};
    const g = new T.Group();
    g.add(box(0.09, 0.02, 0.18, mat(0x1c1c1e, null, 0.35, 0.4), [0, 0.01, 0]));
    const s = new T.Mesh(new T.PlaneGeometry(0.08, 0.16), new T.MeshStandardMaterial({ color: 0x9fd6ff, emissive: 0x7ec8ff, emissiveIntensity: 2.2, roughness: 0.4 }));
    s.rotation.x = -Math.PI / 2; s.position.set(0, 0.022, 0); g.add(s);
    return g;
  }
  function food(o) {
    o = o || {};
    const g = new T.Group();
    g.add(cyl(0.11, 0.11, 0.015, mat(0xf2f0e8, null, 0.5), [0, 0.008, 0], 14));
    const blob = new T.Mesh(new T.SphereGeometry(0.07, 10, 8), mat(o.color == null ? 0x8a7a4a : o.color, null, 0.9));
    blob.scale.set(1, 0.45, 1); blob.position.y = 0.035; g.add(blob);
    return g;
  }
  function flies(o) {
    o = o || {};
    const g = new T.Group();
    for (let i = 0; i < (o.n || 7); i++) {
      const b = new T.Mesh(new T.SphereGeometry(0.012, 6, 5), mat(0x1a1a1a, null, 0.6));
      b.position.set((Math.random() - 0.5) * 0.5, 0.15 + Math.random() * 0.3, (Math.random() - 0.5) * 0.5);
      b.userData.ph = Math.random() * 6.28; g.add(b);
    }
    return g;
  }
  function ants(o) {
    o = o || {};
    const g = new T.Group();
    for (let i = 0; i < (o.n || 14); i++) {
      const b = new T.Mesh(new T.SphereGeometry(0.016, 6, 5), mat(0x241a12, null, 0.7));
      b.position.set(0, 0.016, (i / (o.n || 14)) * 1.6);
      b.userData.ph = i * 0.4; g.add(b);
    }
    return g;
  }
  function shaft(o) {
    o = o || {};
    const g = new T.Group();
    const geo = new T.CylinderGeometry(o.r0 || 0.25, o.r1 || 1.4, o.h || 3.4, 20, 1, true);
    const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: o.color == null ? 0xfff0cc : o.color, transparent: true, opacity: o.op == null ? 0.13 : o.op, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending }));
    m.position.y = (o.h || 3.4) / 2; g.add(m);
    return g;
  }

  const PROPS = { bomber, searchlight, facade, glow, sandbag, wire, smoke, flak,
    water: waterProp, spray, person, car, tap, phone, food, flies, ants, shaft,
    tree, grassTuft, deer, birds, papers, dust, snow, drips, bag, cloud, boat, rebar };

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
  W.EXPOSURE = 1.45;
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
    sc.add(new T.AmbientLight(0x5a6480, 0.75));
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
    if (window.Engine && window.Engine.renderer) window.Engine.renderer.toneMappingExposure = W.EXPOSURE;
    const night = name === "night" || name === "dawn" || name === "sunset";
    if (skyDome) { skyDome.material.map = skyTex(night); skyDome.material.needsUpdate = true; }
    if (scene && scene.fog) scene.fog.color.set(night ? 0x0b1220 : 0x9aa3a8);
    if (hemi) { hemi.intensity = night ? 1.15 : 0.8; hemi.color.set(night ? 0xb9c9e6 : 0xaabbcc); }
    if (moonLight) moonLight.intensity = night ? 1.9 : 0.35;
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
      } else if (p.type === "tree") {
        g.rotation.z = Math.sin(t * 0.85 + p.phase) * 0.028;
        if (g.userData.crown) { g.userData.crown.rotation.y = Math.sin(t * 0.4 + p.phase) * 0.08; g.userData.crown.rotation.z = Math.sin(t * 1.1 + p.phase * 2) * 0.05; }
      } else if (p.type === "grassTuft") {
        g.rotation.z = Math.sin(t * 1.7 + p.phase) * 0.09;
        g.rotation.x = Math.cos(t * 1.35 + p.phase) * 0.07;
      } else if (p.type === "deer") {
        const sp = 0.20, s2 = Math.sin(t * sp + p.phase);
        g.position.x = p.base.x + s2 * 2.8;
        g.position.y = p.base.y + Math.abs(Math.sin(t * sp * 4.2 + p.phase)) * 0.045;
        const dir = Math.cos(t * sp + p.phase) >= 0 ? 1 : -1;
        g.rotation.y = dir > 0 ? 0 : Math.PI;
        const legs = g.userData.legs || [];
        for (let k = 0; k < legs.length; k++) legs[k].rotation.z = Math.sin(t * sp * 9 + p.phase + (k % 2 ? Math.PI : 0)) * 0.42;
        const hd = g.children[2]; if (hd) hd.rotation.z = Math.sin(t * 0.9 + p.phase) * 0.06;
      } else if (p.type === "birds") {
        const s3 = ((t * 0.055 + p.phase * 0.15) % 1);
        g.position.x = p.base.x - 6 + s3 * 12;
        g.position.y = p.base.y + Math.sin(t * 0.7 + p.phase) * 0.35;
        g.rotation.y = -Math.PI / 2;
        g.children.forEach((sp, i) => { const f = Math.sin(t * 7 + sp.userData.ph); sp.scale.y = Math.abs(f) * 0.20 + 0.06; sp.position.y = sp.userData.ph % 0.6; });
      } else if (p.type === "papers") {
        g.children.forEach((m, i) => {
          const k = ((t * 0.12 + m.userData.ph) % 1);
          m.position.x = p.base.x + ((m.userData.ph * 3.1) % 3.4) - 1.7 + Math.sin(t * 0.8 + m.userData.ph) * 0.5 + k * 1.6;
          m.position.y = 0.15 + Math.abs(Math.sin(t * 0.9 + m.userData.ph * 2)) * 1.4 * (0.4 + k * 0.6);
          m.rotation.x = t * 1.1 + m.userData.ph; m.rotation.y = t * 0.8 + m.userData.ph; m.rotation.z = Math.sin(t * 1.4 + m.userData.ph) * 0.6;
        });
      } else if (p.type === "dust") {
        g.children.forEach((sp, i) => {
          const ph = sp.userData.ph;
          sp.position.x = Math.sin(t * 0.25 + ph) * 3.2;
          sp.position.y = ((sp.position.y + t * 0.05) % 4);
          sp.position.z = Math.cos(t * 0.19 + ph * 1.7) * 3.2;
          sp.material.opacity = 0.16 + 0.18 * (0.5 + 0.5 * Math.sin(t * 1.6 + ph));
        });
      } else if (p.type === "snow") {
        g.children.forEach((sp, i) => {
          const ph = sp.userData.ph;
          const k = ((t * 0.09 + ph / 6.28) % 1);
          sp.position.y = 7 - k * 7.4;
          sp.position.x = Math.sin(t * 0.5 + ph) * 1.6;
          sp.material.opacity = 0.85 * Math.min(1, (1 - k) * 3);
        });
      } else if (p.type === "drips") {
        g.children.forEach((d, i) => {
          const u = d.userData, k = ((t * 0.55 + u.ph) % 1);
          d.position.y = u.y0 - k * u.y0 * 0.92;
          d.scale.y = 1.8 + k * 1.6;
        });
      } else if (p.type === "bag") {
        const c = g.userData.cloth; if (c) {
          const pos = c.geometry.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i), y = pos.getY(i);
            pos.setZ(i, Math.sin(y * 6 + t * 5.5 + p.phase) * 0.07 + Math.sin(x * 5 - t * 3.4) * 0.05);
          }
          pos.needsUpdate = true; c.geometry.computeVertexNormals();
          c.rotation.z = Math.sin(t * 2.1 + p.phase) * 0.14;
        }
      } else if (p.type === "cloud") {
        const s4 = ((t * 0.014 + p.phase * 0.2) % 1);
        g.position.x = p.base.x - 14 + s4 * 28;
      } else if (p.type === "boat") {
        g.rotation.z = Math.sin(t * 0.9 + p.phase) * 0.05;
        g.rotation.x = Math.cos(t * 0.7 + p.phase) * 0.035;
        g.position.y = p.base.y + Math.sin(t * 1.1 + p.phase) * 0.06;
      } else if (p.type === "rebar") {
        g.rotation.y = Math.sin(t * 0.3 + p.phase) * 0.01;
      } else if (p.type === "flies") {
        g.children.forEach((b, i) => {
          const ph = b.userData.ph;
          b.position.x = Math.sin(t * 3.1 + ph) * 0.22 + Math.sin(t * 7.3 + ph * 2) * 0.06;
          b.position.y = 0.18 + Math.abs(Math.sin(t * 2.2 + ph)) * 0.22;
          b.position.z = Math.cos(t * 2.7 + ph * 1.7) * 0.22;
        });
      } else if (p.type === "ants") {
        g.children.forEach((b, i) => {
          const ph = b.userData.ph, k = ((t * 0.18 + ph * 0.1) % 1);
          b.position.z = k * 1.6;
          b.position.x = Math.sin(k * 6.28) * 0.12;
        });
      } else if (p.type === "shaft") {
        g.children.forEach((c) => { if (c.material) c.material.opacity = (p.base.op == null ? 0.13 : p.base.op) * (0.8 + 0.2 * Math.sin(t * 0.9 + p.phase)); });
      } else if (p.type === "person") {
        const tor = g.userData.torso;
        if (tor) { const k = 1 + 0.022 * Math.sin(t * 1.1 + p.phase * 3); tor.scale.y = k; tor.scale.x = 1 + (k - 1) * 0.5; }
        if (g.userData.pose !== "lie") g.rotation.z = Math.sin(t * 0.6 + p.phase) * 0.012;
      } else if (p.type === "curtain") {
        const pos = g.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i), y = pos.getY(i);
          pos.setZ(i, Math.sin(y * 2.2 + t * 1.6 + p.phase) * 0.07 + Math.sin(x * 1.7 - t * 1.1) * 0.05);
        }
        pos.needsUpdate = true; g.geometry.computeVertexNormals();
      } else if (p.type === "foam") {
        g.position.z = p.base.z + Math.sin(t * 1.3 + p.phase) * 0.9;
        g.material.opacity = 0.30 + 0.22 * (0.5 + 0.5 * Math.sin(t * 1.3 + p.phase));
      } else if (p.type === "spray") {
        g.children.forEach((sp, i) => {
          const u = sp.userData, k = ((t * 0.9 + u.ph) % 1);
          sp.position.y = k * 2.2 - k * k * 1.4;
          sp.position.x = (u.ph % 1 - 0.5) * 1.6 * (0.3 + k);
          sp.material.opacity = 0.75 * (1 - k);
        });
      } else if (p.type === "water" || p.type === "sea") {
        const pos = g.geometry.attributes.position, amp = p.type === "sea" ? 0.14 : 0.035;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i), y = pos.getY(i);
          pos.setZ(i, Math.sin(x * 0.7 + t * (p.type === "sea" ? 1.5 : 3.4) + p.phase) * amp + Math.cos(y * 0.9 + t * 1.9) * amp * 0.7);
        }
        pos.needsUpdate = true; g.geometry.computeVertexNormals();
      }
    }
  };
  W.realPlaces = Object.keys(PLACES);
})();
