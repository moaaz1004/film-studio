/* «ستيكمان خام» — the renderer.
 * One WebGL canvas (1080x1920). The scene is drawn into a multisampled target, then one pass adds a soft depth of
 * field, a thin ink line on silhouettes, a warm grade and a light vignette. Nothing reads the clock: a frame is a
 * pure function of the time the film asks for.
 *   Engine.init(canvas, {taps});  Engine.draw(scene, camera, look);  Engine.renderer
 */
(function () {
  "use strict";
  const W = 1080, H = 1920;
  let R, rt, quad, pScene, pCam, mat;

  const VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
  const FS = (taps) => `
    uniform sampler2D tCol; uniform sampler2D tDep;
    uniform vec2 res; uniform float cn; uniform float cf; uniform float focus; uniform float aper; uniform float maxPx;
    uniform float ink; uniform vec3 inkCol; uniform float vign; uniform vec3 tint; uniform float lift; uniform float sat;
    varying vec2 vUv;
    float lz(float d){ return cn * cf / (cf - d * (cf - cn)); }
    float cocAt(vec2 uv){ float z = lz(texture2D(tDep, uv).x); return clamp(abs(1.0 / focus - 1.0 / z) * aper, 0.0, 1.0) * maxPx; }
    float iz(vec2 uv){ return 1.0 / lz(texture2D(tDep, uv).x); }
    void main(){
      vec2 px = 1.0 / res;
      float c0 = cocAt(vUv);
      vec3 acc = texture2D(tCol, vUv).rgb; float ws = 1.0;
      if (c0 > 0.6) {
        for (int i = 1; i < ${taps}; i++) {
          float fi = float(i);
          float r = sqrt(fi / float(${taps})) * c0;
          float a = fi * 2.39996323;
          vec2 uv = vUv + vec2(cos(a), sin(a)) * r * px;
          float w = smoothstep(r - 1.5, r + 0.5, cocAt(uv));
          acc += texture2D(tCol, uv).rgb * w; ws += w;
        }
      }
      vec3 col = acc / ws;
      if (ink > 0.0) {
        vec2 o = px * 1.3;
        float c = iz(vUv);
        float l = iz(vUv - vec2(o.x, 0.0)), r = iz(vUv + vec2(o.x, 0.0)), u = iz(vUv + vec2(0.0, o.y)), d = iz(vUv - vec2(0.0, o.y));
        float lap = (abs(l + r - 2.0 * c) + abs(u + d - 2.0 * c)) / max(c, 1e-4);
        float e = smoothstep(0.10, 0.32, lap) * (1.0 - smoothstep(2.0, 6.0, c0));
        col = mix(col, inkCol, e * ink);
      }
      col = col * tint + lift;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, sat);
      vec2 q = (vUv - 0.5) * vec2(1.0, 1.25);
      col *= 1.0 - vign * smoothstep(0.30, 0.85, length(q));
      gl_FragColor = linearToOutputTexel(vec4(max(col, 0.0), 1.0));
    }`;

  function init(canvas, o) {
    o = o || {};
    R = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance", stencil: false });
    R.setPixelRatio(1);
    R.setSize(W, H, false);
    R.outputColorSpace = THREE.SRGBColorSpace;
    R.toneMapping = THREE.NoToneMapping;
    R.shadowMap.enabled = true;
    R.shadowMap.type = THREE.PCFSoftShadowMap;
    const depth = new THREE.DepthTexture(W, H);
    depth.type = THREE.UnsignedIntType;
    rt = new THREE.WebGLRenderTarget(W, H, { samples: o.samples == null ? 4 : o.samples, type: THREE.HalfFloatType, depthTexture: depth });
    mat = new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: FS(o.taps || 28), depthTest: false, depthWrite: false,
      uniforms: {
        tCol: { value: rt.texture }, tDep: { value: depth }, res: { value: new THREE.Vector2(W, H) },
        cn: { value: 0.1 }, cf: { value: 500 }, focus: { value: 5 }, aper: { value: 0 }, maxPx: { value: 14 },
        ink: { value: 0.55 }, inkCol: { value: new THREE.Color("#2a1d17") }, vign: { value: 0.16 },
        tint: { value: new THREE.Color(1, 1, 1) }, lift: { value: 0 }, sat: { value: 1.06 },
      },
    });
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    quad.frustumCulled = false;
    pScene = new THREE.Scene();
    pScene.add(quad);
    pCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    return R;
  }

  // look: {focus (m), aper (0 = sharp, 3 = soft background, 8 = macro), maxPx, ink (0..1), tint [r,g,b], lift, sat, vign}
  function draw(scene, camera, look) {
    look = look || {};
    const u = mat.uniforms;
    u.cn.value = camera.near; u.cf.value = camera.far;
    u.focus.value = Math.max(0.05, look.focus || 5);
    u.aper.value = look.aper == null ? 2.5 : look.aper;
    u.maxPx.value = look.maxPx || 14;
    u.ink.value = look.ink == null ? 0.55 : look.ink;
    u.vign.value = look.vign == null ? 0.16 : look.vign;
    const t = look.tint || [1, 1, 1];
    u.tint.value.setRGB(t[0], t[1], t[2]);
    u.lift.value = look.lift || 0;
    u.sat.value = look.sat == null ? 1.06 : look.sat;
    R.setRenderTarget(rt);
    R.clear();
    R.render(scene, camera);
    R.setRenderTarget(null);
    R.render(pScene, pCam);
  }

  window.Engine = { init, draw, get renderer() { return R; }, W, H };
})();
/* English footer: the renderer of the free skill «ستيكمان خام» (three.js WebGL, multisampled target, one post pass with depth of field, ink outlines and a grade); time-driven, no wall clock. */
