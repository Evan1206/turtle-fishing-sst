/* v3 Documentary Ocean WebGL + DOF Engine with Deterministic Virtual Clock
   5 effects:
   1. Ripples & Wake (ambient water disturbance + trailing wake)
   2. Fresnel Reflection (grazing-angle surface sheen)
   3. Caustics (underwater light webs)
   4. Volumetric Lighting (diagonal surface god-rays)
   5. Depth of Field (foreground bokeh + rack-focus depth vignette; keeps text & data sharp)
*/
(function () {
  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const recordMode = new URLSearchParams(window.location.search).get("record") === "1";

  const glCanvas = document.getElementById("ocean-webgl");
  const dofCanvas = document.getElementById("dof-fg");
  const dofCtx = dofCanvas ? dofCanvas.getContext("2d") : null;

  const state = {
    time: 0,
    caustics: 0.72,
    volumetric: 0.76,
    fresnel: 0.68,
    dof: 0.78,
    focusX: 0.5,
    focusY: 0.36,
    targetFocusX: 0.5,
    targetFocusY: 0.36,
    rackBlur: 0.0,
    tint: [0.32, 0.78, 0.84],
    ripples: [], // { x, y, t0, amp }
    wake: []     // { x, y, t0 }
  };

  // Deterministic PRNG for foreground bokeh particles
  let seed = 13379;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  }
  const bokeh = Array.from({ length: 18 }, () => ({
    x: rand(),
    y: rand(),
    r: 3.5 + rand() * 11,
    vx: (rand() - 0.5) * 0.008,
    vy: -0.004 - rand() * 0.009,
    alpha: 0.06 + rand() * 0.14,
    phase: rand() * Math.PI * 2,
    depth: 0.4 + rand() * 0.6
  }));

  let width = 390, height = 844;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    const w = Math.min(window.innerWidth, 540);
    const h = Math.round(w * (window.innerHeight / Math.max(1, window.innerWidth)));
    width = window.innerWidth;
    height = window.innerHeight;
    if (glCanvas) {
      glCanvas.width = Math.round(w * dpr);
      glCanvas.height = Math.round(h * dpr);
    }
    if (dofCanvas) {
      dofCanvas.width = Math.round(width * dpr);
      dofCanvas.height = Math.round(height * dpr);
      if (dofCtx) dofCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }
  resize();
  window.addEventListener("resize", resize);

  // WebGL 1.0 shader setup with graceful 2D fallback
  let gl = null, prog = null, locs = {};
  let fallbackCtx = null;

  const vsSrc = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const fsSrc = `
    precision mediump float;
    varying vec2 vUv;
    uniform float uTime;
    uniform vec2 uRes;
    uniform float uCaustics;
    uniform float uVolumetric;
    uniform float uFresnel;
    uniform vec3 uTint;
    uniform vec4 uRipples[6];
    uniform vec3 uWake[10];

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }

    float causticPattern(vec2 uv, float t) {
      vec2 p = uv * 6.2;
      float v1 = sin(p.x * 1.3 + t * 0.55 + sin(p.y * 1.1 - t * 0.35));
      float v2 = cos(p.y * 1.4 - t * 0.45 + cos(p.x * 1.2 + t * 0.30));
      float v3 = sin((p.x + p.y) * 0.95 + t * 0.40);
      float w = abs(v1 + v2 * 0.75 + v3 * 0.55);
      return pow(clamp(1.0 - w * 0.52, 0.0, 1.0), 2.8);
    }

    void main() {
      vec2 uv = vUv;
      vec2 aspect = vec2(uRes.x / max(1.0, uRes.y), 1.0);
      float t = uTime;

      // 1) Caustics (concentrated in upper-mid water column)
      float c1 = causticPattern(uv * aspect, t);
      float c2 = causticPattern(uv * aspect * 1.38 + vec2(1.7, -0.9), -t * 0.72);
      float caust = (c1 * 0.65 + c2 * 0.45) * smoothstep(0.05, 0.92, uv.y) * uCaustics;

      // 2) Volumetric Lighting (diagonal god-rays from surface)
      vec2 rayUv = vec2(uv.x * 1.15 - (1.0 - uv.y) * 0.38, uv.y);
      float beam1 = pow(max(0.0, sin(rayUv.x * 12.0 + t * 0.32) * 0.5 + 0.5), 3.2);
      float beam2 = pow(max(0.0, sin(rayUv.x * 21.0 - t * 0.24 + 1.4) * 0.5 + 0.5), 4.0);
      float depthFade = smoothstep(0.12, 0.98, uv.y);
      float vol = (beam1 * 0.65 + beam2 * 0.42) * depthFade * uVolumetric;

      // 3) Fresnel Reflection (grazing-angle surface band near top horizon)
      float viewCos = clamp(1.0 - uv.y * 0.92, 0.05, 1.0);
      float fres = pow(1.0 - viewCos, 3.4);
      float wave = noise(vec2(uv.x * 14.0 + t * 0.35, uv.y * 28.0 - t * 0.55));
      float glint = smoothstep(0.62, 0.94, wave) * smoothstep(0.58, 0.99, uv.y);
      float fresBand = (fres * 0.45 + glint * 0.52) * smoothstep(0.45, 0.98, uv.y) * uFresnel;

      // 4) Ripples & Wake (ambient water disturbance)
      float ripSum = 0.0;
      for (int i = 0; i < 6; i++) {
        vec4 rp = uRipples[i];
        float age = t - rp.z;
        if (rp.w > 0.001 && age >= 0.0 && age < 3.6) {
          vec2 d = (uv - vec2(rp.x, 1.0 - rp.y)) * aspect;
          float dist = length(d);
          float rad = age * 0.22;
          float ring = exp(-pow((dist - rad) * 46.0, 2.0)) * exp(-age * 1.15);
          float ring2 = exp(-pow((dist - max(0.0, rad - 0.045)) * 54.0, 2.0)) * exp(-age * 1.35) * 0.55;
          ripSum += (ring + ring2) * rp.w;
        }
      }

      float wakeSum = 0.0;
      for (int j = 0; j < 10; j++) {
        vec3 wk = uWake[j];
        float age = t - wk.z;
        if (wk.z > 0.0 && age >= 0.0 && age < 3.2) {
          vec2 d = (uv - vec2(wk.x, 1.0 - wk.y)) * aspect;
          float dist = length(d);
          float spread = 0.012 + age * 0.018;
          float ring = exp(-pow((dist - spread) * 58.0, 2.0)) * exp(-age * 1.05);
          wakeSum += ring * 0.42;
        }
      }

      vec3 col = vec3(0.0);
      col += mix(vec3(0.42, 0.88, 0.90), uTint, 0.35) * caust * 0.58;
      col += mix(vec3(0.55, 0.86, 0.94), uTint, 0.28) * vol * 0.52;
      col += vec3(0.74, 0.92, 0.98) * fresBand * 0.48;
      col += vec3(0.66, 0.94, 0.96) * clamp(ripSum, 0.0, 1.0) * 0.48;
      col += vec3(0.60, 0.92, 0.94) * clamp(wakeSum, 0.0, 1.0) * 0.36;

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  try {
    if (glCanvas) {
      gl = glCanvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: false });
      if (gl) {
        const compile = (type, src) => {
          const s = gl.createShader(type);
          gl.shaderSource(s, src);
          gl.compileShader(s);
          if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
          return s;
        };
        prog = gl.createProgram();
        gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
        gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
        gl.useProgram(prog);

        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
        const aPos = gl.getAttribLocation(prog, "aPos");
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

        locs = {
          uTime: gl.getUniformLocation(prog, "uTime"),
          uRes: gl.getUniformLocation(prog, "uRes"),
          uCaustics: gl.getUniformLocation(prog, "uCaustics"),
          uVolumetric: gl.getUniformLocation(prog, "uVolumetric"),
          uFresnel: gl.getUniformLocation(prog, "uFresnel"),
          uTint: gl.getUniformLocation(prog, "uTint"),
          uRipples: gl.getUniformLocation(prog, "uRipples"),
          uWake: gl.getUniformLocation(prog, "uWake")
        };
        window.__oceanMode = "webgl";
      }
    }
  } catch (e) {
    gl = null;
  }

  if (!gl && glCanvas) {
    fallbackCtx = glCanvas.getContext("2d");
    window.__oceanMode = "canvas2d";
  }

  // 5) Depth of Field overlay (soft peripheral depth vignette + drifting foreground bokeh)
  function renderDof(dt) {
    if (!dofCtx) return;
    dofCtx.clearRect(0, 0, width, height);

    // Smooth rack-focus glide toward target focal point
    const lerpRate = Math.min(1, dt * 2.2);
    state.focusX += (state.targetFocusX - state.focusX) * lerpRate;
    state.focusY += (state.targetFocusY - state.focusY) * lerpRate;
    state.rackBlur *= Math.max(0, 1 - dt * 1.8);

    const strength = state.dof;
    if (strength <= 0.02) return;

    const fx = state.focusX * width;
    const fy = state.focusY * height;
    const rInner = Math.min(width, height) * (0.28 - state.rackBlur * 0.06);
    const rOuter = Math.max(width, height) * 0.78;

    // Gentle optical depth vignette (distant background edges darken/soften while focal plane stays crystal clear)
    const g = dofCtx.createRadialGradient(fx, fy, rInner, fx, fy, rOuter);
    g.addColorStop(0, "rgba(4, 14, 24, 0)");
    g.addColorStop(0.58, `rgba(4, 14, 24, ${(0.08 * strength).toFixed(3)})`);
    g.addColorStop(1, `rgba(3, 10, 18, ${(0.38 * strength + state.rackBlur * 0.14).toFixed(3)})`);
    dofCtx.fillStyle = g;
    dofCtx.fillRect(0, 0, width, height);

    // Foreground out-of-focus drifting marine-snow bokeh particles
    for (let i = 0; i < bokeh.length; i++) {
      const b = bokeh[i];
      if (!reducedMotion) {
        b.x = (b.x + b.vx * dt + 1) % 1;
        b.y = (b.y + b.vy * dt + 1) % 1;
      }
      const bx = b.x * width;
      const by = b.y * height;
      // Keep particles softer near edges, dimmer near text/focal center
      const dNorm = Math.hypot((bx - fx) / width, (by - fy) / height);
      const focusFade = Math.min(1, Math.max(0.18, dNorm * 1.9));
      const rad = b.r * (0.85 + dNorm * 0.75 + state.rackBlur * 0.4);
      const a = b.alpha * strength * focusFade * (0.78 + 0.22 * Math.sin(state.time * 0.9 + b.phase));
      const bg = dofCtx.createRadialGradient(bx, by, 0, bx, by, rad);
      bg.addColorStop(0, `rgba(196, 232, 242, ${a.toFixed(3)})`);
      bg.addColorStop(0.55, `rgba(148, 206, 224, ${(a * 0.42).toFixed(3)})`);
      bg.addColorStop(1, "rgba(148, 206, 224, 0)");
      dofCtx.fillStyle = bg;
      dofCtx.beginPath();
      dofCtx.arc(bx, by, rad, 0, Math.PI * 2);
      dofCtx.fill();
    }
  }

  function renderWebGL() {
    if (gl && prog) {
      gl.viewport(0, 0, glCanvas.width, glCanvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(locs.uTime, state.time);
      gl.uniform2f(locs.uRes, glCanvas.width, glCanvas.height);
      gl.uniform1f(locs.uCaustics, state.caustics);
      gl.uniform1f(locs.uVolumetric, state.volumetric);
      gl.uniform1f(locs.uFresnel, state.fresnel);
      gl.uniform3fv(locs.uTint, state.tint);

      const rData = new Float32Array(24);
      for (let i = 0; i < 6; i++) {
        const rp = state.ripples[i];
        if (rp) {
          rData[i * 4] = rp.x;
          rData[i * 4 + 1] = rp.y;
          rData[i * 4 + 2] = rp.t0;
          rData[i * 4 + 3] = rp.amp;
        }
      }
      gl.uniform4fv(locs.uRipples, rData);

      const wData = new Float32Array(30);
      for (let i = 0; i < 10; i++) {
        const wk = state.wake[i];
        if (wk) {
          wData[i * 3] = wk.x;
          wData[i * 3 + 1] = wk.y;
          wData[i * 3 + 2] = wk.t0;
        }
      }
      gl.uniform3fv(locs.uWake, wData);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } else if (fallbackCtx) {
      const w = glCanvas.width, h = glCanvas.height;
      fallbackCtx.clearRect(0, 0, w, h);
      const grad = fallbackCtx.createLinearGradient(0, 0, w * 0.4, h * 0.7);
      grad.addColorStop(0, `rgba(120, 210, 230, ${(0.18 * state.volumetric).toFixed(3)})`);
      grad.addColorStop(1, "rgba(120, 210, 230, 0)");
      fallbackCtx.fillStyle = grad;
      fallbackCtx.fillRect(0, 0, w, h);
    }
  }

  function stepRender(dt) {
    if (!reducedMotion) state.time += dt;
    renderWebGL();
    renderDof(dt);
  }

  let lastTs = performance.now();
  function rafLoop(now) {
    if (recordMode) return; // driven deterministically by window.__advanceFrame
    const dt = Math.min(0.05, Math.max(0.004, (now - lastTs) / 1000));
    lastTs = now;
    stepRender(dt);
    requestAnimationFrame(rafLoop);
  }
  if (!recordMode) requestAnimationFrame(rafLoop);

  window.OceanFX = {
    state,
    stepRender,
    setMood(opts) {
      if (opts.caustics !== undefined) state.caustics = opts.caustics;
      if (opts.volumetric !== undefined) state.volumetric = opts.volumetric;
      if (opts.fresnel !== undefined) state.fresnel = opts.fresnel;
      if (opts.dof !== undefined) state.dof = opts.dof;
      if (opts.tint) state.tint = opts.tint;
    },
    setFocus(nx, ny, triggerRack) {
      state.targetFocusX = Math.max(0.15, Math.min(0.85, nx));
      state.targetFocusY = Math.max(0.15, Math.min(0.85, ny));
      if (triggerRack) state.rackBlur = 1.0;
    },
    addRipple(nx, ny, amp = 0.85) {
      state.ripples.unshift({ x: nx, y: ny, t0: state.time, amp });
      if (state.ripples.length > 6) state.ripples.length = 6;
    },
    addWake(nx, ny) {
      state.wake.unshift({ x: nx, y: ny, t0: state.time });
      if (state.wake.length > 10) state.wake.length = 10;
    }
  };

  window.addEventListener("pointerdown", (e) => {
    window.OceanFX.addRipple(e.clientX / Math.max(1, width), e.clientY / Math.max(1, height), 0.9);
  }, { passive: true });
})();
