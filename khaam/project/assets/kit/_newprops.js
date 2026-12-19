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
