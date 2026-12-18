/* «ستيكمان خام» — the world kit: light by time of day, the sky, the places (sets) and the props.
 * Everything is low-poly toon geometry made here from primitives; textures are drawn on canvases at load.
 *   World.init(scene)                      the sun, the sky, the fog
 *   World.setTime(name, mix?)              noon | afternoon | sunset | night | dawn (mix 0..1 toward the next one)
 *   World.place(name)                      street | workshop | house | room | shop | souq | desert | sea | classroom | blank
 *   World.anchor(place, name)              a named spot in a place ({x, z, y?})
 *   World.prop(type, opts)                 car | can | palm | lamp | sign | tires | barrel | toolbox | box | table | chair | door | dhow | tent | puddle | ...
 *   World.follow(target)                   keep the sun's shadow box around the action
 */
(function () {
  "use strict";
  const T = THREE;
  const ss = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ---------- materials ----------
  const GRAD = (() => {
    const n = 64, d = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      const x = i / (n - 1), y = 0.44 + 0.34 * ss(0.34, 0.44, x) + 0.22 * ss(0.60, 0.70, x);
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = Math.round(y * 255); d[i * 4 + 3] = 255;
    }
    const t = new T.DataTexture(d, n, 1, T.RGBAFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearFilter; t.needsUpdate = true; return t;
  })();
  const mats = new Map();
  function toon(color, o) {
    o = o || {};
    const key = o.map ? null : color + JSON.stringify(o);
    if (key && mats.has(key)) return mats.get(key);
    const m = new T.MeshToonMaterial({ color: new T.Color(color), gradientMap: GRAD, side: o.side || T.FrontSide, map: o.map || null,
      emissive: new T.Color(o.emissive || "#000000"), emissiveIntensity: o.ei == null ? 1 : o.ei, transparent: !!o.transparent, opacity: o.opacity == null ? 1 : o.opacity });
    if (o.polygonOffset) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; }
    if (key) mats.set(key, m);
    return m;
  }
  const basic = (color, o) => new T.MeshBasicMaterial(Object.assign({ color: new T.Color(color) }, o || {}));

  // ---------- canvas textures ----------
  function canvasTex(w, h, draw, rep) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return t;
  }
  function speckle(ctx, w, h, base, cols, n, rmax, seed) {
    const r = rng(seed); ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) { ctx.globalAlpha = 0.25 + 0.5 * r(); ctx.fillStyle = cols[(r() * cols.length) | 0]; const s = 1 + r() * rmax; ctx.fillRect(r() * w, r() * h, s, s); }
    ctx.globalAlpha = 1;
  }
  const TEX = {};
  function tex(name) {
    if (TEX[name]) return TEX[name].clone();
    let t;
    if (name === "sand") t = canvasTex(512, 512, (c, w, h) => speckle(c, w, h, "#e4cc98", ["#d6b97f", "#efdcae", "#cfae74"], 5200, 3, 7));
    else if (name === "asphalt") t = canvasTex(512, 512, (c, w, h) => {
      speckle(c, w, h, "#6d6a68", ["#5c5957", "#7d7a77", "#848180", "#55524f"], 9000, 2.5, 11);
      c.strokeStyle = "rgba(40,36,34,0.35)"; c.lineWidth = 2; const r = rng(5);
      for (let k = 0; k < 4; k++) { c.beginPath(); let x = r() * w, y = r() * h; c.moveTo(x, y); for (let j = 0; j < 6; j++) { x += (r() - 0.5) * 60; y += (r() - 0.3) * 50; c.lineTo(x, y); } c.stroke(); }
    });
    else if (name === "pavers") t = canvasTex(512, 512, (c, w, h) => {
      speckle(c, w, h, "#d2c3a6", ["#c3b394", "#ddd0b6"], 3000, 2, 3);
      const r = rng(9); const bw = 128, bh = 64;
      for (let y = 0; y < h; y += bh) for (let x = -((y / bh) % 2) * bw / 2; x < w; x += bw) {
        c.fillStyle = `rgba(${150 + r() * 30},${130 + r() * 25},${100 + r() * 20},0.18)`; c.fillRect(x + 3, y + 3, bw - 6, bh - 6);
        c.strokeStyle = "rgba(110,92,70,0.55)"; c.lineWidth = 3; c.strokeRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
      }
    });
    else if (name === "plaster") t = canvasTex(512, 512, (c, w, h) => speckle(c, w, h, "#ffffff", ["#e8e2d8", "#f4efe6", "#ddd5c8"], 4000, 3, 21));
    else if (name === "concrete") t = canvasTex(512, 512, (c, w, h) => {
      speckle(c, w, h, "#b9b5ae", ["#a9a49c", "#c7c3bc", "#9c978f"], 7000, 3, 31);
      c.strokeStyle = "rgba(80,75,70,0.45)"; c.lineWidth = 3; c.strokeRect(0, 0, w, h);
      c.fillStyle = "rgba(60,50,45,0.22)"; const r = rng(4); for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(r() * w, r() * h, 20 + r() * 50, 10 + r() * 30, r() * 3, 0, 7); c.fill(); }
    });
    else if (name === "curb") t = canvasTex(256, 64, (c, w, h) => { for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? "#2b2a29" : "#efc23a"; c.fillRect(i * w / 4, 0, w / 4, h); } });
    else if (name === "tile") t = canvasTex(512, 512, (c, w, h) => {
      speckle(c, w, h, "#e9dcc4", ["#e0d0b4", "#f0e6d2"], 2500, 2, 13);
      c.strokeStyle = "rgba(150,120,90,0.5)"; c.lineWidth = 4; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * w / 4, 0); c.lineTo(i * w / 4, h); c.moveTo(0, i * h / 4); c.lineTo(w, i * h / 4); c.stroke(); }
    });
    else if (name === "wood") t = canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = "#a8743f"; c.fillRect(0, 0, w, h); const r = rng(17);
      for (let y = 0; y < h; y += 32) { c.fillStyle = `rgba(90,52,24,${0.15 + r() * 0.2})`; c.fillRect(0, y, w, 3); for (let k = 0; k < 6; k++) { c.fillStyle = "rgba(80,45,20,0.18)"; c.fillRect(r() * w, y + 6 + r() * 20, 30 + r() * 60, 2); } }
    });
    else if (name === "water") t = canvasTex(512, 512, (c, w, h) => {
      c.fillStyle = "#2f9bc4"; c.fillRect(0, 0, w, h); const r = rng(23);
      for (let i = 0; i < 160; i++) { c.strokeStyle = `rgba(255,255,255,${0.25 + r() * 0.4})`; c.lineWidth = 2 + r() * 2; const x = r() * w, y = r() * h, l = 10 + r() * 30; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l / 2, y - 4, x + l, y); c.stroke(); }
    });
    else if (name === "rug") t = canvasTex(512, 512, (c, w, h) => {
      c.fillStyle = "#b8322c"; c.fillRect(0, 0, w, h); c.strokeStyle = "#f1c24a"; c.lineWidth = 14; c.strokeRect(20, 20, w - 40, h - 40);
      c.fillStyle = "#1f4f7a"; c.beginPath(); c.moveTo(w / 2, 90); c.lineTo(w - 120, h / 2); c.lineTo(w / 2, h - 90); c.lineTo(120, h / 2); c.closePath(); c.fill();
      c.fillStyle = "#f1c24a"; c.beginPath(); c.moveTo(w / 2, 170); c.lineTo(w - 200, h / 2); c.lineTo(w / 2, h - 170); c.lineTo(200, h / 2); c.closePath(); c.fill();
    });
    else if (name === "board") t = canvasTex(512, 256, (c, w, h) => { c.fillStyle = "#2f5d4c"; c.fillRect(0, 0, w, h); c.strokeStyle = "#8a6038"; c.lineWidth = 18; c.strokeRect(0, 0, w, h); });
    TEX[name] = t;
    return t.clone();
  }
  function texRep(name, rx, ry) { const t = tex(name); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.needsUpdate = true; return t; }

  // A sign: Arabic text on a board. Shaped by the browser (RTL, joined letters). No harakat, no punctuation.
  function signTex(text, o) {
    o = Object.assign({ w: 1024, h: 256, bg: "#1f6f4a", fg: "#ffffff", border: "#f2e3b3", font: "Kufam", weight: 800, size: 0, sub: "", subSize: 0, radius: 26, edge: 14 }, o || {});
    return canvasTex(o.w, o.h, (c, w, h) => {
      c.fillStyle = o.border; roundRect(c, 0, 0, w, h, o.radius); c.fill();
      c.fillStyle = o.bg; roundRect(c, o.edge, o.edge, w - 2 * o.edge, h - 2 * o.edge, Math.max(4, o.radius - o.edge / 2)); c.fill();
      c.direction = "rtl"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = o.fg;
      let size = o.size || Math.round(h * (o.sub ? 0.46 : 0.58));
      c.font = `${o.weight} ${size}px "${o.font}"`;
      while (c.measureText(text).width > w - 2 * o.edge - 60 && size > 20) { size -= 4; c.font = `${o.weight} ${size}px "${o.font}"`; }
      c.fillText(text, w / 2, o.sub ? h * 0.40 : h * 0.54);
      if (o.sub) {
        let s2 = o.subSize || Math.round(h * 0.2); c.font = `700 ${s2}px "${o.font}"`;
        while (c.measureText(o.sub).width > w - 2 * o.edge - 60 && s2 > 14) { s2 -= 2; c.font = `700 ${s2}px "${o.font}"`; }
        c.globalAlpha = 0.92; c.fillText(o.sub, w / 2, h * 0.76); c.globalAlpha = 1;
      }
    });
  }
  function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

  // ---------- mesh helpers ----------
  function mesh(geo, mat, o) {
    const m = new T.Mesh(geo, mat); o = o || {};
    if (o.p) m.position.set(o.p[0], o.p[1], o.p[2]);
    if (o.r) m.rotation.set(o.r[0], o.r[1], o.r[2]);
    if (o.s) m.scale.set(o.s[0], o.s[1], o.s[2]);
    m.castShadow = o.cast !== false; m.receiveShadow = o.recv !== false;
    return m;
  }
  const box = (w, h, d, mat, p, o) => mesh(new T.BoxGeometry(w, h, d), mat, Object.assign({ p }, o || {}));
  const cyl = (rt, rb, h, seg, mat, p, o) => mesh(new T.CylinderGeometry(rt, rb, h, seg), mat, Object.assign({ p }, o || {}));
  function plane(w, h, mat, p, r, o) { return mesh(new T.PlaneGeometry(w, h), mat, Object.assign({ p, r, cast: false }, o || {})); }
  function ground(w, d, mat, p) { const m = plane(w, d, mat, p || [0, 0, 0], [-Math.PI / 2, 0, 0]); m.castShadow = false; return m; }

  // ---------- light, sky ----------
  const TIMES = {
    dawn:      { el: 12, az: 70, sun: "#ffc9a0", si: 2.0, hs: "#b8c8e8", hg: "#c9a98a", hi: 1.15, top: "#6d8fd0", hor: "#f6c7a4", fog: "#e8cdb8", tint: [1.0, 0.97, 0.95], lamps: 0 },
    noon:      { el: 55, az: 62, sun: "#fff4e0", si: 2.7, hs: "#cfe6ff", hg: "#d8bd8e", hi: 1.25, top: "#2e83db", hor: "#c4e6f7", fog: "#cfe6f2", tint: [1.0, 1.0, 1.0], lamps: 0 },
    afternoon: { el: 24, az: 122, sun: "#ffd9a6", si: 2.6, hs: "#c4d9f2", hg: "#d2ad7c", hi: 1.1, top: "#3b7fd0", hor: "#f2dcb4", fog: "#ead9bd", tint: [1.04, 0.99, 0.92], lamps: 0 },
    sunset:    { el: 8, az: 104, sun: "#ff9a52", si: 2.4, hs: "#8e8fc4", hg: "#b07a5a", hi: 1.0, top: "#4b5da8", hor: "#ffa66a", fog: "#e7a585", tint: [1.08, 0.94, 0.86], lamps: 0.6 },
    night:     { el: 35, az: 200, sun: "#9db4ff", si: 0.55, hs: "#2c3f78", hg: "#1d2236", hi: 0.75, top: "#0b1430", hor: "#2b3d6e", fog: "#1d2a4f", tint: [0.9, 0.95, 1.1], lamps: 1 },
  };
  let scene, sun, hemi, sky, skyMat, fog, cur = TIMES.noon, lampMats = [], clouds;
  function init(sc) {
    scene = sc;
    sun = new T.DirectionalLight("#ffffff", 2.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc2 = sun.shadow.camera; sc2.left = -16; sc2.right = 16; sc2.top = 16; sc2.bottom = -16; sc2.near = 1; sc2.far = 120;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
    scene.add(sun); scene.add(sun.target);
    hemi = new T.HemisphereLight("#cfe6ff", "#d8bd8e", 1.2); scene.add(hemi);
    skyMat = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new T.Color() }, hor: { value: new T.Color() }, sunDir: { value: new T.Vector3(0, 1, 0) }, sunCol: { value: new T.Color() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 vP;
        void main(){ float h = clamp(vP.y, -0.2, 1.0); vec3 c = mix(hor, top, pow(smoothstep(-0.02, 0.75, h), 0.7));
          float s = max(dot(normalize(vP), normalize(sunDir)), 0.0); c += sunCol * (pow(s, 24.0) * 0.35 + pow(s, 600.0) * 1.2);
          gl_FragColor = vec4(c, 1.0); }`,
    });
    sky = new T.Mesh(new T.SphereGeometry(400, 32, 16), skyMat); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
    fog = new T.Fog("#cfe6f2", 70, 330); scene.fog = fog;
    clouds = new T.Group(); scene.add(clouds);
    const r = rng(77), cm = new T.MeshToonMaterial({ color: new T.Color("#ffffff"), gradientMap: GRAD, emissive: new T.Color("#ffffff"), emissiveIntensity: 0.4, fog: false });
    for (let i = 0; i < 16; i++) {
      const g = new T.Group(), a = r() * Math.PI * 2, d = 230 + r() * 90;
      for (let k = 0; k < 5; k++) { const s = 7 + r() * 9; const m = mesh(new T.IcosahedronGeometry(s, 1), cm, { p: [(k - 2) * s * 0.9 + r() * 4, r() * 4, r() * 6], cast: false, recv: false }); m.scale.y = 0.62; g.add(m); }
      g.position.set(Math.cos(a) * d, 55 + r() * 45, Math.sin(a) * d); g.lookAt(0, g.position.y, 0); clouds.add(g);
    }
    setTime("noon");
  }
  function lerpTime(a, b, u) {
    const o = {};
    for (const k of Object.keys(a)) {
      if (typeof a[k] === "number") o[k] = a[k] + (b[k] - a[k]) * u;
      else if (Array.isArray(a[k])) o[k] = a[k].map((v, i) => v + (b[k][i] - v) * u);
      else o[k] = new T.Color(a[k]).lerp(new T.Color(b[k]), u).getStyle();
    }
    return o;
  }
  function setTime(name, mix, next) {
    let t = TIMES[name] || TIMES.noon;
    if (next && TIMES[next] && mix > 0) t = lerpTime(t, TIMES[next], mix);
    cur = t;
    const el = t.el * Math.PI / 180, az = t.az * Math.PI / 180;
    sun.userData.dir = new T.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
    sun.color.set(t.sun); sun.intensity = t.si;
    hemi.color.set(t.hs); hemi.groundColor.set(t.hg); hemi.intensity = t.hi;
    skyMat.uniforms.top.value.set(t.top); skyMat.uniforms.hor.value.set(t.hor);
    skyMat.uniforms.sunDir.value.copy(sun.userData.dir); skyMat.uniforms.sunCol.value.set(t.sun);
    fog.color.set(t.fog);
    for (const m of lampMats) m.emissiveIntensity = 0.15 + 1.6 * t.lamps;
    clouds.visible = t.lamps < 0.9;
    return t;
  }
  function follow(target, cam) {
    const d = sun.userData.dir || new T.Vector3(0, 1, 0);
    sun.target.position.copy(target);
    sun.position.copy(target).addScaledVector(d, 50);
    sun.target.updateMatrixWorld();
    if (cam) { sky.position.copy(cam.position); clouds.position.set(cam.position.x, 0, cam.position.z); }
  }

  // ---------- props ----------
  function car(o) {
    o = Object.assign({ color: "#2f7fa8", len: 4.6, wid: 1.8, kind: "sedan", plate: "ب ر ق ٢٤٨٦", drip: false }, o || {});
    const g = new T.Group(), L = o.len, Wd = o.wid, suv = o.kind === "suv";
    const h0 = suv ? 0.42 : 0.3, belt = suv ? 1.18 : 0.98, roof = suv ? 1.78 : 1.42, wr = suv ? 0.4 : 0.34, wx = L / 2 - (suv ? 0.95 : 0.92);
    const paint = toon(o.color), dark = toon("#262a2e"), glassM = toon(o.glass || "#2a3d52", { emissive: "#1b2a3a", ei: 0.25, side: T.DoubleSide });
    const s = new T.Shape();
    s.moveTo(-L / 2 + 0.15, h0);
    s.lineTo(-wx - wr - 0.1, h0); s.absarc(-wx, wr - 0.02, wr + 0.1, Math.PI, 0, true); s.lineTo(wx - wr - 0.1, h0);
    s.absarc(wx, wr - 0.02, wr + 0.1, Math.PI, 0, true); s.lineTo(L / 2 - 0.18, h0);
    s.quadraticCurveTo(L / 2, h0, L / 2, h0 + 0.22);
    s.lineTo(L / 2 - 0.02, belt - 0.26);
    s.quadraticCurveTo(L / 2 - 0.06, belt - 0.1, L / 2 - 0.5, belt - 0.07);
    s.lineTo(suv ? 1.05 : 0.95, belt);
    s.lineTo(suv ? -L / 2 + 0.1 : -1.45, belt);
    if (!suv) { s.lineTo(-L / 2 + 0.12, belt - 0.04); s.quadraticCurveTo(-L / 2 - 0.02, belt - 0.08, -L / 2, belt - 0.3); }
    else s.lineTo(-L / 2, belt - 0.05);
    s.lineTo(-L / 2, h0 + 0.16); s.quadraticCurveTo(-L / 2, h0, -L / 2 + 0.15, h0);
    const bev = 0.07, body = new T.ExtrudeGeometry(s, { depth: Wd - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: 0.06, bevelSegments: 3, curveSegments: 10 });
    body.translate(0, 0, -(Wd - 2 * bev) / 2);
    g.add(mesh(body, paint));
    // the cabin
    const cw = Wd - 0.34, c = new T.Shape();
    const rx0 = suv ? -L / 2 + 0.25 : -1.42, rx1 = suv ? -L / 2 + 0.35 : -0.78, fx1 = suv ? 0.55 : 0.4, fx0 = suv ? 1.0 : 0.93;
    c.moveTo(rx0, belt - 0.02); c.lineTo(rx1, roof - 0.02); c.quadraticCurveTo((rx1 + fx1) / 2, roof + 0.03, fx1, roof - 0.02); c.lineTo(fx0, belt - 0.02); c.closePath();
    const cab = new T.ExtrudeGeometry(c, { depth: cw - 0.08, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, curveSegments: 8 });
    cab.translate(0, 0, -(cw - 0.08) / 2);
    g.add(mesh(cab, paint));
    // glass: side windows (two per side), windshield, rear glass
    const inset = 0.07, bx = (rx0 + fx0) / 2 - 0.1;
    function sideWin(x0, x1, slant0, slant1, z) {
      const w = new T.Shape(), yb = belt + 0.04, yt = roof - 0.08;
      w.moveTo(x0 + slant0 * 0.02, yb); w.lineTo(x0 + slant0 * (yt - yb), yt); w.lineTo(x1 - slant1 * (yt - yb), yt); w.lineTo(x1, yb); w.closePath();
      const m = mesh(new T.ShapeGeometry(w), glassM, { cast: false }); m.position.z = z; if (z < 0) m.rotation.y = Math.PI, m.scale.x = -1; return m;
    }
    const k0 = (rx1 - rx0) / (roof - belt), k1 = (fx0 - fx1) / (roof - belt);
    for (const z of [cw / 2 + 0.005, -cw / 2 - 0.005]) {
      g.add(sideWin(rx0 + inset + 0.05, bx - 0.05, k0, 0, z));
      g.add(sideWin(bx + 0.06, fx0 - inset, 0, k1, z));
    }
    const slab = (xa, ya, xb, yb) => {
      const dir = new T.Vector3(xb - xa, yb - ya, 0), len = dir.length(); dir.normalize();
      const up = new T.Vector3(0, 0, 1), n = new T.Vector3().crossVectors(dir, up);
      const m = mesh(new T.PlaneGeometry(len - 0.1, cw - 0.16), glassM, { cast: false });
      m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(dir, up, n));
      m.position.set((xa + xb) / 2 + n.x * 0.045, (ya + yb) / 2 + n.y * 0.045, 0);
      return m;
    };
    g.add(slab(fx0 - 0.03, belt + 0.03, fx1 + 0.03, roof - 0.05));
    g.add(slab(rx1 + 0.03, roof - 0.05, rx0 - 0.03, belt + 0.03));
    // wheels
    const tireM = toon("#2b2b2d"), rimM = toon("#c9ccd1"), hubM = toon("#8a8f96");
    for (const x of [-wx, wx]) for (const z of [Wd / 2 - 0.16, -Wd / 2 + 0.16]) {
      const w = new T.Group(); w.position.set(x, wr, z);
      w.add(mesh(new T.CylinderGeometry(wr, wr, 0.26, 24), tireM, { r: [Math.PI / 2, 0, 0] }));
      w.add(mesh(new T.CylinderGeometry(wr * 0.62, wr * 0.62, 0.28, 18), rimM, { r: [Math.PI / 2, 0, 0], cast: false }));
      w.add(mesh(new T.CylinderGeometry(wr * 0.2, wr * 0.2, 0.3, 10), hubM, { r: [Math.PI / 2, 0, 0], cast: false }));
      g.add(w);
    }
    // lights, grille, bumpers, mirrors, handles, door seams, plates
    const headM = toon("#fff6d8", { emissive: "#fff1c4", ei: 0.6 }), tailM = toon("#d3262b", { emissive: "#c41d22", ei: 0.4 });
    for (const z of [Wd / 2 - 0.3, -Wd / 2 + 0.3]) {
      g.add(box(0.06, 0.12, 0.34, headM, [L / 2 + 0.03, belt - 0.27, z], { cast: false }));
      g.add(box(0.06, 0.12, 0.3, tailM, [-L / 2 - 0.03, belt - 0.2, z], { cast: false }));
      g.add(box(0.16, 0.1, 0.06, paint, [fx0 - 0.08, belt + 0.05, z > 0 ? Wd / 2 + 0.06 : -Wd / 2 - 0.06]));
    }
    g.add(box(0.05, 0.16, Wd * 0.42, dark, [L / 2 + 0.02, belt - 0.42, 0], { cast: false }));
    g.add(box(0.12, 0.12, Wd - 0.04, dark, [L / 2 - 0.01, h0 + 0.08, 0]));
    g.add(box(0.12, 0.12, Wd - 0.04, dark, [-L / 2 + 0.01, h0 + 0.08, 0]));
    const seamM = toon("#1f2328");
    for (const z of [Wd / 2 + 0.002, -Wd / 2 - 0.002]) {
      for (const x of [bx - 0.02, fx0 - 0.02 + 0.02]) g.add(box(0.02, belt - h0 - 0.12, 0.01, seamM, [x, (belt + h0) / 2 + 0.02, z], { cast: false }));
      for (const x of [bx - 0.35, fx0 - 0.35]) g.add(box(0.16, 0.035, 0.03, seamM, [x, belt - 0.14, z + Math.sign(z) * 0.01], { cast: false }));
    }
    const plate = toon("#ffffff", { map: signTex(o.plate, { w: 512, h: 128, bg: "#f6f4ee", fg: "#1c1c1c", border: "#1c1c1c", edge: 8, radius: 10, size: 74 }) });
    g.add(plane(0.52, 0.13, plate, [L / 2 + 0.075, h0 + 0.22, 0], [0, Math.PI / 2, 0]));
    g.add(plane(0.52, 0.13, plate, [-L / 2 - 0.075, h0 + 0.24, 0], [0, -Math.PI / 2, 0]));
    // the little pipe under the car that lets the air-conditioner's water out
    const pipe = cyl(0.016, 0.016, 0.2, 10, toon("#1d1d1d"), [L / 2 - 1.55, h0 - 0.06, Wd / 2 - 0.42]);
    g.add(pipe);
    g.userData.pipe = new T.Vector3(L / 2 - 1.55, h0 - 0.16, Wd / 2 - 0.42);
    g.userData.roof = roof; g.userData.len = L; g.userData.wid = Wd;
    return g;
  }

  function can(o) {
    // a plain can in one colour: no band, no print, no mark of any brand (only the metal top and base)
    o = Object.assign({ color: "#3fae8a", k: 1.7 }, o || {});
    const g = new T.Group(), r = 0.033 * o.k, h = 0.122 * o.k;
    const side = toon(o.color);
    g.add(mesh(new T.CylinderGeometry(r, r, h * 0.84, 40, 1, true), side, { p: [0, h / 2, 0] }));
    const metal = toon("#c7ccd3");
    g.add(cyl(r * 0.86, r, h * 0.08, 40, metal, [0, h * 0.96, 0]));
    g.add(cyl(r, r * 0.88, h * 0.08, 40, metal, [0, h * 0.04, 0]));
    g.add(cyl(r * 0.86, r * 0.86, 0.002, 40, toon("#dfe3e8"), [0, h + 0.0005, 0]));
    g.add(box(0.012, 0.002, 0.02, toon("#9aa1aa"), [0.008, h + 0.003, 0]));
    // condensation: small drops all over the can; some of them run down (film.js moves them with the time)
    const drops = new T.Group(), dm = new T.MeshToonMaterial({ color: new T.Color("#f4fbff"), gradientMap: GRAD, emissive: new T.Color("#d8f0ff"), emissiveIntensity: 0.5 }), rr = rng(5);
    for (let i = 0; i < 170; i++) {
      const a = rr() * Math.PI * 2, y = h * 0.1 + rr() * (h * 0.8), s = (0.0009 + rr() * 0.0015) * o.k;
      const d = mesh(new T.SphereGeometry(s, 8, 6), dm, { p: [Math.cos(a) * (r + s * 0.3), y, Math.sin(a) * (r + s * 0.3)], cast: false });
      d.scale.set(1, 1.35, 0.6); d.lookAt(0, y, 0); d.userData = { a, y0: y, run: rr() < 0.25, sp: 0.25 + rr() * 0.6, ph: rr() };
      drops.add(d);
    }
    g.add(drops); g.userData.drops = drops; g.userData.height = h;
    return g;
  }

  function palm(o) {
    o = Object.assign({ h: 6.5, seed: 1, lean: 0.25 }, o || {});
    const g = new T.Group(), r = rng(o.seed), trunkM = toon("#8f6c47"), ringM = toon("#7a5a3a");
    const segs = 9; let x = 0, y = 0; const lean = (r() - 0.5) * o.lean;
    for (let i = 0; i < segs; i++) {
      const hh = o.h / segs, rad = 0.2 - i * 0.008;
      const m = cyl(rad * 0.92, rad, hh, 9, i % 2 ? trunkM : ringM, [x, y + hh / 2, 0]); m.rotation.z = -lean * 0.5; g.add(m);
      x += Math.sin(lean) * hh; y += hh;
    }
    const top = new T.Vector3(x, y, 0), leafM = toon("#4f9a3b", { side: T.DoubleSide }), leafD = toon("#3d7f2e", { side: T.DoubleSide });
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + r() * 0.3, len = 2.4 + r() * 0.9;
      const geo = new T.PlaneGeometry(len, 0.7, 10, 1), pos = geo.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        const px = Math.max(0, pos.getX(k) + len / 2), u = Math.min(1, px / len), py = pos.getY(k);
        pos.setY(k, py * (1 - u * 0.85) * (0.6 + 0.4 * Math.sin(u * Math.PI)));
        pos.setZ(k, -Math.pow(u, 1.7) * (1.3 + r() * 0.05) + Math.abs(py) * 0.25);
        pos.setX(k, px);
      }
      geo.computeVertexNormals();
      const leaf = mesh(geo, i % 2 ? leafM : leafD, {}); leaf.rotation.x = -Math.PI / 2; const holder = new T.Group(); holder.add(leaf);
      holder.position.copy(top); holder.rotation.y = a; holder.rotation.z = 0.15 + r() * 0.25; g.add(holder);
    }
    const dateM = toon("#d9822b");
    for (let i = 0; i < 3; i++) { const a = r() * 6.28; g.add(mesh(new T.SphereGeometry(0.16, 8, 6), dateM, { p: [top.x + Math.cos(a) * 0.25, top.y - 0.3, Math.sin(a) * 0.25] })); }
    g.add(mesh(new T.SphereGeometry(0.28, 8, 6), toon("#6e5236"), { p: [top.x, top.y - 0.05, 0] }));
    return g;
  }

  function lamp(o) {
    o = Object.assign({ h: 7 }, o || {});
    const g = new T.Group(), m = toon("#5b6068");
    g.add(cyl(0.07, 0.1, o.h, 8, m, [0, o.h / 2, 0]));
    g.add(box(1.4, 0.08, 0.1, m, [0.65, o.h - 0.1, 0]));
    const glow = toon("#fff3c9", { emissive: "#ffe6a0", ei: 0.15 }); lampMats.push(glow);
    g.add(box(0.5, 0.12, 0.26, m, [1.3, o.h - 0.17, 0]));
    g.add(box(0.44, 0.03, 0.2, glow, [1.3, o.h - 0.245, 0], { cast: false }));
    return g;
  }

  function sign(o) {
    o = Object.assign({ text: "", sub: "", w: 3, h: 0.8, bg: "#1f6f4a", fg: "#ffffff", border: "#f2e3b3", post: false, font: "Kufam" }, o || {});
    const g = new T.Group(), px = 1024, ph = Math.round(1024 * o.h / o.w);
    const t = signTex(o.text, { w: px, h: Math.max(160, ph), bg: o.bg, fg: o.fg, border: o.border, sub: o.sub, font: o.font });
    const face = new T.MeshBasicMaterial({ map: t, color: new T.Color(0.93, 0.93, 0.93) });
    g.add(box(o.w + 0.06, o.h + 0.06, 0.08, toon("#3a3a3a"), [0, 0, -0.045]));
    g.add(plane(o.w, o.h, face, [0, 0, 0.001], [0, 0, 0]));
    if (o.post) { const pm = toon("#6b7078"); for (const x of [-o.w * 0.35, o.w * 0.35]) g.add(cyl(0.05, 0.05, o.post, 8, pm, [x, -o.h / 2 - o.post / 2, -0.04])); }
    return g;
  }

  function tires(o) {
    o = Object.assign({ n: 4 }, o || {});
    const g = new T.Group(), m = toon("#2a2a2c"), rimM = toon("#4a4d52");
    for (let i = 0; i < o.n; i++) {
      g.add(mesh(new T.TorusGeometry(0.3, 0.12, 10, 20), m, { p: [0, 0.12 + i * 0.24, 0], r: [Math.PI / 2, 0, i * 0.4] }));
      g.add(mesh(new T.CylinderGeometry(0.2, 0.2, 0.05, 16), rimM, { p: [0, 0.12 + i * 0.24, 0], cast: false }));
    }
    return g;
  }
  function barrel(o) {
    o = Object.assign({ color: "#2f6fb0" }, o || {});
    const g = new T.Group(), m = toon(o.color), rm = toon("#24578c");
    g.add(cyl(0.29, 0.29, 0.88, 20, m, [0, 0.44, 0]));
    for (const y of [0.2, 0.68]) g.add(cyl(0.3, 0.3, 0.04, 20, rm, [0, y, 0]));
    return g;
  }
  function toolbox() {
    const g = new T.Group(), m = toon("#c8312c"), d = toon("#2b2b2b");
    g.add(box(0.9, 1.0, 0.5, m, [0, 0.5, 0]));
    for (let i = 0; i < 4; i++) { g.add(box(0.8, 0.012, 0.01, d, [0, 0.25 + i * 0.2, 0.255], { cast: false })); g.add(box(0.2, 0.03, 0.03, toon("#d9d9d9"), [0, 0.32 + i * 0.2, 0.27], { cast: false })); }
    return g;
  }
  function table(o) {
    o = Object.assign({ w: 1.2, d: 0.7, h: 0.75, color: "#a8743f" }, o || {});
    const g = new T.Group(), m = toon(o.color);
    g.add(box(o.w, 0.06, o.d, m, [0, o.h, 0]));
    for (const x of [-o.w / 2 + 0.06, o.w / 2 - 0.06]) for (const z of [-o.d / 2 + 0.06, o.d / 2 - 0.06]) g.add(box(0.06, o.h, 0.06, m, [x, o.h / 2, z]));
    return g;
  }
  function chair(o) {
    o = Object.assign({ color: "#2f6f8f" }, o || {});
    const g = new T.Group(), m = toon(o.color);
    g.add(box(0.45, 0.05, 0.45, m, [0, 0.45, 0])); g.add(box(0.45, 0.5, 0.05, m, [0, 0.72, -0.2]));
    for (const x of [-0.19, 0.19]) for (const z of [-0.19, 0.19]) g.add(box(0.04, 0.45, 0.04, toon("#444"), [x, 0.225, z]));
    return g;
  }
  function puddle(o) {
    // a clear water puddle: a dark-blue rim, a bright blue body and a white sky glint, so it reads on grey asphalt
    o = Object.assign({ r: 0.6, seed: 3, color: "#2f86d6" }, o || {});
    const g = new T.Group(), r = rng(o.seed), s = new T.Shape(), n = 26, pts = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, k = 0.78 + r() * 0.3; pts.push(new T.Vector2(Math.cos(a) * k, Math.sin(a) * k * 0.8)); }
    s.setFromPoints(new T.SplineCurve(pts.concat([pts[0]])).getPoints(80));
    const rim = new T.Shape(); rim.setFromPoints(new T.SplineCurve(pts.map((v) => v.clone().multiplyScalar(1.07)).concat([pts[0].clone().multiplyScalar(1.07)])).getPoints(80));
    const rm = mesh(new T.ShapeGeometry(rim), new T.MeshBasicMaterial({ color: "#1d4f86", transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), { r: [-Math.PI / 2, 0, 0], cast: false });
    rm.position.y = 0.011; g.add(rm);
    const m = new T.MeshToonMaterial({ color: new T.Color(o.color), gradientMap: GRAD, transparent: true, opacity: 0.9, emissive: new T.Color("#7fc4f5"), emissiveIntensity: 0.35, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, depthWrite: false });
    const p = mesh(new T.ShapeGeometry(s), m, { r: [-Math.PI / 2, 0, 0], cast: false }); p.position.y = 0.012; g.add(p);
    const hl = new T.Shape(); hl.absellipse(0, 0, 0.45, 0.12, 0, Math.PI * 2);
    const h = mesh(new T.ShapeGeometry(hl), new T.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.55, depthWrite: false }), { r: [-Math.PI / 2, 0, 0.5], cast: false });
    h.position.set(-0.15, 0.014, -0.18); g.add(h);
    g.scale.set(o.r, 1, o.r);
    return g;
  }
  function acUnit() {
    const g = new T.Group(), m = toon("#ecebe6"), d = toon("#9a9a96");
    g.add(box(0.9, 0.6, 0.35, m, [0, 0, 0]));
    g.add(mesh(new T.CylinderGeometry(0.2, 0.2, 0.02, 20), d, { p: [0.12, 0, 0.18], r: [Math.PI / 2, 0, 0], cast: false }));
    for (let i = 0; i < 5; i++) g.add(box(0.36, 0.015, 0.01, d, [0.12, -0.16 + i * 0.08, 0.19], { cast: false }));
    return g;
  }
  function dhow(o) {
    const g = new T.Group(), wood = toon("#8b5a2b"), dark = toon("#5a3a1c"), sail = toon("#f3ead8", { side: T.DoubleSide });
    const s = new T.Shape(); s.moveTo(-4, 1.2); s.quadraticCurveTo(-3.2, -0.2, 0, -0.3); s.quadraticCurveTo(3.2, -0.2, 4.6, 1.8); s.lineTo(-4, 1.2);
    const hull = new T.ExtrudeGeometry(s, { depth: 2.0, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.2, bevelSegments: 2 }); hull.translate(0, 0, -1);
    g.add(mesh(hull, wood)); g.add(box(8.2, 0.12, 2.3, dark, [0.2, 1.25, 0]));
    g.add(cyl(0.08, 0.1, 7, 8, dark, [0.4, 4.5, 0]));
    const sl = new T.Shape(); sl.moveTo(0, 0); sl.lineTo(4.5, 0.4); sl.lineTo(-1.5, 6.2); sl.lineTo(0, 0);
    const sm = mesh(new T.ShapeGeometry(sl), sail, { p: [0.4, 1.6, 0.1] }); g.add(sm);
    return g;
  }
  function tent(o) {
    o = Object.assign({ color: "#c8452e", w: 3, d: 2.4 }, o || {});
    const g = new T.Group(), cloth = toon(o.color, { side: T.DoubleSide }), pole = toon("#6b4a2b");
    for (const x of [-o.w / 2, o.w / 2]) for (const z of [-o.d / 2, o.d / 2]) g.add(cyl(0.04, 0.04, 2.4, 6, pole, [x, 1.2, z]));
    const roof = mesh(new T.ConeGeometry(Math.hypot(o.w, o.d) / 2 + 0.2, 0.9, 4, 1, true), cloth, { p: [0, 2.85, 0], r: [0, Math.PI / 4, 0] }); roof.scale.set(o.w / Math.hypot(o.w, o.d) * 1.41, 1, o.d / Math.hypot(o.w, o.d) * 1.41); g.add(roof);
    g.add(box(o.w * 0.9, 0.8, o.d * 0.5, toon("#a8743f"), [0, 0.4, o.d * 0.15]));
    return g;
  }

  // a two-storey Riyadh house front: plaster box, triangular parapet, windows with frames, a wall and a gate
  function house(o) {
    o = Object.assign({ w: 11, h: 7, d: 9, color: "#e6d3b0", trim: "#c9a77a", seed: 1, wall: true, gate: "#2f5a4a", ac: true }, o || {});
    const g = new T.Group(), r = rng(o.seed);
    const plasterM = toon(o.color, { map: texRep("plaster", o.w / 4, o.h / 4) }), trimM = toon(o.trim), frameM = toon("#6d553e"), glassM = toon("#3d5d78", { emissive: "#24384c", ei: 0.25 });
    g.add(box(o.w, o.h, o.d, plasterM, [0, o.h / 2, -o.d / 2]));
    g.add(box(o.w + 0.2, 0.25, o.d + 0.2, trimM, [0, o.h + 0.12, -o.d / 2]));
    const n = Math.floor(o.w / 1.1);
    for (let i = 0; i < n; i++) { const tri = mesh(new T.ConeGeometry(0.42, 0.7, 3), trimM, { p: [-o.w / 2 + 0.55 + i * (o.w - 1.1) / (n - 1), o.h + 0.55, 0.02], r: [0, Math.PI / 6, 0] }); tri.scale.z = 0.35; g.add(tri); }
    for (const fy of [1.9, o.h - 2.0]) for (const fx of [-o.w * 0.3, o.w * 0.05, o.w * 0.33]) {
      if (fy < 2.5 && o.wall) continue;
      g.add(box(1.5, 1.6, 0.12, frameM, [fx, fy, 0.03])); g.add(box(1.26, 1.36, 0.1, glassM, [fx, fy, 0.06], { cast: false }));
      g.add(box(0.06, 1.36, 0.12, frameM, [fx, fy, 0.08], { cast: false }));
      g.add(box(1.7, 0.12, 0.3, trimM, [fx, fy - 0.86, 0.12]));
      if (o.ac && r() < 0.45) { const a = acUnit(); a.position.set(fx + 1.25, fy - 0.3, 0.2); g.add(a); }
    }
    if (o.wall) {
      const wallM = toon(o.trim, { map: texRep("plaster", 6, 1) }), gm = toon(o.gate);
      const wy = 2.6, z = 3.2;
      g.add(box(o.w + 0.6, wy, 0.3, wallM, [-0.0, wy / 2, z]));
      g.add(box(o.w + 0.8, 0.16, 0.42, trimM, [0, wy + 0.06, z]));
      g.add(box(2.4, 2.3, 0.08, gm, [o.w * 0.22, 1.15, z + 0.17]));
      for (let i = 0; i < 6; i++) g.add(box(0.05, 2.1, 0.03, toon("#20403a"), [o.w * 0.22 - 1.0 + i * 0.4, 1.15, z + 0.22], { cast: false }));
      for (const sx of [-1, 1]) { g.add(box(0.36, 2.9, 0.36, trimM, [o.w * 0.22 + sx * 1.38, 1.45, z])); }
      g.add(box(0.5, 0.36, 0.06, toon("#f5f0e4"), [o.w * 0.22 + 1.75, 1.9, z + 0.18], { cast: false }));
    }
    return g;
  }
  function shopRow(o) {
    o = Object.assign({ w: 16, h: 6.5, d: 8, color: "#ede2cc", signs: ["بقالة", "مغسلة", "صيدلية"], seed: 4 }, o || {});
    const g = new T.Group(), r = rng(o.seed);
    const wallM = toon(o.color, { map: texRep("plaster", o.w / 4, o.h / 4) }), glassM = toon("#3f5f7c", { emissive: "#29435c", ei: 0.4 }), frame = toon("#5a5e66");
    g.add(box(o.w, o.h, o.d, wallM, [0, o.h / 2, -o.d / 2]));
    const n = o.signs.length, cw = o.w / n;
    const cols = [["#1d5c9e", "#ffffff"], ["#b8312b", "#ffffff"], ["#1f7a4f", "#ffffff"], ["#e0a526", "#2a1e10"]];
    o.signs.forEach((txt, i) => {
      const x = -o.w / 2 + cw * (i + 0.5), c = cols[(i + o.seed) % cols.length];
      g.add(box(cw - 0.7, 2.6, 0.1, glassM, [x, 1.4, 0.04], { cast: false }));
      g.add(box(cw - 0.5, 0.08, 0.14, frame, [x, 2.74, 0.06])); g.add(box(0.08, 2.7, 0.14, frame, [x, 1.4, 0.07], { cast: false }));
      const s = sign({ text: txt, w: cw - 0.6, h: 0.9, bg: c[0], fg: c[1], border: "#f4ead2" }); s.position.set(x, 3.4, 0.12); g.add(s);
      const aw = mesh(new T.BoxGeometry(cw - 0.4, 0.06, 1.0), toon(r() < 0.5 ? "#e9e2d0" : "#cfd8dc"), { p: [x, 2.95, 0.55], r: [0.22, 0, 0] }); g.add(aw);
    });
    for (let i = 0; i < 3; i++) { const a = acUnit(); a.position.set(-o.w / 2 + 2 + i * (o.w - 4) / 2, o.h - 1.5, 0.2); g.add(a); }
    g.add(box(o.w + 0.2, 0.22, o.d + 0.2, toon("#cbb38c"), [0, o.h + 0.1, -o.d / 2]));
    return g;
  }

  // ---------- places ----------
  const places = {}, anchors = {};
  function addAnchors(name, list) { anchors[name] = list; }
  function build(name) {
    const g = new T.Group(); g.name = name;
    const add = (o, x, y, z, ry) => { o.position.set(x, y || 0, z); if (ry) o.rotation.y = ry; g.add(o); return o; };
    if (name === "street") {
      g.add(ground(500, 500, toon("#e4cc98", { map: texRep("sand", 120, 120) }), [0, -0.02, 0]));
      g.add(ground(260, 13.5, toon("#ffffff", { map: texRep("asphalt", 40, 2.1) }), [0, 0, 5.25]));
      const paint = basic("#f1eee6"), yel = basic("#e9c547");
      for (let x = -120; x < 120; x += 5) g.add(ground(2.4, 0.14, paint, [x, 0.012, 5.9]));
      g.add(ground(260, 0.12, yel, [0, 0.012, -0.95]));
      for (const z of [-1.55, 12.05]) {
        g.add(box(260, 0.16, 0.24, toon("#ffffff", { map: texRep("curb", 130, 1) }), [0, 0.08, z]));
      }
      g.add(box(260, 0.15, 3.4, toon("#ffffff", { map: texRep("pavers", 70, 1) }), [0, 0.075, -3.35], { cast: false }));
      g.add(box(260, 0.15, 3.4, toon("#ffffff", { map: texRep("pavers", 70, 1) }), [0, 0.075, 13.85], { cast: false }));
      // the near side (behind the parked car): houses with walls
      const hc = ["#e8d6b4", "#efe5d2", "#dcc39b", "#e9dcc6"];
      for (let i = -6; i <= 6; i++) add(house({ w: 11, h: 6.6 + (i % 2) * 0.8, color: hc[(i + 12) % 4], seed: 10 + i, gate: ["#2f5a4a", "#6b3b2a", "#3a4d6b"][(i + 12) % 3] }), i * 12.5, 0, -8.6);
      // the far side: a row of shops with Arabic signs
      const rows = [["بقالة الحي", "مغسلة", "صيدلية"], ["مطعم", "حلاق", "قطع غيار"], ["مخبز", "خياط", "جوالات"]];
      for (let i = -4; i <= 4; i++) add(shopRow({ w: 17, signs: rows[(i + 9) % 3], seed: i + 9, color: hc[(i + 13) % 4] }), i * 18, 0, 16.0, Math.PI);
      for (let i = -9; i <= 9; i++) { add(palm({ h: 6 + (i % 3) * 0.6, seed: 30 + i }), i * 8 + 2, 0.15, -3.2); }
      for (let i = -9; i <= 9; i += 2) add(palm({ h: 6.2 + (i % 2) * 0.5, seed: 60 + i }), i * 8 - 2, 0.15, 14.2);
      for (let i = -6; i <= 6; i++) add(lamp(), i * 16 + 6, 0.15, -2.0, -Math.PI / 2);
      const st = sign({ text: "شارع النخيل", sub: "حي النسيم", w: 2.2, h: 0.75, bg: "#1d5c9e", border: "#f1f1f1", post: 2.4 }); add(st, -5.5, 2.75, -2.2);
      addAnchors("street", { car: { x: 0, z: 0.25 }, "car-front": { x: 3.3, z: 1.7 }, "car-side": { x: 0.4, z: 2.3 }, "car-back": { x: -3.3, z: 1.7 }, "car-pipe": { x: 0.75, z: 1.2 },
        sidewalk: { x: 2.5, z: -3 }, gate: { x: 2.4, z: -4.6 }, road: { x: 2, z: 5 }, "buyer-car": { x: -7.2, z: 0.25 }, "buyer-side": { x: -7.0, z: 2.3 }, sign: { x: -5.5, z: -1.6 } });
    } else if (name === "workshop") {
      g.add(ground(500, 500, toon("#e2c68f", { map: texRep("sand", 120, 120) }), [0, -0.02, 0]));
      g.add(ground(40, 24, toon("#ffffff", { map: texRep("concrete", 10, 6) }), [0, 0, 2]));
      const wallM = toon("#efe4cd", { map: texRep("plaster", 5, 2) }), band = toon("#2f5f9a"), roofM = toon("#b5482e"), inner = toon("#d9d3c6", { map: texRep("plaster", 4, 2) });
      g.add(box(18, 6, 0.4, inner, [0, 3, -6]));
      g.add(box(0.4, 6, 8, wallM, [-9, 3, -2])); g.add(box(0.4, 6, 8, wallM, [9, 3, -2]));
      g.add(box(18.8, 0.3, 9, roofM, [0, 6.1, -2.2]));
      for (const x of [-9, -0.2, 9]) { g.add(box(0.8, 6, 0.6, wallM, [x, 3, 2])); g.add(box(0.84, 1.0, 0.64, band, [x, 0.5, 2])); }
      g.add(box(18.8, 1.5, 0.6, wallM, [0, 5.3, 2])); g.add(box(18.84, 0.22, 0.66, band, [0, 4.62, 2]));
      const shut = toon("#c3c7cc", { map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = "#c9cdd2"; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { c.fillStyle = "#a7acb3"; c.fillRect(0, y, w, 5); c.fillStyle = "#dde0e4"; c.fillRect(0, y + 6, w, 3); } }, [4, 1]) });
      for (const x of [-4.6, 4.4]) g.add(box(8.1, 0.9, 0.12, shut, [x, 4.05, 2.05]));
      g.add(ground(17.6, 7.6, toon("#a39d94", { map: texRep("concrete", 4, 2) }), [0, 0.01, -2]));
      const ws = sign({ text: "ورشة أبو سعد", sub: "كهرباء وتكييف سيارات", w: 4.4, h: 1.5, bg: "#c0322b", border: "#f6e7c1" }); add(ws, -0.2, 5.3, 2.36);
      const board = new T.Group(); board.add(box(5, 2.2, 0.08, toon("#5a5248"), [0, 0, 0]));
      const toolM = toon("#c9cdd2"); for (let i = 0; i < 9; i++) board.add(box(0.08, 0.5 + (i % 3) * 0.2, 0.05, toolM, [-2 + i * 0.5, 0.1, 0.07]));
      add(board, -4.5, 2.6, -5.7);
      add(tires({ n: 5 }), 7.4, 0, 3.4); add(tires({ n: 3 }), 6.6, 0, 3.9); add(tires({ n: 4 }), -7.6, 0, 3.8);
      add(barrel(), -7.6, 0, -4.4); add(barrel({ color: "#c8312c" }), -6.9, 0, -4.9); add(toolbox(), 2.6, 0, -5.4);
      const lift = new T.Group(), ly = toon("#e0b12a"); lift.add(box(0.3, 3.2, 0.3, ly, [-1.9, 1.6, 0])); lift.add(box(0.3, 3.2, 0.3, ly, [1.9, 1.6, 0])); lift.add(box(4.1, 0.16, 2.2, ly, [0, 1.25, 0]));
      const onLift = car({ color: "#e8e3d8", plate: "ر ي ض ٤٤٤١" }); onLift.position.set(0, 1.33, 0); lift.add(onLift);
      add(lift, 4.4, 0, -2.6);
      const lampIn = toon("#fff6d6", { emissive: "#fff0c0", ei: 1.0 }); for (const x of [-4.5, 4.5]) g.add(box(2.4, 0.08, 0.3, lampIn, [x, 5.9, -2], { cast: false }));
      for (let i = -3; i <= 3; i++) if (i) add(palm({ h: 6.4, seed: 90 + i }), i * 7.5, 0, 9 + (i % 2) * 2);
      const pole = sign({ text: "مفتوح", w: 1.4, h: 0.55, bg: "#1f7a4f", border: "#f2f2f2", post: 1.6 }); add(pole, -10.6, 1.9, 4.2, 0.4);
      addAnchors("workshop", { door: { x: 1.2, z: 3.8 }, inside: { x: 2, z: -0.5 }, car: { x: -4.4, z: -1.0 }, "car-side": { x: -4.2, z: 1.4 }, yard: { x: 1, z: 6 }, sign: { x: -0.2, z: 2.6 }, tires: { x: 7.2, z: 3.2 }, lift: { x: 4.4, z: -2.6 } });
    } else if (name === "house" || name === "room") {
      g.add(ground(40, 40, toon("#ffffff", { map: texRep("tile", 10, 10) }), [0, 0, 0]));
      const wallM = toon("#efe4cf", { map: texRep("plaster", 3, 1) }), trimM = toon("#c9a77a");
      g.add(box(14, 4, 0.3, wallM, [0, 2, -4])); g.add(box(0.3, 4, 10, wallM, [-7, 2, 1])); g.add(box(0.3, 4, 10, wallM, [7, 2, 1]));
      g.add(box(14, 0.18, 0.4, trimM, [0, 0.09, -3.85]));
      g.add(ground(5, 3.4, toon("#ffffff", { map: tex("rug") }), [0, 0.012, 0]));
      const sofaM = toon("#b8312b"); g.add(box(4.2, 0.45, 0.9, sofaM, [0, 0.35, -3.2])); g.add(box(4.2, 0.6, 0.25, sofaM, [0, 0.8, -3.6]));
      for (const x of [-2.2, 2.2]) g.add(box(0.5, 0.5, 0.9, toon("#f2e3c0"), [x, 0.55, -3.2]));
      const win = new T.Group(); win.add(box(2.2, 1.7, 0.1, toon("#6d553e"), [0, 0, 0])); win.add(box(1.9, 1.45, 0.12, toon("#9fd0f2", { emissive: "#bfe4ff", ei: 0.5 }), [0, 0, 0.02], { cast: false }));
      win.position.set(-3.6, 2.2, -3.83); g.add(win);
      const t = table({ w: 1.6, d: 0.8, h: 0.45, color: "#8a5a2b" }); t.position.set(0, 0, -1.4); g.add(t);
      const ac = acUnit(); ac.position.set(3.4, 3.2, -3.65); g.add(ac);
      const tv = box(1.8, 1.0, 0.08, toon("#1c1c1f"), [3.5, 1.7, -3.8]); g.add(tv);
      g.add(box(30, 0.3, 30, toon("#f3ead8"), [0, 4.15, 0], { cast: false }));
      addAnchors(name, { center: { x: 0, z: 0 }, sofa: { x: 0, z: -2.4 }, window: { x: -3.6, z: -2.6 }, door: { x: 5.5, z: 2 }, table: { x: 0, z: -0.6 } });
    } else if (name === "shop" || name === "souq") {
      g.add(ground(300, 300, toon("#e4cc98", { map: texRep("sand", 80, 80) }), [0, -0.02, 0]));
      g.add(ground(60, 20, toon("#ffffff", { map: texRep("pavers", 15, 5) }), [0, 0, 0]));
      const cols = ["#c8452e", "#1f6f8f", "#d9a426", "#2f7a4f"];
      for (let i = -3; i <= 3; i++) { const t2 = tent({ color: cols[(i + 4) % 4] }); t2.position.set(i * 3.6, 0, -3 + (i % 2) * 0.4); g.add(t2); }
      for (let i = -3; i <= 3; i++) { const t2 = tent({ color: cols[(i + 6) % 4] }); t2.position.set(i * 3.6 + 1.8, 0, 6.5); t2.rotation.y = Math.PI; g.add(t2); }
      const sg = sign({ text: "سوق الزل", w: 3.6, h: 0.9, bg: "#7a3b1d", border: "#f2dfb5", post: 2.6 }); sg.position.set(-8, 3.1, 1.6); g.add(sg);
      for (let i = -4; i <= 4; i++) { const p = palm({ h: 6, seed: 120 + i }); p.position.set(i * 9, 0, -9); g.add(p); }
      const bh = shopRow({ w: 30, signs: ["عطور", "تمور", "بشوت", "قهوة"], seed: 2 }); bh.position.set(0, 0, -11); g.add(bh);
      addAnchors(name, { center: { x: 0, z: 1.5 }, stall: { x: 0, z: -1.2 }, sign: { x: -8, z: 2.2 } });
    } else if (name === "desert") {
      const geo = new T.PlaneGeometry(500, 500, 120, 120), pos = geo.attributes.position, r = rng(8);
      for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), d = Math.hypot(x, y); pos.setZ(i, d < 12 ? 0 : Math.min(1, (d - 12) / 40) * (2.5 * Math.sin(x * 0.045) * Math.cos(y * 0.035) + 2.5 + 1.2 * Math.sin(x * 0.11 + y * 0.07))); }
      geo.computeVertexNormals();
      const m = mesh(geo, toon("#e2b979", { map: texRep("sand", 90, 90) }), { r: [-Math.PI / 2, 0, 0] }); m.castShadow = false; g.add(m);
      for (let i = 0; i < 9; i++) { const p = palm({ h: 5 + r() * 2, seed: 140 + i }); p.position.set(-30 + i * 7 + r() * 3, 0, -26 - r() * 8); g.add(p); }
      const t3 = tent({ color: "#3b2a1e", w: 5, d: 3.6 }); t3.position.set(-6, 0, -6); g.add(t3);
      addAnchors("desert", { center: { x: 0, z: 0 }, tent: { x: -6, z: -3 }, far: { x: 8, z: -10 } });
    } else if (name === "sea") {
      g.add(ground(400, 200, toon("#e4cc98", { map: texRep("sand", 90, 45) }), [0, -0.02, -95]));
      const w = mesh(new T.PlaneGeometry(500, 300, 1, 1), toon("#ffffff", { map: texRep("water", 60, 36), emissive: "#2a8fbf", ei: 0.25 }), { r: [-Math.PI / 2, 0, 0], cast: false });
      w.position.set(0, -0.25, 148); g.add(w); g.userData.water = w;
      const d = dhow(); d.position.set(4, -0.6, 22); d.rotation.y = 0.5; g.add(d);
      for (let i = -5; i <= 5; i++) { const p = palm({ h: 6, seed: 160 + i }); p.position.set(i * 8, 0, -8 - (i % 2) * 3); g.add(p); }
      addAnchors("sea", { shore: { x: 0, z: 0 }, dhow: { x: 4, z: 18 }, sand: { x: -3, z: -4 } });
    } else if (name === "classroom") {
      g.add(ground(40, 40, toon("#ffffff", { map: texRep("wood", 12, 12) }), [0, 0, 0]));
      const wallM = toon("#e7efe9", { map: texRep("plaster", 3, 1) });
      g.add(box(16, 4, 0.3, wallM, [0, 2, -5])); g.add(box(0.3, 4, 14, wallM, [-8, 2, 1])); g.add(box(0.3, 4, 14, wallM, [8, 2, 1]));
      const b = plane(5, 1.8, toon("#ffffff", { map: tex("board") }), [0, 2.1, -4.83]); g.add(b);
      for (let r2 = 0; r2 < 3; r2++) for (let c = -2; c <= 2; c++) { const t2 = table({ w: 1.0, d: 0.6, h: 0.72, color: "#b98a52" }); t2.position.set(c * 2.2, 0, -1 + r2 * 2.2); g.add(t2); const ch = chair(); ch.position.set(c * 2.2, 0, -0.4 + r2 * 2.2); ch.rotation.y = Math.PI; g.add(ch); }
      addAnchors("classroom", { board: { x: 1.8, z: -3.8 }, center: { x: 0, z: 0.6 }, desk: { x: 0, z: -0.4 } });
    } else {
      g.add(ground(500, 500, toon("#e4cc98", { map: texRep("sand", 120, 120) }), [0, -0.02, 0]));
      addAnchors(name, { center: { x: 0, z: 0 } });
    }
    places[name] = g; scene.add(g);
    return g;
  }
  function place(name) {
    if (!places[name]) build(name);
    for (const k of Object.keys(places)) places[k].visible = k === name;
    return places[name];
  }
  function anchor(placeName, name) {
    if (!places[placeName]) { build(placeName); places[placeName].visible = false; }
    const a = (anchors[placeName] || {})[name];
    return a ? { x: a.x, z: a.z, y: a.y || 0 } : null;
  }
  const PROPS = { car, can, palm, lamp, sign, tires, barrel, toolbox, table, chair, puddle, ac: acUnit, dhow, tent,
    box: (o) => { o = Object.assign({ w: 1, h: 1, d: 1, color: "#c9a77a" }, o || {}); const g = new T.Group(); g.add(box(o.w, o.h, o.d, toon(o.color), [0, o.h / 2, 0])); return g; },
    ball: (o) => { o = Object.assign({ r: 0.5, color: "#d9312c" }, o || {}); const g = new T.Group(); g.add(mesh(new T.SphereGeometry(o.r, 20, 14), toon(o.color), { p: [0, o.r, 0] })); return g; },
    cylinder: (o) => { o = Object.assign({ r: 0.5, h: 1, color: "#8f8f8f" }, o || {}); const g = new T.Group(); g.add(cyl(o.r, o.r, o.h, 24, toon(o.color), [0, o.h / 2, 0])); return g; },
    house: (o) => house(o), shops: (o) => shopRow(o) };
  function prop(type, o) { const f = PROPS[type]; if (!f) return null; const g = f(o || {}); g.userData.type = type; return g; }

  window.World = { init, setTime, place, anchor, prop, follow, toon, signTex, rng, TIMES, get sun() { return sun; }, get time() { return cur; }, propTypes: Object.keys(PROPS), placeNames: ["street", "workshop", "house", "room", "shop", "souq", "desert", "sea", "classroom", "blank"] };
})();
/* English footer: the world kit of «ستيكمان خام»: toon materials, time-of-day light and sky, the places (street, workshop, house, room, souq, desert, sea, classroom) and the props (car, can, palm, lamp, sign, tires, barrel, dhow, tent ...), all built from primitives in code. */
