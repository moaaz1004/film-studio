/* «ستيكمان خام» — the film: turns the built plan (window.FILM) into one frame for a given time.
 * Shots cut on the words; each shot names a place, the time of day, a camera, the people with their faces and poses,
 * marks, and optionally a paper insert. Captions show ONE word at a time, on the spoken word.
 *   Film.mount(glCanvas, paperCanvas, capEl);  Film.renderAt(t)
 */
(function () {
  "use strict";
  const T = THREE;
  const SIZES = {
    face: { d: 2.1, fov: 32, ap: 2.6 }, close: { d: 3.1, fov: 34, ap: 2.4, y: 1.18 }, medium: { d: 4.6, fov: 36, ap: 2.1, y: 1.0 },
    wide: { d: 8.5, fov: 40, ap: 1.3, y: 1.3 }, vwide: { d: 15, fov: 42, ap: 0.7, y: 2.2 }, detail: { d: 0.62, fov: 32, ap: 5.5 }, macro: { d: 0.34, fov: 30, ap: 8 },
  };
  const RES = { face: 2.4, close: 1.7, medium: 1.25, wide: 1, vwide: 1, detail: 1.25, macro: 1.25 };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const ease = (u) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(u, 0, 1));
  const back = (u) => { u = clamp(u, 0, 1); const s = 1.7, k = s + 1; return 1 + k * Math.pow(u - 1, 3) + s * Math.pow(u - 1, 2); };
  const strip = (s) => String(s || "").replace(/[ً-ٰٟـ]/g, "").replace(/[،؛؟.,:;!?"«»()\[\]…\-–—]/g, "").trim();

  let F, scene, cam, glCv, paperCv, capEl, capCtx, people = {}, props = {}, shotMarks = [], drip = null, lastPlace = null;

  function mount(gl, paper, cap) {
    F = window.FILM; glCv = gl; paperCv = paper; capEl = cap; capCtx = cap.getContext("2d");
    Engine.init(gl, { taps: F.quality === "draft" ? 14 : 28, samples: F.quality === "draft" ? 0 : 4 });
    scene = new T.Scene();
    cam = new T.PerspectiveCamera(36, 1080 / 1920, 0.05, 900);
    World.init(scene);
    if (F.exposure) World.EXPOSURE = F.exposure;
    Paper.init(paper);
    const used = new Set((F.shots || []).filter((s) => !s.insert).map((s) => s.place || "street"));
    for (const p of F.props || []) used.add(p.place || "street");
    for (const name of used) World.place(name);
    for (const [id, look] of Object.entries(F.cast || {})) { const p = People.make(look); p.obj.visible = false; scene.add(p.obj); people[id] = p; }
    for (const p of F.props || []) {
      const obj = World.prop(p.type, p.opts || {}); if (!obj) continue;
      const g = World.place(p.place || "street"); g.add(obj); props[p.id] = { def: p, obj };
      placeProp(props[p.id], p);
    }
    (F.shots || []).forEach((s, i) => {
      shotMarks[i] = (s.marks || []).map((m) => { const mk = Paper.mark(m.type); mk.mesh.visible = false; scene.add(mk.mesh); return Object.assign({ def: m }, mk); });
    });
    if (F.drip) {
      const pd = World.prop("puddle", { r: 1, seed: 5 }); const dropM = new T.MeshBasicMaterial({ color: "#8fd0f5" });
      const d = new T.Mesh(new T.SphereGeometry(0.03, 10, 8), dropM); d.scale.y = 1.5;
      const ringM = new T.MeshBasicMaterial({ color: "#e9f7ff", transparent: true, opacity: 0.8, depthWrite: false, side: T.DoubleSide });
      const rg = new T.Mesh(new T.RingGeometry(0.85, 1, 32), ringM); rg.rotation.x = -Math.PI / 2;
      const car = props[F.drip.car]; const g = car ? car.obj.parent : scene;
      g.add(pd); g.add(d); g.add(rg); drip = { pd, d, rg, car, ringM };
    }
    lastPlace = null;
  }

  function anchorOf(place, at) {
    if (Array.isArray(at)) return { x: at[0], z: at[1], y: at[2] || 0 };
    if (typeof at === "string") {
      if (props[at]) { const o = props[at].obj; return { x: o.position.x, z: o.position.z, y: o.position.y }; }
      const a = World.anchor(place, at); if (a) return a;
    }
    return { x: 0, z: 0, y: 0 };
  }
  function placeProp(p, d, t, u) {
    const a = anchorOf(d.place || "street", d.at || [0, 0]);
    p.obj.position.set(a.x + (d.dx || 0), (d.y != null ? d.y : a.y), a.z + (d.dz || 0));
    p.obj.rotation.y = ((d.rot || 0) * Math.PI) / 180;
    if (d.scale) p.obj.scale.setScalar(d.scale);
    // a prop that arrives during the shot (a car pulling up): it starts `move` metres away and eases in by w1
    if (d.move && u != null) { const w0 = d.w0 || 0, w1 = d.w1 || 0.7, k = 1 - Math.pow(1 - clamp((u - w0) / Math.max(0.01, w1 - w0), 0, 1), 3); p.obj.position.x += d.move[0] * (1 - k); p.obj.position.z += (d.move[1] || 0) * (1 - k); }
    p.obj.visible = !d.hide && !(d.fromT != null && t != null && t < d.fromT - 1e-3);
  }

  function shotAt(t) {
    const S = F.shots; let i = 0;
    for (let k = 0; k < S.length; k++) if (t >= S[k].t0) i = k;
    return i;
  }

  // the subject a camera looks at
  function subject(s, on, size) {
    const z = SIZES[size] || SIZES.medium;
    if (Array.isArray(on) && typeof on[0] === "number") return { p: new T.Vector3(on[0], on[1], on[2]), spread: 0 };
    const ids = Array.isArray(on) ? on : [on];
    const pts = [];
    let box = null;
    for (const id of ids) {
      if (people[id]) {
        const p = people[id], y = size === "face" ? p.headY : size === "close" ? Math.min(p.headY - 0.12, z.y) : (z.y || 1) * p.look.size;
        pts.push(new T.Vector3(p.obj.position.x, y, p.obj.position.z));
      } else if (props[id]) {
        const o = props[id].obj, b = new T.Box3().setFromObject(o), c = b.getCenter(new T.Vector3());
        pts.push(c); if (ids.length === 1) box = b.getSize(new T.Vector3());
      } else if (typeof id === "string") { const a = World.anchor(s.place || "street", id); if (a) pts.push(new T.Vector3(a.x, (z.y || 1), a.z)); }
    }
    if (!pts.length) pts.push(new T.Vector3(0, 1, 0));
    const c = pts.reduce((a, b) => a.add(b), new T.Vector3()).multiplyScalar(1 / pts.length);
    let spread = 0; for (const p of pts) spread = Math.max(spread, Math.hypot(p.x - c.x, p.z - c.z));
    return { p: c, spread, box };
  }

  function placeCamera(s, u, t) {
    const C = s.cam || {}, size = C.size || "medium", Z = SIZES[size] || SIZES.medium;
    const sub = subject(s, C.on || (s.people && s.people[0] && s.people[0].id) || "car", size);
    const P = sub.p.clone(); if (C.y != null) P.y = C.y; if (C.lift) P.y += C.lift;
    let d = Z.d * (C.dist || 1) + sub.spread * 1.6 * (size === "face" || size === "close" ? 1.4 : 1);
    // detail and macro show a single prop whole, whatever its size (a can, a loaf, a phone): never closer than it fits
    if ((size === "detail" || size === "macro") && sub.box) {
      const fv = ((C.fov || Z.fov) * Math.PI) / 360, fh = Math.atan(Math.tan(fv) * (1080 / 1920)), b = sub.box;
      d = Math.max(d, Math.max(Math.max(b.x, b.z) / 2 / Math.tan(fh), b.y / 2 / Math.tan(fv)) / 0.8);
    }
    let yaw = ((C.angle || 0) * Math.PI) / 180, side = 0, up = 0, fovK = 1;
    const e = ease(u), mv = C.move || "still";
    const sp = C.speed != null ? C.speed : 1, e2 = ease(clamp(u * sp, 0, 1));
    if (mv === "push") d *= 1 - 0.2 * e;
    else if (mv === "pull") d *= 0.8 + 0.2 * e;
    else if (mv === "still") d *= 1 - 0.04 * e;
    else if (mv === "left") side = -0.14 * d * (e - 0.5) * 2;
    else if (mv === "right") side = 0.14 * d * (e - 0.5) * 2;
    else if (mv === "up") up = 0.18 * d * (e - 0.5) * 2;
    else if (mv === "down") up = -0.18 * d * (e - 0.5) * 2;
    else if (mv === "orbit") yaw += ((C.orbit || 16) * Math.PI / 180) * (e - 0.5) * 2;
    else if (mv === "crash") d *= 1 - 0.32 * back(clamp(u / 0.35, 0, 1));
    else if (mv === "dolly") { d *= 1 - 0.34 * e2; up -= 0.10 * d * (1 - e2); }
    else if (mv === "dolly-out") { d *= 0.72 + 0.28 * e2; up += 0.08 * d * e2; }
    else if (mv === "truck") { side = 0.34 * d * (e2 - 0.5) * 2; }
    else if (mv === "crane") { up = 0.55 * d * (e2 - 0.5) * 2; d *= 1 - 0.06 * e2; }
    else if (mv === "crane-down") { up = -0.55 * d * (e2 - 0.5) * 2; d *= 1 - 0.06 * e2; }
    else if (mv === "pushfov") { d *= 1 - 0.30 * e2; fovK = 1 - 0.22 * e2; }
    else if (mv === "handheld") { d *= 1 - 0.07 * e2; }
    else if (mv === "whip") { const w = clamp(u / 0.32, 0, 1); yaw += ((C.from != null ? C.from : 42) * Math.PI / 180) * (1 - ease(w)); side += 0.25 * d * (1 - ease(w)); }
    else if (mv === "ots") { side = 0.42 + 0.10 * e2; up += 0.10 * d * 0.2; }
    const h = C.height || "eye";
    let camY = h === "low" ? Math.max(0.3, P.y * 0.3) : h === "ground" ? 0.12 : h === "high" ? P.y + d * 0.55 : h === "top" ? P.y + d * 1.05 : P.y + (size === "face" ? 0.02 : 0.08 * d / 4);
    camY += up;
    const vy = camY - P.y, horiz = Math.sqrt(Math.max(0.04, d * d - vy * vy));
    const dir = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), lat = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    cam.position.set(P.x + dir.x * horiz + lat.x * side, camY, P.z + dir.z * horiz + lat.z * side);
    const look = P.clone().addScaledVector(lat, side * 0.6);
    if (C.handheld || mv === "handheld") { const k = (C.handheld || 1) * 0.006 * d; cam.position.x += Math.sin(t * 0.9) * k + Math.sin(t * 2.7) * k * 0.4; cam.position.y += Math.cos(t * 1.1) * k + Math.cos(t * 3.1) * k * 0.3; }
    if (mv === "shake" || C.shake) { const a = clamp(1 - u * 2.2, 0, 1) * 0.022 * d; cam.position.x += Math.sin(t * 71) * a; cam.position.y += Math.sin(t * 53 + 1) * a; }
    cam.fov = (C.fov || Z.fov) * fovK; cam.near = Math.max(0.02, d * 0.03); cam.far = 900; cam.updateProjectionMatrix();
    cam.lookAt(look);
    if (C.roll) cam.rotateZ((C.roll * Math.PI) / 180);
    return { P, d, size, Z };
  }

  function renderAt(t) {
    if (!F) return;
    const i = shotAt(t), s = F.shots[i], u = clamp((t - s.t0) / Math.max(0.01, s.t1 - s.t0), 0, 1);
    // captions: one word at a time
    caption(t);
    if (s.insert) {
      paperCv.style.visibility = "visible"; glCv.style.visibility = "hidden";
      // cards in a row: a card already on the paper in the shot before stays (it slides to its new place, no re-pop)
      const pv = i > 0 ? F.shots[i - 1].insert : null;
      if (s.insert.kind === "cards" && pv && pv.kind === "cards" && !s.insert._carried) {
        const pc = pv.cards || [];
        (s.insert.cards || []).forEach((cd) => { const j = pc.findIndex((x) => x.word === cd.word); if (j >= 0) { cd.stay = true; cd.fromX = pc.length === 1 ? 540 : j ? 300 : 780; } });
        s.insert._carried = true;
      }
      Paper.insert(s.insert.kind, s.insert, u, t);
      return;
    }
    paperCv.style.visibility = "hidden"; glCv.style.visibility = "visible";
    const place = s.place || "street";
    if (place !== lastPlace) { World.place(place); lastPlace = place; }
    const tm = World.setTime(s.time || "noon", s.timeLapse ? ease(u) : (s.timeMix || 0), s.timeTo);
    if (World.tick) World.tick(t, u, s);
    // per-shot prop changes
    for (const [id, p] of Object.entries(props)) {
      const ov = (s.set || {})[id];
      placeProp(p, ov ? Object.assign({}, p.def, ov) : p.def, t, u);
      if (p.obj.userData.drops) {
        const sw = ov && ov.sweat != null ? ov.sweat : 1;
        animateCan(p.obj, t, typeof sw === "object" ? clamp((t - sw.from) / (sw.dur || 0.8), 0, 1) : sw);
      }
    }
    // people
    for (const id of Object.keys(people)) people[id].obj.visible = false;
    for (const pd of s.people || []) {
      const p = people[pd.id]; if (!p) continue;
      let a = anchorOf(place, pd.at || [0, 0]), walk = null;
      if (pd.to) {
        const b = anchorOf(place, pd.to), w0 = pd.w0 || 0, w1 = pd.w1 == null ? 1 : pd.w1, k = clamp((u - w0) / Math.max(0.01, w1 - w0), 0, 1);
        const dist = Math.hypot(b.x - a.x, b.z - a.z) * k;
        a = { x: a.x + (b.x - a.x) * ease(k), z: a.z + (b.z - a.z) * ease(k), y: 0 };
        if (k > 0 && k < 1) walk = (dist / (pd.pose === "run" ? 1.4 : 0.85)) % 1;
      }
      p.obj.position.set(a.x + (pd.dx || 0), 0, a.z + (pd.dz || 0));
      p.obj.visible = true;
    }
    const sub = placeCamera(s, u, t);
    for (const pd of s.people || []) {
      const p = people[pd.id]; if (!p) continue;
      let look = pd.look;
      if (typeof look === "string") {
        if (look === "cam") look = [0, 0]; else if (look === "up") look = [0.2, -0.8]; else if (look === "down") look = [0, 0.7];
        else if (look === "l" || look === "r") look = [look === "l" ? -0.85 : 0.85, 0];
        else { const o = people[look] || props[look]; if (o) { const a = (o.obj || o).position.clone().project(cam), b = p.obj.position.clone().project(cam); look = [clamp((a.x - b.x) * 6, -0.9, 0.9), 0.05]; } else look = null; }
      }
      const walking = pd.to && (() => { const w0 = pd.w0 || 0, w1 = pd.w1 == null ? 1 : pd.w1; return u > w0 && u < w1; })();
      const ph = walking ? ((t * (pd.pose === "run" ? 2.6 : 1.6)) % 1) : null;
      p.set({ pose: pd.pose || (walking ? "walk" : "stand"), face: pd.face || "neutral", turn: pd.turn || 0, look, talk: !!pd.talk, hold: pd.hold, side: pd.side, sweat: pd.sweat,
        walk: ph, res: RES[sub.size] || 1 }, t, cam.position, World.sun.userData.dir, tm.tint);
      const br = 1 + 0.012 * Math.sin(t * 2.4 + p.look.seed); p.obj.scale.set(1, br, 1);
      if (pd.jump) p.obj.position.y = Math.max(0, Math.sin(clamp((u - (pd.jump || 0)) / 0.18, 0, 1) * Math.PI)) * 0.25;
    }
    // marks
    shotMarks.forEach((list, k) => list.forEach((m) => {
      if (k !== i) { m.mesh.visible = false; return; }
      const d = m.def, at = d.at || 0, age = d.atT != null ? t - d.atT : (t - s.t0) - at * (s.t1 - s.t0) * (at <= 1 ? 1 : 0) - (at > 1 ? at : 0);
      if (age < 0) { m.mesh.visible = false; return; }
      // a sticker left at its default size fits the frame: smaller in detail and macro shots, closer to its prop, and
      // not pushed into the lens (a size, y or dy you set is used as it is)
      const small = d.size == null ? (sub.size === "detail" ? 0.3 : sub.size === "macro" ? 0.2 : 1) : 1;
      let pos;
      if (people[d.on]) {
        const p = people[d.on], DEFM = { "!": [-0.12, 0.62], "?": [-0.05, 0.62], sweat: [-0.42, -0.6], anger: [-0.15, 0.55], zzz: [0.1, 0.5] }, dm = DEFM[d.type] || [0.28, 0];
        const tight = sub.size === "face" ? 0.45 : sub.size === "close" ? 0.72 : 1;   // keep marks inside a close frame
        // in a tight frame a mark sits beside the head (not above it, where the frame cuts it)
        const up = (d.type === "!" || d.type === "?" || d.type === "anger" || d.type === "zzz") && tight < 1;
        const dy = d.dy != null ? d.dy : up ? -0.34 : dm[0] * (tight < 1 ? 0.8 : 1), side = d.side != null ? d.side : up ? 0.66 * tight + 0.12 : dm[1] * tight;
        pos = p.obj.position.clone(); pos.y = p.height + dy;
        const yaw = Math.atan2(cam.position.x - pos.x, cam.position.z - pos.z);
        pos.add(new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(side * p.height * 0.33));
        // a close frame: keep the mark inside the picture (at most 38% of the half-width from the centre, under the top)
        if (tight < 1 && d.dy == null && d.side == null) {
          const q = pos.clone().project(cam), lim = 0.62, top = 0.7;
          if (Math.abs(q.x) > lim || q.y > top) { q.x = Math.max(-lim, Math.min(lim, q.x)); q.y = Math.min(top, q.y); pos.copy(q.unproject(cam)); }
        }
      }
      else if (props[d.on]) { const o = props[d.on].obj; const b = new T.Box3().setFromObject(o); pos = b.getCenter(new T.Vector3()); pos.y = d.y != null ? d.y : b.max.y + 0.25 * small; if (d.dx) pos.x += d.dx; if (d.dz) pos.z += d.dz; }
      else if (Array.isArray(d.on)) pos = new T.Vector3(d.on[0], d.on[1], d.on[2]);
      else pos = sub.P.clone().add(new T.Vector3(0, 0.6, 0));
      pos.addScaledVector(cam.position.clone().sub(pos).normalize(), small < 1 ? Math.min(0.3, cam.position.distanceTo(pos) * 0.15) : 0.3);
      const k2 = m.set(u, t, age), size = (d.size || (d.type === "ring" ? 0.8 : 0.42) * small) * (sub.size === "face" ? 0.75 : 1);
      m.mesh.visible = true; m.mesh.position.copy(pos);
      if (d.type === "arrow") m.mesh.position.y += Math.sin(age * 9) * 0.05;
      m.mesh.scale.setScalar(Math.max(0.001, size * k2));
      m.mesh.quaternion.copy(cam.quaternion);
      if (d.type === "sweat") m.mesh.position.y -= Math.min(age, 1.2) * 0.1;
    }));
    // the drip under the car and its puddle
    if (drip && drip.car) {
      const D = F.drip, car = drip.car.obj, show = (D.always || !!s.drip) && car.visible;   // the puddle stays once it is there
      drip.pd.visible = drip.d.visible = drip.rg.visible = show && D.grow != null;
      if (show) {
        const pipe = car.userData.pipe.clone().applyMatrix4(new T.Matrix4().makeRotationY(car.rotation.y)).add(car.position);
        const r = growAt(D.grow || [[0, 0.4]], t);
        drip.pd.position.set(pipe.x + 0.05, 0.005, pipe.z + 0.28 * Math.min(1, r)); drip.pd.scale.set(r, 1, r);
        const per = D.every || 0.6, ph = ((t - (D.from || 0)) / per) % 1, fall = clamp(ph / 0.35, 0, 1);
        drip.d.position.set(pipe.x, pipe.y - (pipe.y - 0.02) * fall * fall, pipe.z); drip.d.visible = show && fall < 1;
        const rk = clamp((ph - 0.35) / 0.5, 0, 1); drip.rg.visible = show && rk > 0 && rk < 1; drip.rg.position.set(pipe.x, 0.02, pipe.z); drip.rg.scale.setScalar(0.03 + rk * 0.16); drip.ringM.opacity = 0.85 * (1 - rk);
      }
    }
    World.follow(sub.P, cam);
    const sb = World.sun.shadow.camera, ext = Math.max(9, sub.d * 1.3);
    if (Math.abs(sb.right - ext) > 0.01) { sb.left = -ext; sb.right = ext; sb.top = ext; sb.bottom = -ext; sb.updateProjectionMatrix(); }
    const C = s.cam || {};
    Engine.draw(scene, cam, { focus: cam.position.distanceTo(sub.P), aper: (C.dof == null ? 1 : C.dof) * sub.Z.ap, maxPx: 16, ink: s.ink == null ? 0.75 : s.ink, tint: tm.tint, vign: 0.18, sat: 1.08 });
  }

  function growAt(keys, t) {
    if (t <= keys[0][0]) return keys[0][1];
    for (let k = 1; k < keys.length; k++) if (t < keys[k][0]) { const a = keys[k - 1], b = keys[k], u = (t - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * ease(u); }
    return keys[keys.length - 1][1];
  }
  function animateCan(obj, t, amount) {
    const h = obj.userData.height;
    for (const d of obj.userData.drops.children) {
      const u = d.userData; let y = u.y0;
      if (u.run) { const ph = ((t * u.sp * 0.35 + u.ph) % 1); y = u.y0 - ph * u.y0 * 0.95; }
      d.position.y = y; d.visible = amount > (u.ph * 0.9);
    }
  }

  // captions: a big word in the middle of the frame (on its spoken word) + a small subtitle line above it
  let lastCapKey = "";
  function caption(t) {
    const W = F.words || [];
    let k = -1;
    for (let i = 0; i < W.length; i++) { if (t >= W[i].t0 - 0.02) k = i; else break; }
    if (k >= 0) { const w = W[k], next = W[k + 1], end = next ? Math.min(next.t0, w.t1 + 0.6) : w.t1 + 0.5; if (t > end) k = -1; }
    const age = k >= 0 ? t - W[k].t0 : 0, pop = clamp(age / 0.13, 0, 1);
    let line = "";
    const S = F.shots || [];
    for (let j = 0; j < S.length; j++) if (t >= S[j].t0 && t < S[j].t1) {
      const ws = W.filter((x) => x.t0 >= S[j].t0 - 0.001 && x.t0 < S[j].t1 + 0.001).map((x) => strip(x.w));
      line = ws.join(" "); break;
    }
    const key = k + "|" + line + ":" + (pop < 1 ? Math.round(pop * 30) : "s");
    if (key === lastCapKey) return;
    lastCapKey = key;
    const c = capCtx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 1080, 1920);
    if (k < 0) return;
    const word = strip(W[k].w); if (!word) return;
    const cy = F.capY || 960, s = 0.86 + 0.14 * back(pop);
    c.direction = F.capDir || "ltr"; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.miterLimit = 2;
    if (line) {
      let ss = 42;
      c.font = `700 ${ss}px "Baloo Bhaijaan 2"`;
      while (c.measureText(line).width > 900 && ss > 26) { ss -= 2; c.font = `700 ${ss}px "Baloo Bhaijaan 2"`; }
      c.lineWidth = ss * 0.34; c.strokeStyle = "rgba(8,8,10,0.72)"; c.strokeText(line, 540, cy - 205);
      c.fillStyle = "rgba(255,255,255,0.92)"; c.fillText(line, 540, cy - 205);
    }
    const up = F.capUpper !== false;
    let size = F.capSize || 124;
    c.font = `800 ${size}px "Baloo Bhaijaan 2"`;
    const shown = up ? word.toUpperCase() : word;
    while (c.measureText(shown).width > 980 && size > 64) { size -= 4; c.font = `800 ${size}px "Baloo Bhaijaan 2"`; }
    c.save(); c.translate(540, cy + (1 - pop) * 14); c.scale(s, s);
    const txt = shown;
    c.lineWidth = size * 0.22; c.strokeStyle = "rgba(6,6,8,0.60)"; c.strokeText(txt, 0, size * 0.07 + 10);
    c.lineWidth = size * 0.20; c.strokeStyle = "#0b0b0d"; c.strokeText(txt, 0, size * 0.07);
    c.fillStyle = "#ffffff"; c.fillText(txt, 0, size * 0.07);
    c.restore();
  }

  // storyboard labels and the cover title: drawn over a rendered frame in place of the caption
  function overlay(e) {
    const c = capCtx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 1080, 1920); lastCapKey = "";
    c.direction = "rtl"; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
    if (e.label) {
      c.fillStyle = "rgba(24,16,12,0.84)"; c.beginPath(); c.roundRect(40, 1650, 1000, 210, 40); c.fill();
      let size = 66; c.font = `800 ${size}px "Baloo Bhaijaan 2"`;
      while (c.measureText(e.label).width > 930 && size > 34) { size -= 2; c.font = `800 ${size}px "Baloo Bhaijaan 2"`; }
      c.fillStyle = "#ffffff"; c.fillText(e.label, 540, 1758);
    }
    if (e.cover) {
      const lines = e.cover.lines || []; let y = e.cover.y || 400;
      lines.forEach((ln, i) => {
        let size = e.cover.size || 168; c.font = `800 ${size}px "Kufam"`;
        while (c.measureText(ln).width > 960 && size > 70) { size -= 4; c.font = `800 ${size}px "Kufam"`; }
        c.lineWidth = size * 0.24; c.strokeStyle = "#1d1410"; c.strokeText(ln, 540, y);
        c.fillStyle = e.cover.red === i ? "#ffd23f" : "#ffffff"; c.fillText(ln, 540, y); y += size * 1.22;
      });
    }
  }

  window.Film = { mount, renderAt, overlay, SIZES, get scene() { return scene; }, get camera() { return cam; } };
})();
/* English footer: the film runtime of «ستيكمان خام»: picks the shot for a time, places the set, the props, the cast (faces, poses, walks), the marks and the drip, moves the camera, shows one caption word, and renders the frame; inserts draw on paper instead. */
