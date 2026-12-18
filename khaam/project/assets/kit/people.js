/* «ستيكمان خام» — the cast: ONE drawn rig for every character, so a person looks the same in every shot by construction.
 * A character is a flat cut-out: a big round head, a face that changes per beat, one robe or coverall, thin black stick
 * arms and legs, a clean dark outline. It is drawn on a canvas (2D) and stands in the 3D world as a plane that turns to
 * the camera, with a second, hidden plane that turns to the sun and casts the shadow.
 *   const p = People.make(look);   p.set(state, t);   p.obj (THREE.Group, feet at y = 0)
 * look:  {skin, wear: thobe|coverall|shirt|abaya|robe, color, color2, head: shemagh|ghutra|cap|turban|kufi|hijab|hair|none,
 *         headColor, beard: none|stubble|short|full|goatee, beardColor, moustache, glasses: none|sun|round, build: slim|normal|wide, size, age: young|old}
 * state: {pose, face, turn (-1..1), look [x,y], talk, walk (phase or null), hold, side ('r'|'l'), res}
 */
(function () {
  "use strict";
  const T = THREE, INK = "#241a15", DW = 600, DH = 1000;
  const FACES = ["neutral", "smile", "happy", "laugh", "smug", "shock", "scared", "sweat", "worry", "sad", "cry", "angry", "think", "sleep", "wink", "relief", "proud", "confused"];
  const POSES = ["stand", "walk", "run", "point", "shock", "panic", "wipe", "think", "cross", "hips", "shrug", "wave", "cheer", "hold", "offer", "phone", "cry", "facepalm", "look"];
  const HOLDS = ["can", "phone", "beads", "wrench", "money", "key", "paper", "cup", "none"];
  const DEF = { skin: "#f7e8d3", wear: "thobe", color: "#f1ede4", color2: "#3b3b3b", head: "ghutra", headColor: "#c8202f", beard: "short", beardColor: "#3a2a20", moustache: true, glasses: "none", build: "normal", size: 1, age: "young" };

  function shade(hex, k) { const c = new T.Color(hex); const h = {}; c.getHSL(h); c.setHSL(h.h, h.s, Math.max(0, Math.min(1, h.l * k))); return "#" + c.getHexString(); }

  // ---------- small drawing helpers ----------
  function ell(c, x, y, rx, ry, rot) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, Math.PI * 2); }
  function fillStroke(c, fill, lw, stroke) { if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = stroke || INK; c.stroke(); } }
  function line(c, pts, lw, col) { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.lineWidth = lw; c.strokeStyle = col || INK; c.lineCap = "round"; c.lineJoin = "round"; c.stroke(); }
  function curve(c, a, ctl, b, lw, col) { c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(ctl[0], ctl[1], b[0], b[1]); c.lineWidth = lw; c.strokeStyle = col || INK; c.lineCap = "round"; c.stroke(); }
  const patterns = new Map();
  function clothPattern(c, base, ink, kind) {
    const key = base + ink + kind; if (patterns.has(key)) return patterns.get(key);
    const p = document.createElement("canvas"); p.width = p.height = 48; const x = p.getContext("2d");
    x.fillStyle = base; x.fillRect(0, 0, 48, 48);
    if (kind === "checks") { x.fillStyle = ink; for (const [a, b] of [[0, 0], [24, 24]]) { x.fillRect(a + 4, b + 4, 16, 16); } x.fillStyle = base; x.fillRect(10, 10, 4, 4); x.fillRect(34, 34, 4, 4); x.fillStyle = ink; x.globalAlpha = 0.55; x.fillRect(28, 8, 8, 8); x.fillRect(4, 32, 8, 8); }
    else if (kind === "dots") { x.fillStyle = ink; x.globalAlpha = 0.25; x.beginPath(); x.arc(12, 12, 3, 0, 7); x.arc(36, 36, 3, 0, 7); x.fill(); }
    const pat = c.createPattern(p, "repeat"); patterns.set(key, pat); return pat;
  }
  function ik(sx, sy, tx, ty, a, b, outward) {
    let dx = tx - sx, dy = ty - sy, d = Math.hypot(dx, dy); const dd = Math.max(Math.abs(a - b) + 1, Math.min(a + b - 0.5, d));
    if (d < 1e-3) { dx = 0; dy = 1; d = 1; }
    const ux = dx / d, uy = dy / d, ex = sx + ux * dd, ey = sy + uy * dd;
    const cosA = (a * a + dd * dd - b * b) / (2 * a * dd), ang = Math.acos(Math.max(-1, Math.min(1, cosA)));
    const base = Math.atan2(uy, ux), s = outward;
    const e = [sx + Math.cos(base + s * ang) * a, sy + Math.sin(base + s * ang) * a];
    return { e, h: [ex, ey] };
  }

  // hand targets per pose, in design units (screen-left arm "L", screen-right arm "R")
  function poseHands(pose, side, t, walk) {
    const sw = walk == null ? 0 : Math.sin(walk * Math.PI * 2);
    const flip = (o) => side === "l" ? { L: [600 - o.R[0], o.R[1]], R: [600 - o.L[0], o.L[1]], front: o.front, item: o.item === "R" ? "L" : o.item === "L" ? "R" : o.item } : o;
    switch (pose) {
      case "walk": return { L: [128 + sw * 10, 690 - sw * 40], R: [472 - sw * 10, 690 + sw * 40] };
      case "run": return { L: [110 + sw * 30, 600 - sw * 90], R: [490 - sw * 30, 600 + sw * 90] };
      case "point": return flip({ L: [132, 692], R: [588, 372] });
      case "shock": return { L: [168, 318], R: [432, 318], front: true };
      case "panic": return { L: [92, 206 + Math.sin(t * 18) * 14], R: [508, 206 - Math.sin(t * 18) * 14] };
      case "wipe": return flip({ L: [132, 692], R: [340 + Math.sin(t * 9) * 26, 128], front: true });
      case "think": return flip({ L: [300, 600], R: [345, 398], front: true });
      case "cross": return { L: [388, 572], R: [212, 572], front: true };
      case "hips": return { L: [198, 640], R: [402, 640] };
      case "shrug": return { L: [86, 520], R: [514, 520] };
      case "wave": return flip({ L: [132, 692], R: [528 + Math.sin(t * 11) * 34, 196] });
      case "cheer": return { L: [118, 150 + Math.sin(t * 12) * 12], R: [482, 150 - Math.sin(t * 12) * 12] };
      case "hold": return flip({ L: [132, 692], R: [470, 560], item: "R" });
      case "offer": return { L: [228, 600], R: [372, 600], item: "R" };
      case "phone": return flip({ L: [132, 692], R: [452, 262], front: true, item: "R" });
      case "cry": return { L: [232, 262], R: [368, 262], front: true };
      case "facepalm": return flip({ L: [132, 692], R: [318, 230], front: true });
      case "look": return flip({ L: [132, 692], R: [500, 214], front: false });
      default: return { L: [132, 692], R: [468, 692] };
    }
  }

  // ---------- the face ----------
  const FACE = {
    neutral: { eyes: "open", brows: [0, 0], mouth: "smile" }, smile: { eyes: "open", brows: [-6, -3], mouth: "grin" },
    happy: { eyes: "happy", brows: [-8, -4], mouth: "grin" }, laugh: { eyes: "happy", brows: [-12, -4], mouth: "laugh" },
    smug: { eyes: "half", brows: [-10, 0], mouth: "smirk", odd: "smug" }, proud: { eyes: "happy", brows: [-10, -2], mouth: "smirk" },
    shock: { eyes: "wide", brows: [-28, -8], mouth: "o", pupil: 9 }, scared: { eyes: "wide", brows: [-18, -14], mouth: "wavy", pupil: 8 },
    sweat: { eyes: "open", brows: [-8, -14], mouth: "wavy", sweat: true }, worry: { eyes: "open", brows: [-10, -16], mouth: "frown", sweat: true },
    sad: { eyes: "down", brows: [-4, -14], mouth: "frown" }, cry: { eyes: "cry", brows: [-6, -18], mouth: "cry", tears: true },
    angry: { eyes: "narrow", brows: [4, 20], mouth: "teeth" }, think: { eyes: "open", brows: [-12, 0], mouth: "side", lookUp: true, odd: "think" },
    sleep: { eyes: "sleep", brows: [0, 0], mouth: "smallo" }, wink: { eyes: "wink", brows: [-8, -4], mouth: "grin" },
    relief: { eyes: "sleep", brows: [-4, -8], mouth: "smile", sweat: true }, confused: { eyes: "open", brows: [-14, 0], mouth: "wavy", odd: "confused" },
  };

  function drawEye(c, x, y, s, kind, look, pr, blink, which) {
    const rx = 34 * s, ry = 44 * s;
    if (blink && !["happy", "sleep", "cry"].includes(kind)) kind = "shut";
    if (kind === "wink" && which === 1) kind = "happy";
    if (kind === "happy") { curve(c, [x - rx, y + 8], [x, y - ry * 1.2], [x + rx, y + 8], 9); return; }
    if (kind === "sleep" || kind === "shut") { curve(c, [x - rx, y - 2], [x, y + ry * 0.8], [x + rx, y - 2], 9); return; }
    if (kind === "cry") { curve(c, [x - rx, y], [x, y + ry * 0.7], [x + rx, y], 9); return; }
    const k = kind === "wide" ? 1.18 : 1;
    ell(c, x, y, rx * k, ry * k); fillStroke(c, "#ffffff", 7);
    const px = x + look[0] * 13, py = y + look[1] * 13 + (kind === "down" ? 12 : 0), r = (pr || 15) * (kind === "wide" ? 0.95 : 1);
    c.save(); ell(c, x, y, rx * k - 2, ry * k - 2); c.clip();
    ell(c, px, py, r, r * 1.08); fillStroke(c, "#1b1310");
    ell(c, px - r * 0.35, py - r * 0.4, r * 0.32, r * 0.32); fillStroke(c, "#ffffff");
    if (kind === "half" || kind === "narrow" || kind === "down") {
      const cover = kind === "half" ? 0.5 : kind === "narrow" ? 0.42 : 0.38;
      c.fillStyle = c.__skin; c.fillRect(x - rx - 6, y - ry - 6, rx * 2 + 12, ry * 2 * cover + 6);
    }
    c.restore();
    if (kind === "half" || kind === "narrow" || kind === "down") {
      const cover = kind === "half" ? 0.5 : kind === "narrow" ? 0.42 : 0.38, ly = y - ry + ry * 2 * cover;
      line(c, [[x - rx * 0.98, ly + (kind === "narrow" ? (which ? 7 : -7) : 0)], [x + rx * 0.98, ly + (kind === "narrow" ? (which ? -7 : 7) : 0)]], 8);
      ell(c, x, y, rx, ry); fillStroke(c, null, 7);
    }
  }
  function drawMouth(c, mx, my, kind, talk, skin) {
    if (talk > 0 && !["o", "laugh", "cry", "teeth"].includes(kind)) kind = talk > 0.66 ? "talkB" : "talkA";
    switch (kind) {
      case "smile": curve(c, [mx - 44, my - 6], [mx, my + 30], [mx + 44, my - 6], 8); break;
      case "smirk": curve(c, [mx - 40, my + 6], [mx + 6, my + 16], [mx + 50, my - 16], 8); break;
      case "side": line(c, [[mx + 4, my + 6], [mx + 44, my + 2]], 8); break;
      case "frown": curve(c, [mx - 40, my + 18], [mx, my - 16], [mx + 40, my + 18], 8); break;
      case "wavy": { c.beginPath(); c.moveTo(mx - 46, my + 6); for (let i = 1; i <= 6; i++) c.lineTo(mx - 46 + i * 15.3, my + 6 + (i % 2 ? -9 : 9)); c.lineWidth = 7; c.strokeStyle = INK; c.lineJoin = "round"; c.stroke(); break; }
      case "smallo": ell(c, mx, my + 6, 12, 14); fillStroke(c, "#5a1f1c", 6); break;
      case "teeth": { c.beginPath(); c.roundRect(mx - 50, my - 16, 100, 36, 12); fillStroke(c, "#ffffff", 7); line(c, [[mx - 46, my + 2], [mx + 46, my + 2]], 4); for (const k of [-25, 0, 25]) line(c, [[mx + k, my - 14], [mx + k, my + 18]], 4); break; }
      case "o": case "talkB": { const ry = kind === "o" ? 40 : 26, rx = kind === "o" ? 30 : 30; ell(c, mx, my + 12, rx, ry); fillStroke(c, "#5a1f1c"); c.save(); ell(c, mx, my + 12, rx, ry); c.clip(); ell(c, mx, my + 12 + ry * 0.75, rx * 0.8, ry * 0.5); fillStroke(c, "#e0716b"); c.restore(); ell(c, mx, my + 12, rx, ry); fillStroke(c, null, 7); break; }
      case "talkA": { c.beginPath(); c.moveTo(mx - 38, my); c.quadraticCurveTo(mx, my + 34, mx + 38, my); c.closePath(); fillStroke(c, "#5a1f1c", 7); break; }
      case "grin": case "laugh": case "cry": {
        const w = kind === "laugh" ? 62 : kind === "cry" ? 46 : 54, h = kind === "laugh" ? 64 : kind === "cry" ? 40 : 44, top = kind === "cry" ? my + 8 : my - 10;
        c.beginPath();
        if (kind === "cry") { c.moveTo(mx - w, top + h * 0.6); c.quadraticCurveTo(mx, top - h * 0.5, mx + w, top + h * 0.6); c.closePath(); }
        else { c.moveTo(mx - w, top); c.lineTo(mx + w, top); c.quadraticCurveTo(mx + w * 0.9, top + h * 1.3, mx, top + h * 1.2); c.quadraticCurveTo(mx - w * 0.9, top + h * 1.3, mx - w, top); c.closePath(); }
        fillStroke(c, "#5a1f1c");
        c.save(); c.clip();
        if (kind !== "cry") { c.fillStyle = "#ffffff"; c.fillRect(mx - w, top - 2, w * 2, 15); }
        ell(c, mx, top + h * 1.15, w * 0.6, h * 0.42); fillStroke(c, "#e0716b"); c.restore();
        c.beginPath();
        if (kind === "cry") { c.moveTo(mx - w, top + h * 0.6); c.quadraticCurveTo(mx, top - h * 0.5, mx + w, top + h * 0.6); c.closePath(); }
        else { c.moveTo(mx - w, top); c.lineTo(mx + w, top); c.quadraticCurveTo(mx + w * 0.9, top + h * 1.3, mx, top + h * 1.2); c.quadraticCurveTo(mx - w * 0.9, top + h * 1.3, mx - w, top); c.closePath(); }
        fillStroke(c, null, 7); break;
      }
    }
  }
  function drop(c, x, y, s, col) {
    c.beginPath(); c.moveTo(x, y - 22 * s); c.bezierCurveTo(x + 14 * s, y - 4 * s, x + 13 * s, y + 12 * s, x, y + 12 * s); c.bezierCurveTo(x - 13 * s, y + 12 * s, x - 14 * s, y - 4 * s, x, y - 22 * s);
    fillStroke(c, col || "#7cc8f2", 4.5 * s); ell(c, x - 4 * s, y + 2 * s, 3 * s, 4.5 * s); fillStroke(c, "#ffffff");
  }

  // ---------- headwear ----------
  function shemaghFill(c, path, L, base) {
    c.save(); c.fillStyle = base; c.fill(path); c.clip(path);
    const red = L.headColor, step = 21;
    c.fillStyle = red;
    for (let y = -20; y < 760; y += step) for (let x = -20 - ((y / step) % 2) * step / 2; x < 640; x += step) {
      c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x + 6, y); c.lineTo(x, y + 6); c.lineTo(x - 6, y); c.closePath(); c.fill();
    }
    c.globalAlpha = 0.35; c.lineWidth = 2.2; c.strokeStyle = red;
    for (let y = -20; y < 760; y += step * 2) { c.beginPath(); c.moveTo(0, y); c.lineTo(600, y); c.stroke(); }
    c.restore();
  }
  function clothBack(c, L, hx, hy, R, kind) {
    const base = kind === "shemagh" ? "#f6f2ea" : kind === "hijab" ? L.headColor : "#f3f1ea";
    const bottom = hy + R + (kind === "hijab" ? 150 : 62);
    const P = new Path2D();
    P.moveTo(hx - R * 0.99, hy - 18);
    P.bezierCurveTo(hx - R * 1.08, hy + R * 0.45, hx - R * 1.2, hy + R * 0.95, hx - R * 1.1, bottom);
    P.quadraticCurveTo(hx - R * 0.8, bottom + 22, hx - R * 0.4, bottom + 6);
    P.lineTo(hx + R * 0.4, bottom + 6);
    P.quadraticCurveTo(hx + R * 0.8, bottom + 22, hx + R * 1.1, bottom);
    P.bezierCurveTo(hx + R * 1.2, hy + R * 0.95, hx + R * 1.08, hy + R * 0.45, hx + R * 0.99, hy - 18);
    P.arc(hx, hy - 10, R * 1.04, -0.08, Math.PI + 0.08, true);
    P.closePath();
    if (kind === "shemagh") shemaghFill(c, P, L, base); else { c.fillStyle = base; c.fill(P); }
    c.lineWidth = 8; c.strokeStyle = INK; c.lineJoin = "round"; c.stroke(P);
    const fold = kind === "shemagh" ? "rgba(120,20,30,0.40)" : "rgba(120,110,95,0.40)";
    for (const sx of [-1, 1]) curve(c, [hx + sx * R * 1.02, hy + 40], [hx + sx * R * 1.16, hy + R * 0.8], [hx + sx * R * 0.98, bottom - 4], 4, fold);
  }
  function clothTop(c, L, hx, hy, R, kind, turn) {
    const base = kind === "shemagh" ? "#f6f2ea" : "#f3f1ea";
    const px = hx + turn * 28;
    const P = new Path2D();
    P.moveTo(hx - R * 1.04, hy - 8);
    P.arc(hx, hy - 6, R * 1.05, Math.PI + 0.04, -0.04);
    P.lineTo(hx + R * 1.04, hy - 8);
    P.quadraticCurveTo(hx + R * 0.72, hy - R * 0.5, px + R * 0.12, hy - R * 0.5);
    P.lineTo(px, hy - R * 0.4);
    P.lineTo(px - R * 0.12, hy - R * 0.5);
    P.quadraticCurveTo(hx - R * 0.72, hy - R * 0.5, hx - R * 1.04, hy - 8);
    P.closePath();
    if (kind === "shemagh") shemaghFill(c, P, L, base); else { c.fillStyle = base; c.fill(P); }
    c.lineWidth = 8; c.strokeStyle = INK; c.lineJoin = "round"; c.stroke(P);
    const fold = kind === "shemagh" ? "rgba(120,20,30,0.4)" : "rgba(120,110,95,0.4)";
    curve(c, [hx - R * 0.6, hy - R * 0.85], [hx - R * 0.2, hy - R * 0.55], [px - R * 0.1, hy - R * 0.5], 4, fold);
    curve(c, [hx + R * 0.6, hy - R * 0.85], [hx + R * 0.2, hy - R * 0.55], [px + R * 0.1, hy - R * 0.5], 4, fold);
  }
  function drawHelmet(c, L, hx, hy, R, turn) {
    const col = L.headColor || "#5a6142", dark = shade(col, 0.70);
    // shallow dome
    c.beginPath(); c.moveTo(hx - R * 0.92, hy - R * 0.52);
    c.bezierCurveTo(hx - R * 1.0, hy - R * 1.42, hx + R * 1.0, hy - R * 1.42, hx + R * 0.92, hy - R * 0.52);
    c.closePath(); fillStroke(c, col, 8);
    // wide flat brim
    ell(c, hx + turn * 6, hy - R * 0.50, R * 1.34, R * 0.21); fillStroke(c, dark, 8);
    // a rim line and a chinstrap
    c.beginPath(); c.moveTo(hx - R * 0.92, hy - R * 0.62); c.quadraticCurveTo(hx, hy - R * 0.90, hx + R * 0.92, hy - R * 0.62); fillStroke(c, null, 5, "rgba(20,20,18,0.45)");
    c.beginPath(); c.moveTo(hx - R * 0.86, hy - R * 0.34); c.quadraticCurveTo(hx, hy + R * 0.34, hx + R * 0.86, hy - R * 0.34); fillStroke(c, null, 6, "rgba(30,26,20,0.75)");
  }

  function drawCap(c, L, hx, hy, R, turn) {
    const col = L.headColor, dark = shade(col, 0.72);
    c.beginPath(); c.moveTo(hx - R * 1.0, hy - R * 0.42); c.bezierCurveTo(hx - R * 1.02, hy - R * 1.36, hx + R * 1.02, hy - R * 1.36, hx + R * 1.0, hy - R * 0.42); c.closePath(); fillStroke(c, col, 8);
    curve(c, [hx + turn * 20, hy - R * 1.1], [hx + turn * 30 - R * 0.05, hy - R * 0.75], [hx + turn * 40, hy - R * 0.45], 5, dark);
    ell(c, hx + turn * 20, hy - R * 1.1, 14, 9); fillStroke(c, dark, 5);
    ell(c, hx + turn * 34, hy - R * 0.42, R * 1.1, R * 0.15); fillStroke(c, dark, 8);
    c.beginPath(); c.roundRect(hx + turn * 30 - 40, hy - R * 0.86, 80, 44, 10); fillStroke(c, "#f4efe2", 5);
  }
  function drawTurban(c, L, hx, hy, R) {
    const col = L.headColor, dark = shade(col, 0.75);
    ell(c, hx, hy - R * 0.62, R * 1.13, R * 0.66); fillStroke(c, col, 8);
    for (let i = 0; i < 3; i++) curve(c, [hx - R * 1.0, hy - R * (0.5 + i * 0.22)], [hx, hy - R * (0.98 + i * 0.18)], [hx + R * 1.0, hy - R * (0.42 + i * 0.22)], 5, dark);
    c.beginPath(); c.moveTo(hx - R * 1.04, hy - R * 0.3); c.quadraticCurveTo(hx, hy - R * 0.6, hx + R * 1.04, hy - R * 0.3); c.lineTo(hx + R * 1.06, hy - R * 0.52); c.quadraticCurveTo(hx, hy - R * 0.86, hx - R * 1.06, hy - R * 0.52); c.closePath(); fillStroke(c, dark, 7);
  }
  function drawKufi(c, L, hx, hy, R) {
    c.beginPath(); c.moveTo(hx - R * 0.96, hy - R * 0.36); c.bezierCurveTo(hx - R * 0.92, hy - R * 1.18, hx + R * 0.92, hy - R * 1.18, hx + R * 0.96, hy - R * 0.36); c.quadraticCurveTo(hx, hy - R * 0.5, hx - R * 0.96, hy - R * 0.36); c.closePath();
    fillStroke(c, clothPattern(c, L.headColor === DEF.headColor ? "#f6f4ee" : L.headColor, "#8b8b8b", "dots"), 8);
  }
  function drawHair(c, L, hx, hy, R) {
    const col = L.beardColor;
    c.beginPath(); c.moveTo(hx - R * 1.0, hy); c.arc(hx, hy - 4, R * 1.02, Math.PI, 0); c.lineTo(hx + R * 1.0, hy);
    for (let i = 0; i <= 8; i++) { const u = i / 8, x = hx + R * (1.0 - 2 * u), y = hy - R * (i % 2 ? 0.5 : 0.36) - Math.sin(u * Math.PI) * R * 0.08; c.lineTo(x, y); }
    c.closePath(); fillStroke(c, col, 8);
  }
  function hijabFront(c, L, hx, hy, R) {
    c.save(); c.beginPath(); c.arc(hx, hy, R * 1.08, 0, Math.PI * 2); c.ellipse(hx, hy + 18, R * 0.78, R * 0.86, 0, 0, Math.PI * 2, true); c.closePath();
    fillStroke(c, L.headColor); c.restore();
    ell(c, hx, hy + 18, R * 0.78, R * 0.86); fillStroke(c, null, 7);
    c.beginPath(); c.arc(hx, hy, R * 1.08, 0, Math.PI * 2); fillStroke(c, null, 8);
  }

  // ---------- the whole figure ----------
  function draw(c, L, S, t) {
    const sz = L.size || 1, kid = sz < 0.85;
    c.__skin = L.skin;
    const bob = S.walk != null ? Math.abs(Math.sin(S.walk * Math.PI * 2)) * -14 : 0;
    const hx = 300, hy = (kid ? 300 : 235) + bob, R = kid ? 175 : 165, turn = S.turn || 0;
    const wide = L.build === "wide" ? 1.12 : L.build === "slim" ? 0.92 : 1;
    const top = hy + R * 0.82, bottom = kid ? 790 : 812, x0 = 300 - 145 * wide, x1 = 300 + 145 * wide;
    const legY0 = bottom - 12, footY = 966;
    const walk = S.walk, sw = walk == null ? 0 : Math.sin(walk * Math.PI * 2);
    const run = S.pose === "run";
    // legs and feet
    const lift = (k) => walk == null ? 0 : Math.max(0, k * sw) * (run ? 70 : 34);
    for (const [k, lx] of [[1, 262], [-1, 338]]) {
      const fy = footY - lift(k), fx = lx + (k > 0 ? -6 : 6) - (walk == null ? 0 : k * sw * (run ? 26 : 8));
      line(c, [[lx, legY0], [lx + (fy < footY - 4 ? (k > 0 ? -16 : 16) : 0), (legY0 + fy) / 2], [fx, fy]], 13);
      ell(c, fx + (k > 0 ? -12 : 12), fy + 4, 33, 15, k > 0 ? -0.06 : 0.06); fillStroke(c, "#1c1512");
    }
    // arms (behind or in front of the head)
    const hands = poseHands(S.pose || "stand", S.side || "r", t, walk);
    const shL = [x0 + 16, top + 50], shR = [x1 - 16, top + 50];
    const armsDraw = () => {
      for (const [sh, hd, out] of [[shL, hands.L, -1], [shR, hands.R, 1]]) {
        const a1 = ik(sh[0], sh[1], hd[0], hd[1], 152, 148, 1), a2 = ik(sh[0], sh[1], hd[0], hd[1], 152, 148, -1);
        const s = Math.abs(a1.e[0] - 300) + 0.3 * a1.e[1] >= Math.abs(a2.e[0] - 300) + 0.3 * a2.e[1] ? a1 : a2;
        line(c, [sh, s.e, s.h], 12);
        ell(c, s.h[0], s.h[1], 19, 19); fillStroke(c, L.skin, 5);
      }
      if (hands.item && S.hold && S.hold !== "none") drawItem(c, S.hold, hands.item === "L" ? hands.L : hands.R, t);
    };
    // the robe
    const rs = 92 * wide, rb = 44, fl = L.wear === "abaya" ? 22 : 12, rp = new Path2D();
    rp.moveTo(x0 + rs, top); rp.lineTo(x1 - rs, top); rp.quadraticCurveTo(x1, top, x1, top + rs);
    rp.quadraticCurveTo(x1 + fl + (wide > 1 ? 26 : 0), (top + bottom) / 2 + 40, x1 + fl, bottom - rb);
    rp.quadraticCurveTo(x1 + fl, bottom, x1 + fl - rb, bottom); rp.lineTo(x0 - fl + rb, bottom); rp.quadraticCurveTo(x0 - fl, bottom, x0 - fl, bottom - rb);
    rp.quadraticCurveTo(x0 - fl - (wide > 1 ? 26 : 0), (top + bottom) / 2 + 40, x0, top + rs); rp.quadraticCurveTo(x0, top, x0 + rs, top); rp.closePath();
    c.save();
    c.fillStyle = L.color; c.fill(rp);
    c.save(); c.clip(rp);
    const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, "rgba(255,255,255,0.10)"); g.addColorStop(0.55, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(60,40,30,0.16)");
    c.fillStyle = g; c.fillRect(0, 0, DW, DH);
    if (L.wear === "thobe" || L.wear === "robe" || L.wear === "abaya") {
      const ink = L.wear === "abaya" ? "rgba(255,255,255,0.18)" : "rgba(110,100,90,0.35)";
      line(c, [[300 + turn * 20, top + 4], [300 + turn * 20, top + 150]], 5, ink);
      for (const y of [top + 60, top + 110]) { ell(c, 300 + turn * 20 + 10, y, 6, 6); fillStroke(c, ink); }
      curve(c, [x0 + 60, bottom - 120], [x0 + 50, bottom - 50], [x0 + 70, bottom - 8], 4, ink);
      curve(c, [x1 - 70, bottom - 140], [x1 - 60, bottom - 60], [x1 - 78, bottom - 8], 4, ink);
      if (L.wear === "robe") { c.fillStyle = shade(L.color, 0.7); c.fillRect(x0 - 40, top + 230, (x1 - x0) + 80, 34); }
      if (L.wear === "abaya") { c.fillStyle = L.color2 || "#b08a3e"; c.fillRect(296, top, 8, bottom - top); }
    } else if (L.wear === "coverall") {
      const d = shade(L.color, 0.68);
      line(c, [[300, top + 8], [300, bottom - 4]], 6, d);
      c.fillStyle = d; c.fillRect(x0 - 40, top + 236, (x1 - x0) + 80, 30);
      c.beginPath(); c.roundRect(284, top + 236, 32, 30, 5); fillStroke(c, "#c9b46a", 4, d);
      for (const px of [x0 + 52, x1 - 108]) { c.beginPath(); c.roundRect(px, top + 112, 56, 62, 6); fillStroke(c, null, 5, d); line(c, [[px, top + 130], [px + 56, top + 130]], 4, d); }
      c.beginPath(); c.roundRect(x1 - 112, top + 64, 70, 28, 6); fillStroke(c, "#f2ede1", 3, d);
      c.fillStyle = "rgba(30,25,20,0.22)"; for (const [a, b, r] of [[x0 + 70, bottom - 90, 16], [x1 - 60, bottom - 160, 11], [x0 + 120, top + 300, 9]]) { ell(c, a, b, r, r * 0.7); c.fill(); }
      line(c, [[300, bottom - 2], [300, bottom - 70]], 5, d);
    } else if (L.wear === "shirt") {
      c.fillStyle = L.color2 || "#3b4a6b"; c.fillRect(0, bottom - 160, DW, 200);
      line(c, [[300, bottom - 160], [300, bottom]], 5, shade(L.color2 || "#3b4a6b", 0.6));
    }
    c.restore();
    c.lineWidth = 8; c.strokeStyle = INK; c.lineJoin = "round"; c.stroke(rp);
    c.restore();
    if (L.wear === "coverall" || L.wear === "shirt") {
      const d = shade(L.color, 0.62);
      c.beginPath(); c.moveTo(300 - 62, top + 2); c.lineTo(300 - 10, top + 2); c.lineTo(300 - 26, top + 62); c.closePath(); fillStroke(c, shade(L.color, 1.08), 5, d);
      c.beginPath(); c.moveTo(300 + 62, top + 2); c.lineTo(300 + 10, top + 2); c.lineTo(300 + 26, top + 62); c.closePath(); fillStroke(c, shade(L.color, 1.08), 5, d);
    } else if (L.wear === "thobe") {
      c.beginPath(); c.ellipse(300 + turn * 20, top + 8, 52, 18, 0, 0, Math.PI); fillStroke(c, null, 5, "rgba(110,100,90,0.6)");
    }
    if (!hands.front) armsDraw();
    // headwear behind the face
    const head = L.head;
    if (head === "shemagh" || head === "ghutra" || head === "hijab") clothBack(c, L, hx, hy, R, head);
    // ears
    if (head === "cap" || head === "helmet" || head === "hair" || head === "none" || head === "kufi" || head === "turban") for (const sx of [-1, 1]) { ell(c, hx + sx * R * 0.98, hy + 18, 26, 34); fillStroke(c, L.skin, 7); }
    // the head
    ell(c, hx, hy, R, R); fillStroke(c, L.skin);
    c.save(); ell(c, hx, hy, R, R); c.clip();
    const rg = c.createRadialGradient(hx - R * 0.35, hy - R * 0.4, R * 0.1, hx, hy, R * 1.15);
    rg.addColorStop(0, "rgba(255,255,255,0.18)"); rg.addColorStop(0.7, "rgba(255,255,255,0)"); rg.addColorStop(1, "rgba(150,100,70,0.22)");
    c.fillStyle = rg; c.fillRect(0, 0, DW, DH); c.restore();
    ell(c, hx, hy, R, R); fillStroke(c, null, 9);
    // the face
    const F = FACE[S.face] || FACE.neutral, fx = hx + turn * 40;
    const look = S.look || (F.lookUp ? [0.6, -0.7] : [turn * 0.8, 0.05]);
    const blink = S.blink;
    if (L.age === "old") { for (const sx of [-1, 1]) curve(c, [fx + sx * 100, hy + 40], [fx + sx * 112, hy + 60], [fx + sx * 100, hy + 80], 4, "rgba(80,50,40,0.45)"); }
    const beardCol = L.age === "old" ? "#9a958e" : L.beardColor;
    if (L.beard && L.beard !== "none") drawBeard(c, L.beard, hx, hy, R, fx, beardCol);
    const ey = hy - 6;
    if (L.glasses !== "sun") { drawEye(c, fx - 58, ey, 1, F.eyes, look, F.pupil, blink, 0); drawEye(c, fx + 58, ey, 1, F.eyes, look, F.pupil, blink, 1); }
    const by = ey - 66;
    for (const sx of [-1, 1]) {
      const lift = F.brows[0] || 0, tilt = F.brows[1] || 0, bx = fx + sx * 58;
      const inner = [bx - sx * 26, by + lift + tilt * 0.9], outer = [bx + sx * 30, by + lift - tilt * 0.4];
      if (F.odd === "smug") { if (sx > 0) { inner[1] = by - 20; outer[1] = by - 28; } else { inner[1] = by + 8; outer[1] = by + 2; } }
      if (F.odd === "think" && sx > 0) { inner[1] = by - 24; outer[1] = by - 30; }
      if (F.odd === "confused") { if (sx < 0) { inner[1] = by - 24; outer[1] = by - 30; } else { inner[1] = by + 6; outer[1] = by + 6; } }
      line(c, [inner, outer], 12, L.age === "old" ? "#8a857f" : beardCol);
    }
    curve(c, [fx + 6, hy + 22], [fx + 26, hy + 52], [fx - 2, hy + 60], 6, "rgba(36,26,21,0.75)");
    const my = hy + 104;
    if (L.moustache && L.beard !== "full") drawMoustache(c, fx, my, beardCol);
    drawMouth(c, fx, my, F.mouth, S.talk || 0, L.skin);
    if (L.moustache && L.beard === "full") drawMoustache(c, fx, my, beardCol);
    if (F.sweat || S.sweat) { drop(c, fx + 112, hy - 70, 1.1); drop(c, fx - 120, hy - 40, 0.8); }
    if (F.tears) { for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(fx + sx * 60 - 10, ey + 20); c.quadraticCurveTo(fx + sx * 70, ey + 90, fx + sx * 64, hy + R * 0.9); c.lineTo(fx + sx * 84, hy + R * 0.85); c.quadraticCurveTo(fx + sx * 82, ey + 80, fx + sx * 60 + 12, ey + 20); c.closePath(); fillStroke(c, "#8fd3f7", 4); } }
    if (S.face === "smile" || S.face === "happy" || S.face === "laugh" || S.face === "proud") for (const sx of [-1, 1]) { ell(c, fx + sx * 96, hy + 56, 24, 14); c.fillStyle = "rgba(240,120,110,0.28)"; c.fill(); }
    // headwear on top
    if (head === "shemagh" || head === "ghutra") clothTop(c, L, hx, hy, R, head, turn);
    else if (head === "cap") drawCap(c, L, hx, hy, R, turn);
    else if (head === "helmet") drawHelmet(c, L, hx, hy, R, turn);
    else if (head === "turban") drawTurban(c, L, hx, hy, R);
    else if (head === "kufi") drawKufi(c, L, hx, hy, R);
    else if (head === "hair") drawHair(c, L, hx, hy, R);
    else if (head === "hijab") hijabFront(c, L, hx, hy, R);
    if (L.glasses === "sun") {
      for (const sx of [-1, 1]) { c.beginPath(); c.roundRect(fx + sx * 60 - 54, ey - 40, 108, 82, 28); fillStroke(c, "#15191e", 7); line(c, [[fx + sx * 60 - 30, ey - 20], [fx + sx * 60 - 6, ey - 30]], 7, "rgba(255,255,255,0.6)"); }
      line(c, [[fx - 10, ey - 18], [fx + 10, ey - 18]], 8);
    } else if (L.glasses === "round") { for (const sx of [-1, 1]) { ell(c, fx + sx * 58, ey, 46, 46); fillStroke(c, null, 6); } line(c, [[fx - 12, ey - 6], [fx + 12, ey - 6]], 6); }
    if (hands.front) armsDraw();
  }
  function drawBeard(c, kind, hx, hy, R, fx, col) {
    if (kind === "goatee") {
      c.beginPath(); c.moveTo(fx - 40, hy + 128); c.quadraticCurveTo(fx, hy + 120, fx + 40, hy + 128); c.bezierCurveTo(fx + 44, hy + R - 6, fx + 16, hy + R + 30, fx, hy + R + 44); c.bezierCurveTo(fx - 16, hy + R + 30, fx - 44, hy + R - 6, fx - 40, hy + 128); c.closePath();
      fillStroke(c, col, 6); return;
    }
    const full = kind === "full", stub = kind === "stubble";
    const down = full ? 58 : stub ? 0 : 16, inner = full ? 64 : 92;
    c.beginPath();
    c.moveTo(hx - R * 0.97, hy + (full ? 0 : 24));
    c.quadraticCurveTo(hx - R * 0.98, hy + R * 0.9 + down * 0.5, hx, hy + R + down);
    c.quadraticCurveTo(hx + R * 0.98, hy + R * 0.9 + down * 0.5, hx + R * 0.97, hy + (full ? 0 : 24));
    c.quadraticCurveTo(hx + R * 0.82, hy + inner + 10, fx + 60, hy + inner + 12);
    c.quadraticCurveTo(fx, hy + inner + (full ? -6 : 0), fx - 60, hy + inner + 12);
    c.quadraticCurveTo(hx - R * 0.82, hy + inner + 10, hx - R * 0.97, hy + (full ? 0 : 24));
    c.closePath();
    if (stub) { c.fillStyle = col; c.globalAlpha = 0.28; c.fill(); c.globalAlpha = 1; }
    else fillStroke(c, col, 7);
  }
  function drawMoustache(c, fx, my, col) {
    c.beginPath(); c.moveTo(fx - 64, my - 4); c.quadraticCurveTo(fx - 40, my - 34, fx, my - 24); c.quadraticCurveTo(fx + 40, my - 34, fx + 64, my - 4);
    c.quadraticCurveTo(fx + 34, my - 12, fx, my - 10); c.quadraticCurveTo(fx - 34, my - 12, fx - 64, my - 4); c.closePath(); fillStroke(c, col, 6);
  }
  function drawItem(c, kind, h, t) {
    const [x, y] = h;
    c.save();
    if (kind === "can") {
      c.beginPath(); c.roundRect(x - 26, y - 70, 52, 92, 8); fillStroke(c, "#d9312c", 6);
      c.save(); c.clip(); c.fillStyle = "#ffffff"; c.beginPath(); c.moveTo(x - 30, y - 20); c.quadraticCurveTo(x, y - 36, x + 30, y - 24); c.lineTo(x + 30, y - 10); c.quadraticCurveTo(x, y - 22, x - 30, y - 6); c.closePath(); c.fill();
      c.fillStyle = "rgba(255,255,255,0.8)"; for (let i = 0; i < 7; i++) { ell(c, x - 18 + (i * 13) % 36, y - 56 + i * 11, 3, 4); c.fill(); } c.restore();
      ell(c, x, y - 70, 24, 7); fillStroke(c, "#cdd2d8", 5);
    } else if (kind === "phone") { c.beginPath(); c.roundRect(x - 22, y - 50, 44, 82, 9); fillStroke(c, "#1d2128", 6); c.fillStyle = "#5ab0e8"; c.fillRect(x - 15, y - 42, 30, 60); }
    else if (kind === "beads") { for (let i = 0; i < 13; i++) { const a = (i / 13) * Math.PI * 2, bx = x + Math.sin(a) * 26 + Math.sin(t * 3) * 3, by = y + 40 + Math.cos(a) * 44; ell(c, bx, by, 9, 9); fillStroke(c, "#c98a2e", 3.5); } ell(c, x, y + 92, 7, 14); fillStroke(c, "#8a5a1e", 3.5); }
    else if (kind === "wrench") { c.translate(x, y); c.rotate(-0.6); c.beginPath(); c.roundRect(-9, -95, 18, 110, 8); fillStroke(c, "#aab1ba", 5); ell(c, 0, -104, 24, 20); fillStroke(c, "#aab1ba", 5); c.fillStyle = "#e9edf2"; c.fillRect(-7, -128, 14, 26); }
    else if (kind === "money") { for (let i = 0; i < 3; i++) { c.save(); c.translate(x, y - 10); c.rotate(-0.5 + i * 0.35); c.beginPath(); c.roundRect(-18, -64, 36, 70, 6); fillStroke(c, "#6fbf6a", 5); ell(c, 0, -30, 9, 12); fillStroke(c, null, 3.5); c.restore(); } }
    else if (kind === "key") { ell(c, x + 10, y - 22, 18, 18); fillStroke(c, "#e0b12a", 5); line(c, [[x + 10, y - 4], [x + 10, y + 46]], 9, "#e0b12a"); }
    else if (kind === "paper") { c.beginPath(); c.rect(x - 40, y - 76, 80, 104); fillStroke(c, "#fbf6ea", 5); for (let i = 0; i < 5; i++) line(c, [[x - 28, y - 56 + i * 16], [x + 28, y - 56 + i * 16]], 3, "rgba(40,30,20,0.5)"); }
    else if (kind === "cup") { c.beginPath(); c.moveTo(x - 24, y - 34); c.lineTo(x + 24, y - 34); c.lineTo(x + 16, y + 10); c.lineTo(x - 16, y + 10); c.closePath(); fillStroke(c, "#f4efe2", 5); }
    c.restore();
  }

  // ---------- the 3D cut-out ----------
  function make(lookIn) {
    const L = Object.assign({}, DEF, lookIn || {});
    if (!L.seed) { let s = 0; for (const ch of JSON.stringify(lookIn || {})) s = (s * 31 + ch.charCodeAt(0)) >>> 0; L.seed = (s % 1000) / 100; }
    const cv = document.createElement("canvas"); cv.width = DW; cv.height = DH;
    const ctx = cv.getContext("2d");
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = T.LinearMipmapLinearFilter;
    const H = 1.8 * (L.size || 1), Wm = H * DW / DH;
    const geo = new T.PlaneGeometry(Wm, H); geo.translate(0, H / 2 - H * 0.016, 0);
    const vis = new T.MeshBasicMaterial({ map: tex, alphaTest: 0.5, alphaToCoverage: true, side: T.DoubleSide, color: new T.Color(1, 1, 1) });
    const shadowM = new T.MeshBasicMaterial({ map: tex, alphaTest: 0.5, colorWrite: false, depthWrite: false, side: T.DoubleSide });
    const face = new T.Mesh(geo, vis), shadow = new T.Mesh(geo, shadowM);
    face.castShadow = false; face.receiveShadow = false; shadow.castShadow = true; shadow.receiveShadow = false;
    face.renderOrder = 2;
    const obj = new T.Group(); obj.add(face); obj.add(shadow);
    let lastKey = "", res = 1;
    function set(S, t, camPos, sunDir, tint) {
      S = S || {};
      const r = S.res || 1;
      if (r !== res) { res = r; cv.width = Math.round(DW * r); cv.height = Math.round(DH * r); lastKey = ""; tex.dispose(); }
      const blinkPh = (t + L.seed * 0.73) % 3.4;
      const st = Object.assign({}, S, { blink: S.blink != null ? S.blink : blinkPh < 0.11 });
      const talkQ = st.talk ? (Math.floor(t * 11 + L.seed) % 3) / 2 : 0;
      st.talk = talkQ;
      const animT = ["panic", "wipe", "wave", "cheer"].includes(st.pose) || st.hold === "beads" ? Math.round(t * 15) / 15 : 0;
      const key = JSON.stringify([st.pose, st.face, st.turn, st.look, st.talk, st.walk == null ? null : Math.round(st.walk * 24) / 24, st.hold, st.side, st.blink, st.sweat, animT, res]);
      if (key !== lastKey) {
        lastKey = key;
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.setTransform(res, 0, 0, res, 0, 0);
        draw(ctx, L, st, animT);
        tex.needsUpdate = true;
      }
      if (camPos) face.rotation.y = Math.atan2(camPos.x - obj.position.x, camPos.z - obj.position.z) - obj.rotation.y;
      if (sunDir) shadow.rotation.y = Math.atan2(sunDir.x, sunDir.z) - obj.rotation.y;
      if (tint) vis.color.setRGB(tint[0], tint[1], tint[2]);
    }
    return { obj, set, look: L, height: H, headY: H * 0.765, canvas: cv };
  }

  window.People = { make, FACES, POSES, HOLDS, DEF, drop };
})();
/* English footer: the cast rig of «ستيكمان خام»: one 2D canvas rig (head, face, robe, stick limbs, headwear, held items) drawn per state and stood in the 3D world as a camera-facing cut-out with a sun-facing shadow caster. */
