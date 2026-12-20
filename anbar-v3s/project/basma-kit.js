/* Basma kit: helpers for the quick (HTML canvas) test frames.
   Load after fonts.css and (optionally) maps/basma_map50m.js. Everything is deterministic: same t, same picture. */
(function () {
  const K = {};
  // ---------- random & easing ----------
  K.rng = function (seed) { let a = seed >>> 0 || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  K.clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  K.seg = (t, a, b) => K.clamp((t - a) / (b - a));
  K.ease = (u) => { u = K.clamp(u); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };

  // ---------- Arabic text (rules/arabic.md built in) ----------
  // o: {font:'Amiri', weight:700, size:64, color:'#222', align:'right'|'center'|'left', halo:'#fff', haloW:8, alpha:1, maxWidth}
  K.arText = function (ctx, str, x, y, o = {}) {
    ctx.save();
    // o.fit = max width in px: shrink the font size (never squash the letters) until the line fits
    if (o.fit) { let sz = o.size || 48; ctx.font = `${o.weight || 400} ${sz}px "${o.font || 'Amiri'}"`; while (sz > 10 && ctx.measureText(str).width > o.fit) { sz -= 2; ctx.font = `${o.weight || 400} ${sz}px "${o.font || 'Amiri'}"`; } o = { ...o, size: sz }; }
    ctx.globalAlpha *= (o.alpha ?? 1);
    ctx.direction = 'rtl';                       // rule 2
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; // rule 3
    ctx.textAlign = o.align || 'right';
    ctx.textBaseline = o.baseline || 'alphabetic';
    ctx.font = `${o.weight || 400} ${o.size || 48}px "${o.font || 'Amiri'}"`;
    if (o.halo) { ctx.lineJoin = 'round'; ctx.lineWidth = o.haloW || 8; ctx.strokeStyle = o.halo; ctx.strokeText(str, x, y, o.maxWidth); }
    ctx.fillStyle = o.color || '#1b1b1b';
    ctx.fillText(str, x, y, o.maxWidth);
    ctx.restore();
    return o.size || 48;
  };
  // Wait until the fonts you use are really loaded (else the first frames use a fallback font = rule 1 failure).
  K.fontsReady = async function (families, sample = 'بصمة ١٢٣') {
    await Promise.all(families.map(f => document.fonts.load(`700 40px "${f}"`, sample).catch(() => {})));
    await document.fonts.ready;
  };

  // ---------- surfaces ----------
  // Paper / parchment / board: base colour + soft blotches + fibres + grain. Cached per (W,H,tone,seed).
  const cache = {};
  K.paper = function (ctx, W, H, tone = '#efe4cc', seed = 7, o = {}) {
    const key = [W, H, tone, seed, o.fibres ?? 1, o.grain ?? 1].join();
    if (!cache[key]) {
      const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), r = K.rng(seed);
      x.fillStyle = tone; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 60; i++) { const px = r() * W, py = r() * H, rad = 80 + r() * 380, g = x.createRadialGradient(px, py, 0, px, py, rad); g.addColorStop(0, `rgba(120,90,50,${0.05 * r()})`); g.addColorStop(1, 'rgba(120,90,50,0)'); x.fillStyle = g; x.fillRect(px - rad, py - rad, rad * 2, rad * 2); }
      x.strokeStyle = 'rgba(110,85,55,0.10)'; x.lineWidth = 1;
      for (let i = 0; i < 1800 * (o.fibres ?? 1); i++) { const px = r() * W, py = r() * H, a = r() * 6.28, l = 5 + r() * 20; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
      const id = x.getImageData(0, 0, W, H), d = id.data;
      for (let i = 0; i < d.length; i += 4) { const n = (r() - .5) * 18 * (o.grain ?? 1); d[i] += n; d[i + 1] += n; d[i + 2] += n; }
      x.putImageData(id, 0, 0); cache[key] = c;
    }
    ctx.drawImage(cache[key], 0, 0);
  };
  K.vignette = function (ctx, W, H, a = 0.35, col = '40,25,10') {
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 1.05); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(1, `rgba(${col},${a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  };

  // Paper card with soft shadow; returns inner box. o: {fill, stroke, radius, shadow}
  K.card = function (ctx, x, y, w, h, o = {}) {
    ctx.save(); ctx.shadowColor = o.shadow ?? 'rgba(40,25,10,0.28)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
    ctx.fillStyle = o.fill || '#f6efe0'; ctx.beginPath(); ctx.roundRect(x, y, w, h, o.radius ?? 10); ctx.fill(); ctx.restore();
    if (o.stroke) { ctx.save(); ctx.strokeStyle = o.stroke; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x, y, w, h, o.radius ?? 10); ctx.stroke(); ctx.restore(); }
    return { x: x + 24, y: y + 24, w: w - 48, h: h - 48 };
  };
  // A strip of translucent masking tape, rotated. 
  K.tape = function (ctx, x, y, w = 140, h = 34, ang = -0.12, col = 'rgba(230,214,160,0.75)') {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = col; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.strokeStyle = 'rgba(120,100,60,0.18)'; ctx.strokeRect(-w / 2, -h / 2, w, h); ctx.restore();
  };
  // Load an image (e.g. an engine render) before drawing: const bg = await K.loadImage('plate.jpg'); ctx.drawImage(bg,0,0,W,H)
  K.loadImage = (src) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('image not found: ' + src)); im.src = src; });

  // ---------- real maps (Natural Earth 1:50m, maps/basma_map50m.js) ----------
  // proj = K.mapProj({lon0,lat0,lon1,lat1}, {x,y,w,h}) : equirectangular with cos(mid-lat) correction, fitted into the box.
  K.mapProj = function (bb, box) {
    const k = Math.cos((bb.lat0 + bb.lat1) / 2 * Math.PI / 180), sx = (bb.lon1 - bb.lon0) * k, sy = bb.lat1 - bb.lat0;
    const s = Math.min(box.w / sx, box.h / sy), ox = box.x + (box.w - sx * s) / 2, oy = box.y + (box.h - sy * s) / 2;
    const f = (lon, lat) => [ox + (lon - bb.lon0) * k * s, oy + (bb.lat1 - lat) * s];
    f.box = box; return f;
  };
  function path(ctx, proj, pts) { ctx.beginPath(); pts.forEach((c, i) => { const p = proj(c[0], c[1]); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); }
  // o: {land, coast, coastW, sea, lakes, rivers, riverW, riverNames:['Tigris',...] (canonical names: maps/rivers.md), historical:true (hide modern reservoirs)}
  K.drawMap = function (ctx, proj, o = {}) {
    const M = window.BASMA_MAP; if (!M) throw new Error('load maps/basma_map50m.js first');
    const b = proj.box; ctx.save(); ctx.beginPath(); ctx.rect(b.x, b.y, b.w, b.h); ctx.clip();
    if (o.sea) { ctx.fillStyle = o.sea; ctx.fillRect(b.x, b.y, b.w, b.h); }
    const rings = (rs) => { ctx.beginPath(); for (const r of rs) { r.forEach((c, i) => { const p = proj(c[0], c[1]); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.closePath(); } };
    for (const poly of M.land) { rings(poly); if (o.land) { ctx.fillStyle = o.land; ctx.fill('evenodd'); } if (o.coast) { ctx.strokeStyle = o.coast; ctx.lineWidth = o.coastW || 2; ctx.lineJoin = 'round'; ctx.stroke(); } }
    if (o.lakes) for (const L of M.lakes) { if (o.historical && L.res) continue; rings(L.c); ctx.fillStyle = o.lakes; ctx.fill('evenodd'); if (o.coast) { ctx.strokeStyle = o.coast; ctx.lineWidth = (o.coastW || 2) * 0.6; ctx.stroke(); } }
    if (o.rivers) for (const R of M.rivers) { if (o.riverNames && !o.riverNames.includes(R.n)) continue; if (o.historical && R.mod) continue; path(ctx, proj, R.c); ctx.strokeStyle = o.rivers; ctx.lineWidth = o.riverW || 1.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); }
    ctx.restore();
  };
  // A place marker + Arabic label with a halo. o: {font (default Tajawal),size,color,dot,halo,haloW (7; use 10–12 on textured styles),fit,side:'right'|'left'|'above'|'below',dx,dy}
  K.place = function (ctx, proj, lon, lat, name, o = {}) {
    const [x, y] = proj(lon, lat), r = o.r || 7;
    ctx.save(); ctx.fillStyle = o.dot || '#fff'; ctx.strokeStyle = o.color || '#222'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore();
    const side = o.side || 'left', sz = o.size || 34, gap = r + 8 + (o.dx || 0);
    const pos = { left: [x - gap, y + sz * 0.35, 'right'], right: [x + gap, y + sz * 0.35, 'left'], above: [x, y - gap, 'center'], below: [x, y + gap + sz * 0.8, 'center'] }[side];
    K.arText(ctx, name, pos[0], pos[1] + (o.dy || 0), { fit: o.fit, font: o.font || 'Tajawal', weight: o.weight || 700, size: sz, color: o.color || '#222', align: pos[2], halo: o.halo ?? 'rgba(255,255,255,0.85)', haloW: o.haloW || 7 });
    return [x, y];
  };
  // Arabic river name at fraction `at` (0 = top of the map, 1 = bottom) of the river's visible part, horizontal, with a halo.
  // o: {at:0.5, dx, dy, font, size, color, halo, haloW, text}  -> uses the river's `ar` name from maps/rivers.md
  K.riverLabel = function (ctx, proj, name, o = {}) {
    const M = window.BASMA_MAP, b = proj.box, pts = []; let best = null;
    for (const R of M.rivers) if (R.n === name) { best = best || R; for (const c of R.c) { const p = proj(c[0], c[1]); if (p[0] > b.x + 20 && p[0] < b.x + b.w - 20 && p[1] > b.y + 20 && p[1] < b.y + b.h - 20) pts.push(p); } }
    if (!best) throw new Error('river not in data: ' + name + ' (see maps/rivers.md)');
    if (!pts.length) return null;                      // river not inside this map
    pts.sort((p, q) => p[1] - q[1]);                   // north -> south along the screen
    const [x, y] = pts[Math.min(pts.length - 1, Math.floor((o.at ?? 0.5) * pts.length))];
    K.arText(ctx, o.text || best.ar || name, x + (o.dx || 0), y + (o.dy || 0), { font: o.font || 'Tajawal', weight: o.weight || 700, size: o.size || 30, color: o.color || '#1d3b5a', align: 'center', halo: o.halo ?? 'rgba(255,255,255,0.9)', haloW: o.haloW || 9 });
    return [x, y];
  };
  // Scale bar in km at the projection's mid latitude. x,y = the bar's RIGHT end (RTL).
  // o: {x,y,km:500,color,font,size,label,halo:'rgba(255,255,255,.85)',haloW:8, plate:true (paper plate under it)}
  K.scaleBar = function (ctx, proj, bb, o = {}) {
    const km = o.km || 500, lat = (bb.lat0 + bb.lat1) / 2, dLon = km / (111.32 * Math.cos(lat * Math.PI / 180));
    const a = proj(bb.lon0, lat), c = proj(bb.lon0 + dLon, lat), w = c[0] - a[0], x = o.x, y = o.y;
    const sz = o.size || 30;
    if (o.plate) { ctx.save(); ctx.fillStyle = o.plate === true ? 'rgba(250,244,230,0.92)' : o.plate; ctx.beginPath(); ctx.roundRect(x - w - 24, y - sz - 26, w + 48, sz + 46, 8); ctx.fill(); ctx.restore(); }
    const bar = () => { ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x, y); ctx.moveTo(x - w, y - 9); ctx.lineTo(x - w, y + 9); ctx.moveTo(x, y - 9); ctx.lineTo(x, y + 9); };
    ctx.save(); ctx.lineCap = 'round'; if (!o.plate && o.halo !== null) { ctx.strokeStyle = o.halo || 'rgba(255,255,255,0.85)'; ctx.lineWidth = 4 + (o.haloW || 8); bar(); ctx.stroke(); }
    ctx.strokeStyle = o.color || '#222'; ctx.lineWidth = 4; bar(); ctx.stroke(); ctx.restore();
    K.arText(ctx, o.label || (km.toLocaleString('ar-EG') + ' كم'), x - w / 2, y - 16, { font: o.font || 'Tajawal', weight: 700, size: sz, color: o.color || '#222', align: 'center', halo: o.plate ? null : (o.halo ?? 'rgba(255,255,255,0.85)'), haloW: o.haloW || 8 });
  };
  // Route through [lon,lat] points, drawn up to progress p (0..1), dashed if o.dash.
  K.drawRoute = function (ctx, proj, pts, p = 1, o = {}) {
    const P = pts.map(c => proj(c[0], c[1])); let L = 0; const seg = []; for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); seg.push(d); L += d; }
    let left = L * K.clamp(p); ctx.save(); ctx.strokeStyle = o.color || '#a3472f'; ctx.lineWidth = o.width || 4; ctx.lineCap = 'round'; if (o.dash) ctx.setLineDash(o.dash);
    ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]);
    for (let i = 0; i < seg.length && left > 0; i++) { const f = Math.min(1, left / seg[i]); ctx.lineTo(P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f); left -= seg[i]; }
    ctx.stroke(); ctx.restore();
  };
  window.BasmaKit = K;
})();
