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
