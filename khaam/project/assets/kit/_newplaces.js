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
