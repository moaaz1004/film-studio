/* «ستيكمان خام» — paper inserts and marks.
 * Inserts are drawn on a 2D canvas over the frame (a sheet of paper on a desk): the car's air-conditioner cross-section,
 * a map with icons, two cards side by side. Marks are small drawn stickers that pop up in the 3D world beside a
 * character or a thing: ! ? sweat sparkle arrow ring check x zzz heart drop idea money anger.
 *   Paper.init(canvas);  Paper.insert(kind, opts, u, t);  Paper.mark(type) -> {mesh, set(u, t)}
 */
(function () {
  "use strict";
  const T = THREE, INK = "#2a1d17", RED = "#e2342b", BLUE = "#3aa8e0", FONT = '"Baloo Bhaijaan 2"';
  const W = 1080, H = 1920;
  let cv, c, paperBg;
  const ease = (u) => 1 - Math.pow(1 - Math.max(0, Math.min(1, u)), 3);
  const back = (u) => { u = Math.max(0, Math.min(1, u)); const s = 1.7, k = s + 1; return 1 + k * Math.pow(u - 1, 3) + s * Math.pow(u - 1, 2); };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  function init(canvas) {
    cv = canvas; c = cv.getContext("2d");
    paperBg = document.createElement("canvas"); paperBg.width = W; paperBg.height = H;
    const p = paperBg.getContext("2d");
    p.fillStyle = "#5b3b25"; p.fillRect(0, 0, W, H);
    const r = World.rng(42);
    for (let i = 0; i < 70; i++) { p.fillStyle = `rgba(${40 + r() * 30},${22 + r() * 16},${10 + r() * 10},0.35)`; p.fillRect(0, r() * H, W, 2 + r() * 6); }
    p.save(); p.translate(W / 2, H / 2); p.rotate(-0.012);
    p.shadowColor = "rgba(0,0,0,0.45)"; p.shadowBlur = 40; p.shadowOffsetY = 18;
    p.fillStyle = "#f3e6cb"; p.fillRect(-W * 0.47, -H * 0.44, W * 0.94, H * 0.88);
    p.shadowColor = "transparent";
    for (let i = 0; i < 9000; i++) { p.fillStyle = r() < 0.5 ? "rgba(150,110,60,0.07)" : "rgba(255,255,255,0.12)"; p.fillRect(-W * 0.47 + r() * W * 0.94, -H * 0.44 + r() * H * 0.88, 1 + r() * 3, 1 + r() * 2); }
    const g = p.createRadialGradient(0, 0, H * 0.2, 0, 0, H * 0.6); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(120,80,30,0.25)");
    p.fillStyle = g; p.fillRect(-W * 0.47, -H * 0.44, W * 0.94, H * 0.88);
    p.restore();
  }
  function text(str, x, y, size, col, o) {
    o = o || {};
    c.save(); c.direction = "rtl"; c.textAlign = o.align || "center"; c.textBaseline = "middle";
    c.font = `800 ${size}px ${FONT}`;
    if (o.pill) { const w = c.measureText(str).width + size * 0.9, h = size * 1.35; c.fillStyle = o.pill; c.beginPath(); c.roundRect(x - w / 2, y - h / 2 - size * 0.06, w, h, h / 2); c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); }
    if (o.stroke) { c.lineWidth = o.stroke; c.strokeStyle = o.strokeCol || "#fff7e6"; c.lineJoin = "round"; c.strokeText(str, x, y + size * 0.06); }
    c.fillStyle = col || INK; c.fillText(str, x, y + size * 0.06); c.restore();
  }
  function arrowLine(pts, u, col, lw) {
    // draws a path up to fraction u, with an arrow head at its end
    let total = 0; const seg = [];
    for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); total += l; }
    let left = total * clamp(u, 0, 1); c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); let end = pts[0], dir = [1, 0];
    for (let i = 1; i < pts.length && left > 0; i++) { const k = Math.min(1, left / seg[i - 1]); end = [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k]; dir = [pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]]; c.lineTo(end[0], end[1]); left -= seg[i - 1]; }
    c.lineWidth = lw || 16; c.strokeStyle = col; c.lineCap = "round"; c.lineJoin = "round"; c.stroke();
    if (u > 0.05) { const a = Math.atan2(dir[1], dir[0]), s = (lw || 16) * 2.4; c.beginPath(); c.moveTo(end[0] + Math.cos(a) * s * 0.6, end[1] + Math.sin(a) * s * 0.6); c.lineTo(end[0] + Math.cos(a + 2.4) * s, end[1] + Math.sin(a + 2.4) * s); c.lineTo(end[0] + Math.cos(a - 2.4) * s, end[1] + Math.sin(a - 2.4) * s); c.closePath(); c.fillStyle = col; c.fill(); }
  }
  function wavyArrow(x0, y0, x1, y1, u, col, ph) {
    const pts = [], n = 40;
    for (let i = 0; i <= n; i++) { const k = i / n, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k; const nx = -(y1 - y0), ny = x1 - x0, l = Math.hypot(nx, ny); const w = Math.sin(k * Math.PI * 4 + ph) * 16; pts.push([x + nx / l * w, y + ny / l * w]); }
    arrowLine(pts, u, col, 14);
  }
  function dropShape(x, y, s, col) {
    c.beginPath(); c.moveTo(x, y - 26 * s); c.bezierCurveTo(x + 17 * s, y - 4 * s, x + 16 * s, y + 14 * s, x, y + 14 * s); c.bezierCurveTo(x - 16 * s, y + 14 * s, x - 17 * s, y - 4 * s, x, y - 26 * s);
    c.fillStyle = col || BLUE; c.fill(); c.lineWidth = 4.5 * s; c.strokeStyle = INK; c.stroke();
    c.beginPath(); c.ellipse(x - 5 * s, y + 2 * s, 4 * s, 6 * s, 0, 0, 7); c.fillStyle = "#ffffff"; c.fill();
  }
  function ring(x, y, rx, ry, u, col) {
    c.save(); c.beginPath(); const a0 = -2.2, a1 = a0 + Math.PI * 2 * 1.12 * clamp(u, 0, 1);
    c.ellipse(x, y, rx, ry, -0.08, a0, a1); c.lineWidth = 13; c.strokeStyle = col || RED; c.lineCap = "round"; c.stroke(); c.restore();
  }
  function snowflake(x, y, s) {
    c.save(); c.translate(x, y); c.strokeStyle = "#ffffff"; c.lineWidth = 6 * s; c.lineCap = "round";
    for (let i = 0; i < 3; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(-22 * s, 0); c.lineTo(22 * s, 0); c.moveTo(14 * s, -7 * s); c.lineTo(20 * s, 0); c.lineTo(14 * s, 7 * s); c.moveTo(-14 * s, -7 * s); c.lineTo(-20 * s, 0); c.lineTo(-14 * s, 7 * s); c.stroke(); }
    c.restore();
  }

  // ---- labels that never touch: each one is placed in screen space, away from the others and from the caption band ----
  const CAPBAND = { x0: 0, y0: 1170, x1: W, y1: 1375 };
  let placed = [];
  const hits = (r) => [CAPBAND, ...placed].some((q) => r.x0 < q.x1 && r.x1 > q.x0 && r.y0 < q.y1 && r.y1 > q.y0);
  function label(str, x, y, size, col, pill, alts) {
    c.save(); c.font = `800 ${size}px ${FONT}`; const w = c.measureText(str).width + size * 0.9, h = size * 1.35; c.restore();
    const M = 22, tries = [[x, y]].concat(alts || [], [[x, y - h - 30], [x, y + h + 30], [x, y - 2 * (h + 30)]]);
    for (const [tx, ty] of tries) {
      const cx = clamp(tx, 52 + w / 2, W - 52 - w / 2), r = { x0: cx - w / 2 - M, y0: ty - h / 2 - M, x1: cx + w / 2 + M, y1: ty + h / 2 + M };
      if (r.y0 < 120 || hits(r)) continue;
      placed.push(r); text(str, cx, ty, size, col, { pill }); return { x: cx, y: ty, w, h };
    }
    text(str, x, y, size, col, { pill }); return { x, y, w, h };
  }

  // ---- the car's air-conditioner, in section ----
  // drawn in its own units (the car spans x 110..1030, the ground y 1270..1296), then scaled 1.3 about (680, 1000) to
  // screen (540, 765): the car's front fills the sheet and the ground ends above the caption band; the labels are drawn
  // last, in screen space, each in its own place.
  const AC = { s: 1.3, lx: 680, ly: 1000, sx: W / 2, sy: 765 };
  const toS = (x, y) => [AC.sx + (x - AC.lx) * AC.s, AC.sy + (y - AC.ly) * AC.s];
  function carAC(o, u, t) {
    const step = o.step || 4, blocked = !!o.blocked, body = o.color || (blocked ? "#c9a3a3" : "#cfe0ea");
    const ap = (k) => k < step ? 1 : k === step ? ease(u * 1.6) : 0;   // how far element k has appeared
    placed = [];
    c.save(); c.beginPath(); c.rect(40, 125, W - 80, H - 255); c.clip();
    c.translate(AC.sx, AC.sy); c.scale(AC.s, AC.s); c.translate(-AC.lx, -AC.ly);
    // ground
    c.fillStyle = "#d8c29a"; c.fillRect(70, 1270, 940, 26); c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.moveTo(70, 1270); c.lineTo(1010, 1270); c.stroke();
    // the car body (side, facing right)
    const P = new Path2D();
    P.moveTo(110, 1160); P.lineTo(110, 1000); P.quadraticCurveTo(112, 935, 200, 925); P.lineTo(330, 915); P.lineTo(430, 760); P.quadraticCurveTo(455, 728, 500, 726); P.lineTo(690, 726); P.quadraticCurveTo(730, 728, 752, 760); P.lineTo(860, 905); P.lineTo(990, 925); P.quadraticCurveTo(1030, 935, 1030, 990); P.lineTo(1030, 1160); P.closePath();
    c.fillStyle = body; c.fill(P);
    c.save(); c.clip(P);
    c.fillStyle = "rgba(255,255,255,0.35)"; c.fillRect(0, 700, W, 60);
    // the cabin, cut open
    c.fillStyle = blocked ? "#e9dede" : "#eef5f8"; c.beginPath(); c.moveTo(350, 1120); c.lineTo(350, 930); c.lineTo(445, 790); c.lineTo(735, 790); c.lineTo(820, 930); c.lineTo(820, 1120); c.closePath(); c.fill();
    c.fillStyle = "#bfe6fa"; c.beginPath(); c.moveTo(452, 790); c.lineTo(578, 790); c.lineTo(578, 900); c.lineTo(380, 900); c.closePath(); c.fill(); c.beginPath(); c.moveTo(598, 790); c.lineTo(730, 790); c.lineTo(800, 900); c.lineTo(598, 900); c.closePath(); c.fill();
    // seats
    c.fillStyle = "#8a5a3a"; for (const sx of [420, 600]) { c.beginPath(); c.roundRect(sx, 930, 120, 70, 16); c.fill(); c.beginPath(); c.roundRect(sx - 6, 840, 44, 160, 16); c.fill(); }
    // the engine bay
    c.fillStyle = "#9aa3ab"; c.fillRect(840, 940, 190, 220); c.fillStyle = "#6c757e"; c.beginPath(); c.roundRect(880, 990, 120, 110, 14); c.fill();
    c.restore();
    c.lineWidth = 9; c.strokeStyle = INK; c.lineJoin = "round"; c.stroke(P);
    // dashboard
    c.fillStyle = "#4a4f57"; c.beginPath(); c.moveTo(735, 930); c.lineTo(840, 930); c.lineTo(840, 1000); c.lineTo(760, 1000); c.closePath(); c.fill(); c.lineWidth = 5; c.stroke();
    // floor water (the blocked case): it fills the cabin floor
    if (blocked && step >= 5) { const k = ap(5); c.fillStyle = "rgba(58,168,224,0.75)"; const hgt = 60 * k; c.fillRect(352, 1118 - hgt, 466, hgt); for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(380 + i * 95 + Math.sin(t * 3 + i) * 8, 1118 - hgt + 4, 10, 0, Math.PI, true); c.strokeStyle = "rgba(255,255,255,0.8)"; c.lineWidth = 4; c.stroke(); } }
    // wheels
    for (const wx of [270, 850]) { c.beginPath(); c.arc(wx, 1180, 88, 0, 7); c.fillStyle = "#2b2b2d"; c.fill(); c.lineWidth = 7; c.strokeStyle = INK; c.stroke(); c.beginPath(); c.arc(wx, 1180, 46, 0, 7); c.fillStyle = "#c9ccd1"; c.fill(); c.stroke(); }
    // 1) the cold part (behind the dashboard)
    const ex = 708, ey = 968, ew = 120, eh = 92, A = [];
    { const k = ap(1); if (k > 0) {
      c.save(); c.translate(ex + ew / 2, ey + eh / 2); c.scale(back(k), back(k));
      c.fillStyle = "#57b8ee"; c.beginPath(); c.roundRect(-ew / 2, -eh / 2, ew, eh, 10); c.fill(); c.lineWidth = 6; c.strokeStyle = INK; c.stroke();
      c.strokeStyle = "rgba(255,255,255,0.75)"; c.lineWidth = 4; for (let i = 1; i < 7; i++) { c.beginPath(); c.moveTo(-ew / 2 + i * ew / 7, -eh / 2 + 8); c.lineTo(-ew / 2 + i * ew / 7, eh / 2 - 8); c.stroke(); }
      snowflake(0, 0, 0.9); c.restore();
      if (step === 1) ring(ex + ew / 2, ey + eh / 2, 104, 80, (u - 0.15) / 0.3);
      A.push(["cold", k]);
    } }
    // 2) hot, humid air from the cabin into the cold part
    { const k = ap(2); if (k > 0) {
      for (let i = 0; i < 3; i++) wavyArrow(420, 950 + i * 46, ex - 16, ey + 18 + i * 20, k, "#f08a24", t * 6 + i);
      A.push(["air", k]);
    } }
    // 3) drops form on the cold part
    { const k = ap(3); if (k > 0) {
      const spots = [[-38, -24], [6, -30], [40, -10], [-20, 10], [24, 22], [-44, 30], [44, 34]];
      spots.forEach((p, i) => { const kk = clamp(k * 1.4 - i * 0.07, 0, 1); if (kk > 0) dropShape(ex + ew / 2 + p[0], ey + eh / 2 + p[1] + (i % 2) * Math.sin(t * 2 + i) * 2, 0.55 * back(kk)); });
      if (step === 3) A.push(["drop", k]);
    } }
    // 4) the little pipe: the drops run out under the car
    const px = 790, py0 = ey + eh + 6, py1 = 1258;
    { const k = ap(4); if (k > 0 || blocked) {
      c.lineCap = "round"; c.strokeStyle = INK; c.lineWidth = 26; c.beginPath(); c.moveTo(px, py0); c.lineTo(px, py0 + (py1 - py0) * (blocked ? 1 : Math.max(k, 0.0001))); c.stroke();
      c.strokeStyle = "#7d8790"; c.lineWidth = 15; c.stroke();
      if (!blocked && k > 0.3) {
        for (let i = 0; i < 4; i++) { const ph = ((t * 1.3 + i / 4) % 1); dropShape(px, py0 + 20 + (py1 - py0 - 30) * ph, 0.42); }
        const dk = (t * 1.6) % 1; dropShape(px, py1 + 4 + dk * 14, 0.5);
        const pr = 60 + 160 * clamp(k * 1.2, 0, 1); c.beginPath(); c.ellipse(px + 10, 1281, pr, 13, 0, 0, 7); c.fillStyle = "rgba(58,168,224,0.85)"; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
        A.push(["pipe", k]);
      }
      if (blocked) {
        const k5 = step >= 5 ? ap(5) : ease(u * 2);
        c.save(); c.translate(px, py1 - 6); c.scale(back(k5), back(k5)); c.strokeStyle = RED; c.lineWidth = 16; c.lineCap = "round";
        c.beginPath(); c.moveTo(-38, -38); c.lineTo(38, 38); c.moveTo(38, -38); c.lineTo(-38, 38); c.stroke(); c.restore();
        A.push(["block", k5]);
      }
    } }
    c.restore();
    // the labels, in screen space: the top row above the roof, the rest in the empty floor of the cabin or under the car
    const at = (x, y) => toS(x, y);
    for (const [kind, k] of A) {
      if (kind === "cold") {
        const L = label(o.coldLabel || "الجزء البارد", 712, 318 + (1 - k) * 14, 64, INK, "#ffffff", [[712, 218]]);
        if (k > 0.5) { const e = at(ex + ew / 2 - 4, ey - 12); arrowLine([[L.x - 10, L.y + L.h / 2 + 6], [L.x - 30, (L.y + e[1]) / 2], [e[0], e[1]]], clamp((k - 0.5) * 2, 0, 1), RED, 12); }
      } else if (kind === "air") {
        const L = label(o.airLabel || "هوا حار ورطب", 268, 318, 56, "#c4561a", "#fff4e2", [[268, 218], [300, 520]]);
        const e = at(400, 940); if (k > 0.4) arrowLine([[L.x, L.y + L.h / 2 + 6], [L.x - 10, (L.y + e[1]) / 2], [e[0], e[1] - 14]], clamp((k - 0.4) * 1.8, 0, 1), "#e0761f", 10);
      } else if (kind === "drop") {
        const L = label(o.dropLabel || "قطرات ماي", 396, 866, 58, BLUE, "#ffffff", [[396, 1050]]);
        const e = at(ex - 6, ey + eh - 6); if (k > 0.4) arrowLine([[L.x + L.w / 2 + 6, L.y - 10], [e[0], e[1]]], clamp((k - 0.4) * 1.8, 0, 1), RED, 10);
      } else if (kind === "pipe") {
        const L = label(o.pipeLabel || "أنبوب صغير", 318, 1040, 58, INK, "#ffffff", [[318, 870]]);
        const e = at(px - 30, py1 - 40); arrowLine([[L.x + L.w / 2 + 8, L.y], [e[0], e[1]]], clamp((k - 0.3) * 2, 0, 1), RED, 10);
      } else if (kind === "block") {
        const L = label(o.blockLabel || "مسدود", 330, 1040, 64, RED, "#ffffff", [[330, 870]]);
        const e = at(px - 50, py1 - 12); arrowLine([[L.x + L.w / 2 + 8, L.y], [e[0], e[1]]], clamp(k * 2, 0, 1), RED, 10);
      }
    }
    if (o.title) label(o.title, W / 2, 190, 84, INK, null);
  }

  // ---- a map with icons ----
  function icon(kind, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s); c.lineWidth = 6; c.strokeStyle = INK; c.lineJoin = "round";
    if (kind === "house" || kind === "city") { const n = kind === "city" ? 3 : 1; for (let i = 0; i < n; i++) { const ox = (i - (n - 1) / 2) * 46, hh = 60 + (i % 2) * 24; c.fillStyle = "#e8d2a6"; c.fillRect(ox - 22, -hh, 44, hh); c.strokeRect(ox - 22, -hh, 44, hh); c.fillStyle = "#6d553e"; c.fillRect(ox - 7, -18, 14, 18); } }
    else if (kind === "palm") { c.strokeStyle = "#8f6c47"; c.lineWidth = 9; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(6, -40, 0, -80); c.stroke(); c.fillStyle = "#4f9a3b"; for (let i = 0; i < 5; i++) { c.save(); c.translate(0, -80); c.rotate(-1.4 + i * 0.7); c.beginPath(); c.ellipse(30, 0, 34, 10, 0, 0, 7); c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke(); c.restore(); } }
    else if (kind === "mosque") { c.fillStyle = "#f1e6cf"; c.fillRect(-40, -50, 80, 50); c.strokeRect(-40, -50, 80, 50); c.beginPath(); c.arc(0, -50, 30, Math.PI, 0); c.fillStyle = "#3aa86b"; c.fill(); c.stroke(); c.fillStyle = "#f1e6cf"; c.fillRect(46, -110, 16, 110); c.strokeRect(46, -110, 16, 110); }
    else if (kind === "tent") { c.fillStyle = "#3b2a1e"; c.beginPath(); c.moveTo(-50, 0); c.lineTo(0, -60); c.lineTo(50, 0); c.closePath(); c.fill(); c.stroke(); }
    else if (kind === "well" || kind === "drop") { dropShape(0, -30, 1.3); }
    else if (kind === "car") { c.fillStyle = "#2f7fa8"; c.beginPath(); c.roundRect(-50, -40, 100, 28, 8); c.fill(); c.stroke(); c.beginPath(); c.roundRect(-28, -62, 56, 26, 8); c.fill(); c.stroke(); for (const wx of [-28, 28]) { c.beginPath(); c.arc(wx, -10, 12, 0, 7); c.fillStyle = "#222"; c.fill(); } }
    else if (kind === "sun") { c.fillStyle = "#f6c83e"; c.beginPath(); c.arc(0, -40, 26, 0, 7); c.fill(); c.stroke(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.beginPath(); c.moveTo(Math.cos(a) * 36, -40 + Math.sin(a) * 36); c.lineTo(Math.cos(a) * 52, -40 + Math.sin(a) * 52); c.stroke(); } }
    else if (kind === "flag") { c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -90); c.stroke(); c.fillStyle = RED; c.beginPath(); c.moveTo(0, -90); c.lineTo(54, -74); c.lineTo(0, -58); c.closePath(); c.fill(); c.stroke(); }
    else if (kind === "can") { c.fillStyle = "#d9312c"; c.beginPath(); c.roundRect(-24, -86, 48, 86, 8); c.fill(); c.stroke(); for (let i = 0; i < 5; i++) dropShape(-12 + (i % 2) * 24, -66 + i * 14, 0.3); }
    else if (kind === "snow") { c.fillStyle = "#57b8ee"; c.beginPath(); c.arc(0, -40, 40, 0, 7); c.fill(); c.stroke(); snowflake(0, -40, 1); }
    else { c.fillStyle = RED; c.beginPath(); c.arc(0, -40, 20, 0, 7); c.fill(); c.stroke(); }
    c.restore();
  }
  function map(o, u, t) {
    const places = o.places || [], route = o.route || [];
    const X = (x) => 130 + x * 820, Y = (y) => 330 + y * 1260;
    if (o.river) { c.save(); c.strokeStyle = BLUE; c.lineWidth = 46; c.lineCap = "round"; c.beginPath(); o.river.forEach((p, i) => i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))); c.stroke(); c.strokeStyle = "rgba(255,255,255,0.5)"; c.lineWidth = 6; c.setLineDash([24, 30]); c.stroke(); c.restore(); }
    places.forEach((p, i) => { const k = ease(u * 2.4 - i * 0.18); if (k <= 0) return; icon(p.icon || "city", X(p.x), Y(p.y), back(k)); if (p.name) text(p.name, X(p.x), Y(p.y) + 56, 56, INK, {}); });
    if (route.length > 1) { c.save(); c.setLineDash([26, 22]); arrowLine(route.map((p) => [X(p[0]), Y(p[1])]), clamp((u - 0.3) / 0.6, 0, 1), RED, 12); c.restore(); }
    if (o.ring != null && places[o.ring]) ring(X(places[o.ring].x), Y(places[o.ring].y) - 30, 120, 100, (u - 0.5) / 0.3);
  }
  // ---- two cards side by side (a comparison) ----
  function cards(o, u, t) {
    const list = o.cards || [];
    list.slice(0, 2).forEach((cd, i) => {
      const k = cd.stay ? 1 : back(clamp(u * 2.2 - i * 0.35, 0, 1)); if (k <= 0) return;
      const x1 = list.length === 1 ? W / 2 : (i ? 300 : 780), cy = 790;
      const cx = cd.stay && cd.fromX != null ? cd.fromX + (x1 - cd.fromX) * ease(clamp(u * 3, 0, 1)) : x1;
      c.save(); c.translate(cx, cy); c.scale(k, k); c.rotate(i ? 0.03 : -0.03);
      c.fillStyle = "#fffaf0"; c.beginPath(); c.roundRect(-210, -300, 420, 600, 36); c.fill(); c.lineWidth = 8; c.strokeStyle = INK; c.stroke();
      icon(cd.icon || "car", 0, -10, 2.1);
      if (cd.drip) for (let d = 0; d < 3; d++) dropShape(-10 + d * 22, 40 + ((t * 1.4 + d / 3) % 1) * 90, 0.6);
      c.restore();
      if (k > 0.6) {
        text(cd.word || "", cx, cy + 215, 66, INK, {});
        const mk = cd.mark === "check" ? "check" : cd.mark === "x" ? "x" : null;
        if (mk) { c.save(); c.translate(cx + 140, cy - 230); c.scale(back(clamp(u * 2.2 - i * 0.35 - 0.4, 0, 1)), back(clamp(u * 2.2 - i * 0.35 - 0.4, 0, 1))); c.lineWidth = 22; c.lineCap = "round"; c.strokeStyle = mk === "check" ? "#2fae55" : RED; c.beginPath(); if (mk === "check") { c.moveTo(-40, 0); c.lineTo(-10, 32); c.lineTo(46, -38); } else { c.moveTo(-36, -36); c.lineTo(36, 36); c.moveTo(36, -36); c.lineTo(-36, 36); } c.stroke(); c.restore(); }
      }
    });
    if (o.title) text(o.title, W / 2, 380, 84, INK, {});
  }

  function insert(kind, o, u, t) {
    o = o || {};
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, W, H);
    const z = 1 + 0.07 * ease(u), dx = (o.pan || 0) * 60 * u;
    c.setTransform(z, 0, 0, z, W / 2 * (1 - z) + dx, H / 2 * (1 - z));
    c.drawImage(paperBg, 0, 0);
    if (kind === "car-ac") carAC(o, u, t);
    else if (kind === "map") map(o, u, t);
    else if (kind === "cards") cards(o, u, t);
    c.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ---- marks (stickers in the 3D world) ----
  function markCanvas(type, u) {
    const m = document.createElement("canvas"); m.width = m.height = 256; const x = m.getContext("2d");
    x.lineJoin = "round"; x.lineCap = "round";
    const out = (fill, lw) => { x.fillStyle = fill; x.fill(); x.lineWidth = lw || 12; x.strokeStyle = INK; x.stroke(); };
    x.translate(128, 128);
    if (type === "!") { x.beginPath(); x.roundRect(-22, -110, 44, 140, 20); out(RED); x.beginPath(); x.arc(0, 78, 24, 0, 7); out(RED); }
    else if (type === "?") { x.font = `800 230px ${FONT}`; x.textAlign = "center"; x.textBaseline = "middle"; x.lineWidth = 16; x.strokeStyle = INK; x.strokeText("?", 0, 12); x.fillStyle = "#f6c83e"; x.fillText("?", 0, 12); }
    else if (type === "sweat" || type === "drop") { x.beginPath(); x.moveTo(0, -100); x.bezierCurveTo(70, -20, 66, 66, 0, 70); x.bezierCurveTo(-66, 66, -70, -20, 0, -100); out("#7cc8f2", 11); x.beginPath(); x.ellipse(-20, 12, 13, 22, 0, 0, 7); x.fillStyle = "#fff"; x.fill(); }
    else if (type === "sparkle") { x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 26 : 104; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); out("#fff6c4", 9); }
    else if (type === "arrow") { x.beginPath(); x.moveTo(-34, -110); x.lineTo(34, -110); x.lineTo(34, 0); x.lineTo(78, 0); x.lineTo(0, 100); x.lineTo(-78, 0); x.lineTo(-34, 0); x.closePath(); out(RED, 11); }
    else if (type === "check") { x.beginPath(); x.moveTo(-80, 0); x.lineTo(-24, 60); x.lineTo(86, -66); x.lineWidth = 56; x.strokeStyle = INK; x.stroke(); x.lineWidth = 32; x.strokeStyle = "#2fae55"; x.stroke(); }
    else if (type === "x") { x.beginPath(); x.moveTo(-72, -72); x.lineTo(72, 72); x.moveTo(72, -72); x.lineTo(-72, 72); x.lineWidth = 56; x.strokeStyle = INK; x.stroke(); x.lineWidth = 32; x.strokeStyle = RED; x.stroke(); }
    else if (type === "zzz") { x.font = `800 110px ${FONT}`; x.textAlign = "center"; x.lineWidth = 12; x.strokeStyle = INK; for (const [s, ox, oy] of [[1, -40, 60], [0.8, 20, -10], [0.6, 60, -70]]) { x.save(); x.translate(ox, oy); x.scale(s, s); x.strokeText("z", 0, 0); x.fillStyle = "#ffffff"; x.fillText("z", 0, 0); x.restore(); } }
    else if (type === "heart") { x.beginPath(); x.moveTo(0, 80); x.bezierCurveTo(-140, -20, -60, -120, 0, -50); x.bezierCurveTo(60, -120, 140, -20, 0, 80); out(RED); }
    else if (type === "idea") { x.beginPath(); x.arc(0, -20, 70, 0.75 * Math.PI, 0.25 * Math.PI); x.lineTo(30, 70); x.lineTo(-30, 70); x.closePath(); out("#ffe16a"); x.fillStyle = "#9aa1aa"; x.fillRect(-30, 72, 60, 26); }
    else if (type === "money") { x.rotate(-0.15); x.beginPath(); x.roundRect(-100, -60, 200, 120, 16); out("#6fbf6a"); x.beginPath(); x.arc(0, 0, 34, 0, 7); x.lineWidth = 9; x.stroke(); }
    else if (type === "anger") { x.strokeStyle = RED; x.lineWidth = 22; for (let i = 0; i < 4; i++) { x.save(); x.rotate(i * Math.PI / 2); x.beginPath(); x.moveTo(20, -70); x.quadraticCurveTo(20, -20, 70, -20); x.stroke(); x.restore(); } }
    else if (type === "ring") { x.beginPath(); x.ellipse(0, 0, 112, 86, -0.08, -2.2, -2.2 + Math.PI * 2 * 1.1 * Math.max(0.02, u)); x.lineWidth = 16; x.strokeStyle = RED; x.stroke(); }
    else if (type === "snow") { x.beginPath(); x.arc(0, 0, 100, 0, 7); out("#57b8ee", 10); x.strokeStyle = "#fff"; x.lineWidth = 12; for (let i = 0; i < 3; i++) { x.rotate(Math.PI / 3); x.beginPath(); x.moveTo(-64, 0); x.lineTo(64, 0); x.stroke(); } }
    else if (type === "sun") { x.beginPath(); x.arc(0, 0, 60, 0, 7); out("#f6c83e"); for (let i = 0; i < 8; i++) { x.save(); x.rotate(i * Math.PI / 4); x.beginPath(); x.moveTo(78, 0); x.lineTo(112, 0); x.lineWidth = 16; x.strokeStyle = INK; x.stroke(); x.lineWidth = 8; x.strokeStyle = "#f6c83e"; x.stroke(); x.restore(); } }
    return m;
  }
  const markTex = new Map();
  function mark(type) {
    const steps = type === "ring" ? 12 : 1, texs = [];
    for (let i = 0; i < steps; i++) {
      const key = type + i;
      if (!markTex.has(key)) { const t = new T.CanvasTexture(markCanvas(type, steps > 1 ? (i + 1) / steps : 1)); t.colorSpace = T.SRGBColorSpace; markTex.set(key, t); }
      texs.push(markTex.get(key));
    }
    const mat = new T.MeshBasicMaterial({ map: texs[0], alphaTest: 0.5, alphaToCoverage: true, side: T.DoubleSide });
    const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), mat); mesh.renderOrder = 5;
    function set(u, t, age) {
      if (steps > 1) mat.map = texs[Math.min(steps - 1, Math.floor(clamp(age / 0.45, 0, 0.999) * steps))];
      const s = type === "ring" ? 1 : back(clamp(age / 0.22, 0, 1));
      return s;
    }
    return { mesh, set, type };
  }

  window.Paper = { init, insert, mark, kinds: ["car-ac", "map", "cards"], marks: ["!", "?", "sweat", "drop", "sparkle", "arrow", "ring", "check", "x", "zzz", "heart", "idea", "money", "anger", "snow", "sun"], icons: ["house", "city", "palm", "mosque", "tent", "well", "drop", "car", "sun", "flag", "can", "snow"] };
})();
/* English footer: the paper inserts (the car air-conditioner cross-section, a map with icons, comparison cards) and the sticker marks of «ستيكمان خام», drawn on 2D canvases with Arabic labels shaped by the browser. */
