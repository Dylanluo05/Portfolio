const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ------------------------------------------------------------------
   Reveal on scroll
------------------------------------------------------------------- */
(() => {
  const els = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) return els.forEach((el) => el.classList.add("is-in"));
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
    }),
    { rootMargin: "0px 0px -8% 0px", threshold: 0.05 }
  );
  els.forEach((el) => io.observe(el));
})();

/* ------------------------------------------------------------------
   Hero: rotating word
------------------------------------------------------------------- */
(() => {
  const el = document.querySelector(".rotator");
  if (!el || reduceMotion) return;
  const words = JSON.parse(el.dataset.words).map((w) => w[0]);
  let i = 0;
  setInterval(() => {
    i = (i + 1) % words.length;
    el.classList.add("is-out");
    setTimeout(() => { el.textContent = words[i]; el.classList.remove("is-out"); }, 320);
  }, 2800);
})();

/* ------------------------------------------------------------------
   Hero: 滴水穿石 — "dripping water wears through stone".
   A solid stone block with a hollow worn into it by a falling drop,
   engraved with 毅 (yì, perseverance). WebGL, raymarched.
   Drag to turn it; click to release a drop.
------------------------------------------------------------------- */
(() => {
  const hero = document.querySelector(".hero");
  const canvas = document.querySelector(".hero__canvas");
  if (!hero || !canvas) return;
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false, alpha: true });
  if (!gl) { canvas.remove(); return; }

  const vs = `attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }`;
  const fs = `
precision highp float;
uniform vec2 uRes; uniform vec2 uCenter; uniform float uScale; uniform float uDpr;
uniform float uYaw; uniform float uPitch;
uniform float uDropY; uniform float uRipR; uniform float uRipA;
uniform sampler2D uGlyph;

const float H = 0.32;          // half height of the block
const float CR = 0.42;         // plan corner radius
const vec3 STONE = vec3(0.11, 0.29, 0.93);
const vec3 WATER = vec3(0.86, 0.93, 1.0);

float sdRoundRect(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float smax(float a, float b, float k){ float h = clamp(0.5 - 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) + k * h * (1.0 - h); }

float block(vec3 p){
  float d2 = sdRoundRect(p.xz, vec2(1.0), CR);
  vec2 w = vec2(d2 + 0.06, abs(p.y) - H + 0.06);
  float d = min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - 0.06;
  // the hollow, worn smooth
  float dish = length(p - vec3(0.0, H + 1.54, 0.0)) - 1.70;
  d = smax(d, -dish, 0.05);
  // lid seam
  float seam = max(abs(p.y + 0.21) - 0.005, -d2 - 0.01);
  d = max(d, -seam);
  return d;
}
float drop(vec3 p){
  vec3 q = p - vec3(0.0, uDropY, 0.0);
  return length(q * vec3(1.0, 0.72, 1.0)) - 0.055;
}
float map(vec3 p){ return min(block(p), drop(p)); }
vec3 calcNormal(vec3 p){
  vec2 e = vec2(0.001, 0.0);
  return normalize(vec3(map(p+e.xyy)-map(p-e.xyy), map(p+e.yxy)-map(p-e.yxy), map(p+e.yyx)-map(p-e.yyx)));
}

void main(){
  vec2 fc = gl_FragCoord.xy / uDpr;
  fc.y = uRes.y - fc.y;
  vec2 uv = (fc - uCenter) / uScale;
  uv.y = -uv.y;
  float px = 1.0 / uScale;

  float cp = cos(uPitch), sp = sin(uPitch), cy = cos(uYaw), sy = sin(uYaw);
  vec3 c = vec3(sy * cp, sp, cy * cp);
  vec3 rgt = vec3(cy, 0.0, -sy);
  vec3 upv = vec3(-sp * sy, cp, -sp * cy);
  vec3 ro = c * 5.0 + rgt * uv.x + upv * uv.y;
  vec3 rd = -c;

  vec3 L = normalize(vec3(-0.45, 0.85, 0.3));

  // ground shadow (plane at the block's base)
  float tg = (ro.y + H) / -rd.y;
  vec3 g = ro + rd * tg;
  float fd = sdRoundRect(g.xz - L.xz * 0.22, vec2(1.0), CR);
  float sh = 0.26 * exp(-max(fd, 0.0) * 5.0) * smoothstep(-0.6, 0.1, fd + 0.6);
  vec4 shadow = vec4(vec3(0.06, 0.07, 0.12) * sh, sh);

  float t = 2.5, minD = 1e3, tMin = 0.0; bool hit = false;
  for (int i = 0; i < 96; i++) {
    vec3 p = ro + rd * t;
    float d = map(p);
    if (d < minD) { minD = d; tMin = t; }
    if (d < 0.0004) { hit = true; break; }
    t += d;
    if (t > 8.0) break;
  }
  float alpha = hit ? 1.0 : 1.0 - smoothstep(0.0, 1.1 * px, minD);
  if (alpha <= 0.001) { gl_FragColor = shadow; return; }

  vec3 p = ro + rd * (hit ? t : tMin);
  vec3 n = calcNormal(p);
  vec3 V = c;
  vec3 col;

  if (drop(p) < block(p)) {
    float fres = pow(1.0 - max(dot(n, V), 0.0), 2.0);
    col = mix(WATER * 0.8, vec3(1.0), fres);
    col += pow(max(dot(n, normalize(L + V)), 0.0), 60.0);
  } else {
    vec3 base = STONE;
    float r = length(p.xz);
    bool inDish = p.y > H - 0.2 && r < 0.74 && n.y > 0.3;
    if (abs(n.y) < 0.5) {
      // strata on the sides
      base *= 1.0 - 0.05 * smoothstep(0.55, 1.0, sin(p.y * 260.0));
      base *= 0.8 + 0.2 * smoothstep(-H, H, p.y);
    }
    if (inDish) {
      // erosion rings in the hollow, plus the live ripple
      base *= 1.0 - 0.06 * smoothstep(0.6, 1.0, sin(r * 150.0));
    }
    // 毅 engraved on the +z face
    if (n.z > 0.85 && p.z > 0.9) {
      vec2 tuv = vec2(p.x / 0.4 + 0.5, 0.5 - (p.y - 0.05) / 0.4);
      if (all(greaterThan(tuv, vec2(0.0))) && all(lessThan(tuv, vec2(1.0)))) {
        float e = texture2D(uGlyph, tuv).a;
        float eo = texture2D(uGlyph, tuv + vec2(-0.012, -0.012)).a;
        base = mix(base, base * 0.58, e);
        base += vec3(0.16) * max(eo - e, 0.0);
      }
    }
    float diff = max(dot(n, L), 0.0);
    float fill = max(dot(n, normalize(vec3(0.7, 0.2, 0.6))), 0.0);
    col = base * (0.32 + 0.72 * diff + 0.18 * fill);
    col += vec3(0.9, 0.93, 1.0) * pow(max(dot(n, normalize(L + V)), 0.0), 28.0) * 0.22;
    col = mix(col, col * 1.25 + 0.04, pow(1.0 - max(dot(n, V), 0.0), 3.0) * 0.5);
    if (inDish && uRipA > 0.001) {
      float ring = exp(-pow((r - uRipR) / 0.025, 2.0)) * uRipA;
      col = mix(col, vec3(0.9, 0.95, 1.0), ring * 0.55);
    }
  }
  gl_FragColor = vec4(col * alpha, alpha) + shadow * (1.0 - alpha);
}`;

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (err) {
    console.warn(err);
    canvas.remove();
    return;
  }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aLoc = gl.getAttribLocation(prog, "a");
  gl.enableVertexAttribArray(aLoc);
  gl.vertexAttribPointer(aLoc, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  ["uRes", "uCenter", "uScale", "uDpr", "uYaw", "uPitch", "uDropY", "uRipR", "uRipA", "uGlyph"].forEach((n) => (U[n] = gl.getUniformLocation(prog, n)));

  // 毅 glyph texture for the engraving
  const glyph = document.createElement("canvas");
  glyph.width = glyph.height = 256;
  const g2 = glyph.getContext("2d");
  const drawGlyph = () => {
    g2.clearRect(0, 0, 256, 256);
    g2.fillStyle = "#fff";
    g2.textAlign = "center";
    g2.textBaseline = "middle";
    g2.font = '600 208px "Songti SC", "STSong", "Noto Serif SC", "Source Han Serif SC", serif';
    g2.fillText("毅", 128, 138);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, glyph);
  };
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  drawGlyph();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { drawGlyph(); if (reduceMotion) frame(); });
  gl.uniform1i(U.uGlyph, 0);

  // layout
  let w = 0, h = 0, dpr = 1, cx = 0, cy = 0, S = 0;
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = hero.clientWidth; h = hero.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const mobile = w < 760;
    cx = w * (mobile ? 0.5 : 0.69);
    cy = h * (mobile ? 0.3 : 0.4);
    S = mobile ? w * 0.27 : Math.min(w * 0.135, h * 0.21);
  };
  resize();
  new ResizeObserver(() => { resize(); if (reduceMotion) frame(); }).observe(hero);

  // orientation: rests at a three-quarter view; drag turns it, then it eases home
  const REST_YAW = 0.6, REST_PITCH = 0.6;
  let yawOff = 0, pitchOff = 0, time = 0;
  let dragging = false, moved = 0, last = null;
  const onBlock = (e) => {
    const r = hero.getBoundingClientRect();
    const x = (e.clientX - r.left - cx) / S, y = (e.clientY - r.top - cy) / S;
    return x * x + y * y < 2.2;
  };
  hero.addEventListener("pointermove", (e) => {
    hero.classList.toggle("is-over", dragging || onBlock(e));
    if (!dragging) return;
    const dx = e.clientX - last[0], dy = e.clientY - last[1];
    moved += Math.abs(dx) + Math.abs(dy);
    yawOff += dx * 0.008;
    pitchOff = Math.max(-0.35, Math.min(0.5, pitchOff + dy * 0.004));
    last = [e.clientX, e.clientY];
  });
  hero.addEventListener("pointerdown", (e) => {
    if (e.target.closest("a, button, h1, .facts") || !onBlock(e)) return;
    dragging = true; moved = 0; last = [e.clientX, e.clientY];
    hero.classList.add("is-dragging");
  });
  window.addEventListener("pointerup", () => {
    if (!dragging) return;
    dragging = false;
    hero.classList.remove("is-dragging");
    if (moved < 6) dropT = 0; // a click releases a drop
  });

  // the drop: falls, strikes the hollow, ripples out
  const PERIOD = 4.2, FALL = 0.75, TOP = 1.85, FLOOR = H_FLOOR();
  function H_FLOOR() { return 0.32 - 0.16 + 0.055 * 0.7; }
  let dropT = 1.2;

  const frame = () => {
    if (!dragging) { yawOff *= 0.94; pitchOff *= 0.94; }
    const sway = reduceMotion ? 0 : Math.sin(time * 0.35) * 0.1;
    let dropY = -10, ripR = 0, ripA = 0;
    if (!reduceMotion) {
      if (dropT < FALL) { const k = dropT / FALL; dropY = TOP - (TOP - FLOOR) * k * k; }
      else { const s = dropT - FALL; ripR = 0.04 + s * 0.42; ripA = Math.exp(-s * 1.5) * (ripR < 0.74 ? 1 : 0); }
    }
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(U.uRes, w, h);
    gl.uniform2f(U.uCenter, cx, cy);
    gl.uniform1f(U.uScale, S);
    gl.uniform1f(U.uDpr, dpr);
    gl.uniform1f(U.uYaw, REST_YAW + sway + yawOff);
    gl.uniform1f(U.uPitch, REST_PITCH + pitchOff);
    gl.uniform1f(U.uDropY, dropY);
    gl.uniform1f(U.uRipR, ripR);
    gl.uniform1f(U.uRipA, ripA);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  if (reduceMotion) { frame(); return; }
  let visible = true, raf = 0, prev = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    time += dt;
    dropT += dt;
    if (dropT > PERIOD) dropT = 0;
    frame();
    raf = visible && !document.hidden ? requestAnimationFrame(loop) : 0;
  };
  const start = () => { if (!raf) { prev = performance.now(); raf = requestAnimationFrame(loop); } };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }).observe(hero);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && visible) start(); });
})();

/* ------------------------------------------------------------------
   Experience: live duration for current roles
------------------------------------------------------------------- */
(() => {
  document.querySelectorAll("[data-since]").forEach((el) => {
    const [y, m] = el.dataset.since.split("-").map(Number);
    const now = new Date();
    const months = (now.getFullYear() - y) * 12 + (now.getMonth() + 1 - m) + 1;
    const yrs = Math.floor(months / 12), mos = months % 12;
    el.textContent = [yrs && `${yrs} yr${yrs > 1 ? "s" : ""}`, mos && `${mos} mo${mos > 1 ? "s" : ""}`].filter(Boolean).join(" ");
  });
})();

/* ------------------------------------------------------------------
   Experience: count-up stats
------------------------------------------------------------------- */
(() => {
  const els = document.querySelectorAll("[data-count]");
  if (reduceMotion || !("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    const el = e.target, end = Number(el.dataset.count), start = performance.now();
    const step = (now) => {
      const k = Math.min((now - start) / 1200, 1);
      el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    };
    el.textContent = "0";
    requestAnimationFrame(step);
  }), { threshold: 0.6 });
  els.forEach((el) => io.observe(el));
})();

/* ------------------------------------------------------------------
   Projects: view toggle
------------------------------------------------------------------- */
(() => {
  const tabs = document.querySelectorAll(".view-toggle [data-view]");
  const panels = document.querySelectorAll("[data-panel]");
  tabs.forEach((tab) => tab.addEventListener("click", () => {
    tabs.forEach((t) => t.setAttribute("aria-selected", String(t === tab)));
    panels.forEach((p) => {
      p.hidden = p.dataset.panel !== tab.dataset.view;
      if (!p.hidden) p.querySelectorAll(".reveal").forEach((el) => el.classList.add("is-in"));
    });
  }));
})();

/* ------------------------------------------------------------------
   Voyage: play the recording only while it is on screen
------------------------------------------------------------------- */
(() => {
  const video = document.querySelector(".art--video video");
  const btn = document.querySelector(".video__toggle");
  if (!video) return;
  let userPaused = reduceMotion;
  const sync = () => { btn.textContent = video.paused ? "Play" : "Pause"; btn.setAttribute("aria-label", video.paused ? "Play video" : "Pause video"); };
  video.addEventListener("play", sync);
  video.addEventListener("pause", sync);
  btn.addEventListener("click", () => { if (video.paused) { userPaused = false; video.play(); } else { userPaused = true; video.pause(); } });
  sync();
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) { video.preload = "auto"; if (!userPaused) video.play().catch(() => {}); }
    else video.pause();
  }, { threshold: 0.35 }).observe(video);
})();

/* ------------------------------------------------------------------
   Gaffer art: month calendar
------------------------------------------------------------------- */
(() => {
  const g = document.querySelector(".gf-cal");
  if (!g) return;
  const ns = "http://www.w3.org/2000/svg";
  const el = (tag, attrs) => { const n = document.createElementNS(ns, tag); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); return n; };
  const cw = 46, ch = 34, gap = 2;
  "SMTWTFS".split("").forEach((d, i) => {
    const t = el("text", { x: i * cw + 6, y: 0, "font-size": 9, fill: "#9b978e", "font-family": "JetBrains Mono, monospace" });
    t.textContent = d; g.appendChild(t);
  });
  const events = { 3: "#2b59ff", 9: "#6b4cf0", 12: "#0f9d63", 16: "#2b59ff", 24: "#6b4cf0", 27: "#0f9d63" };
  for (let day = 1; day <= 31; day++) {
    const idx = day;
    const x = (idx % 7) * cw, y = 8 + Math.floor(idx / 7) * ch;
    const today = day === 19, due = day === 21, past = day < 19;
    g.appendChild(el("rect", { x, y, width: cw - gap * 2, height: ch - gap * 2, rx: 5, fill: today ? "#161616" : due ? "#f2572b" : past ? "#f6f1eb" : "#fbf8f4", stroke: today || due ? "none" : "#efe7dd", class: due ? "gf-due" : "" }));
    const n = el("text", { x: x + 6, y: y + 13, "font-size": 9, "font-family": "Inter Tight, Helvetica", fill: today || due ? "#fff" : past ? "#b9b3aa" : "#161616" });
    n.textContent = day; g.appendChild(n);
    if (events[day]) g.appendChild(el("rect", { x: x + 6, y: y + 19, width: 22, height: 3, rx: 1.5, fill: events[day], opacity: past ? 0.45 : 1 }));
  }
})();

/* ------------------------------------------------------------------
   Tekky art: a replayed attack.
   Build-up from the back, switch to the right wing, run, cross, finish.
   Pitch units: 520 × 300, home (white) attacks to the right.
------------------------------------------------------------------- */
(() => {
  const svg = document.querySelector(".art--tekky svg");
  if (!svg) return;
  const ns = "http://www.w3.org/2000/svg";
  const layer = svg.querySelector(".tk-players"), ball = svg.querySelector(".tk-ball"), ring = svg.querySelector(".tk-ring");
  const net = svg.querySelector(".tk-net"), passLine = svg.querySelector(".tk-passline"), phase = svg.querySelector(".tk-phase");

  const T = [0, 1.1, 2.3, 3.9, 4.9, 5.5, 6.0, 8.0];
  const LOOP = 8.6;
  const home = [[20,150],[120,250],[112,185],[130,120],[120,52],[200,150],[190,92],[190,212],[300,255],[310,150],[300,50]];
  const away = [[500,150],[420,62],[410,122],[410,180],[420,240],[352,96],[345,150],[352,206],[250,92],[240,150],[255,214]];
  // explicit paths for the players involved in the move (positions at each T)
  const keyed = {
    h3:  [[130,120],[150,120],[165,125],[185,125],[200,125],[205,125],[205,125],[205,125]], // centre-back
    h5:  [[200,150],[206,150],[216,146],[262,140],[292,140],[300,140],[300,140],[300,140]], // #8
    h10: [[300,50],[318,46],[346,42],[440,38],[450,42],[452,48],[452,50],[452,50]],         // right wing
    h9:  [[310,150],[328,155],[360,160],[420,166],[468,149],[472,147],[474,147],[474,147]], // striker
    h8:  [[300,255],[318,250],[350,240],[402,220],[440,204],[450,200],[452,200],[452,200]], // far-side runner
    a1:  [[420,62],[420,62],[426,60],[450,50],[458,56],[460,60],[460,60],[460,60]],         // full-back chasing
    a2:  [[410,122],[412,122],[420,126],[446,136],[462,141],[465,143],[465,143],[465,143]], // centre-back marking
    a0:  [[500,150],[500,150],[500,148],[499,138],[500,146],[505,153],[509,162],[509,162]], // keeper
  };
  const ease = (k) => k * k * (3 - 2 * k);
  const seg = (t) => { let i = 0; while (i < T.length - 2 && t > T[i + 1]) i++; return [i, Math.min(1, Math.max(0, (t - T[i]) / (T[i + 1] - T[i])))]; };
  const keyPos = (path, t) => { const [i, k] = seg(t); const e = ease(k); return [path[i][0] + (path[i + 1][0] - path[i][0]) * e, path[i][1] + (path[i + 1][1] - path[i][1]) * e]; };
  const shiftK = (t) => ease(Math.min(1, t / 5.5));

  const pos = (team, idx, t, b) => {
    const k = keyed[team + idx];
    if (k) return keyPos(k, t);
    const base = (team === "h" ? home : away)[idx];
    const s = shiftK(t);
    const sway = Math.sin(t * 1.3 + idx) * 1.5;
    if (idx === 0) return [base[0] + (team === "h" ? 20 * s : 0), base[1] + sway];
    const dx = team === "h" ? 42 * s : 26 * s;
    const pull = team === "h" ? 0.08 : 0.16;
    return [base[0] + dx, base[1] + (b[1] - base[1]) * pull * s + sway];
  };

  // ball: who has it, or which pass it is on
  const events = [
    { t0: 0,   t1: 0.4, hold: "h3" },
    { t0: 0.4, t1: 1.1, from: "h3", to: "h5", label: "BUILD-UP" },
    { t0: 1.1, t1: 1.5, hold: "h5" },
    { t0: 1.5, t1: 2.3, from: "h5", to: "h10", label: "SWITCH" },
    { t0: 2.3, t1: 3.9, hold: "h10", run: true, label: "RUN" },
    { t0: 3.9, t1: 4.9, from: "h10", to: "h9", arc: 34, label: "CROSS" },
    { t0: 4.9, t1: 5.15, hold: "h9" },
    { t0: 5.15, t1: 5.55, from: "h9", goal: [521, 141], label: "FINISH" },
    { t0: 5.55, t1: LOOP, rest: [523, 142], label: "GOAL" },
  ];
  const named = (id, t, b) => pos(id[0], Number(id.slice(1)), t, b);

  // build player dots
  const dots = {};
  const make = (team, idx) => {
    const c = document.createElementNS(ns, "circle");
    c.setAttribute("r", 5.5);
    c.setAttribute("fill", team === "h" ? "#fff" : "#f2572b");
    c.setAttribute("stroke", "#1d43d8");
    c.setAttribute("stroke-width", 1.5);
    layer.appendChild(c);
    dots[team + idx] = c;
  };
  away.forEach((_, i) => make("a", i));
  home.forEach((_, i) => make("h", i));

  let lastBall = [150, 120];
  const render = (t) => {
    // ball first (players lean toward it)
    const ev = events.find((e) => t >= e.t0 && t < e.t1) || events[events.length - 1];
    let b, carrier = null, passing = false;
    if (ev.hold) {
      const p = named(ev.hold, t, lastBall);
      b = [p[0] + 5, p[1] + 3];
      carrier = ev.hold;
    } else if (ev.rest) {
      b = ev.rest;
    } else {
      const k = (t - ev.t0) / (ev.t1 - ev.t0);
      const e = ev.goal ? k : ease(k);
      const a = named(ev.from, ev.t0, lastBall);
      const z = ev.goal || named(ev.to, ev.t1, lastBall);
      b = [a[0] + (z[0] - a[0]) * e, a[1] + (z[1] - a[1]) * e - (ev.arc ? Math.sin(Math.PI * k) * ev.arc : 0)];
      passing = true;
      passLine.setAttribute("x1", a[0]); passLine.setAttribute("y1", a[1]);
      passLine.setAttribute("x2", z[0]); passLine.setAttribute("y2", z[1]);
    }
    lastBall = b;
    passLine.setAttribute("stroke-opacity", passing ? 0.55 : 0);
    ball.setAttribute("cx", b[0]); ball.setAttribute("cy", b[1]);
    ball.setAttribute("r", ev.arc ? 3.4 + Math.sin(Math.PI * ((t - ev.t0) / (ev.t1 - ev.t0))) * 1.6 : 3.4);

    for (const id in dots) {
      const p = named(id, t, b);
      dots[id].setAttribute("cx", p[0].toFixed(1));
      dots[id].setAttribute("cy", p[1].toFixed(1));
    }
    if (carrier) {
      const p = named(carrier, t, b);
      ring.setAttribute("cx", p[0]); ring.setAttribute("cy", p[1]); ring.setAttribute("stroke-opacity", 0.7);
    } else ring.setAttribute("stroke-opacity", 0);

    const goalK = t > 5.55 ? Math.max(0, 1 - (t - 5.55) / 1.4) : 0;
    net.setAttribute("fill-opacity", (goalK * 0.6).toFixed(2));
    if (ev.label && phase.textContent !== ev.label) phase.textContent = ev.label;
    const fade = t > LOOP - 0.5 ? (LOOP - t) / 0.5 : t < 0.3 ? t / 0.3 : 1;
    svg.querySelector("g").style.opacity = fade;
  };

  if (reduceMotion) { render(4.6); return; }
  let t = 0, prev = 0, raf = 0, visible = false;
  const loop = (now) => {
    const dt = prev ? Math.min(0.05, (now - prev) / 1000) : 0;
    prev = now;
    t = (t + dt) % LOOP;
    render(t);
    raf = visible && !document.hidden ? requestAnimationFrame(loop) : 0;
  };
  render(0);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf) { prev = 0; raf = requestAnimationFrame(loop); }
  }, { threshold: 0.2 }).observe(svg);
})();

/* ------------------------------------------------------------------
   Yi Li art: waveform
------------------------------------------------------------------- */
(() => {
  const wave = document.querySelector(".wave");
  if (!wave) return;
  for (let k = 0; k < 44; k++) {
    const i = document.createElement("i");
    i.style.setProperty("--h", `${25 + Math.round(Math.abs(Math.sin(k * 1.7) * Math.cos(k * 0.31)) * 75)}%`);
    i.style.animationDelay = `${(k % 9) * -0.13}s`;
    wave.appendChild(i);
  }
})();

/* ------------------------------------------------------------------
   Fiber imaging: interactive simulation
   x (16×16 input) → y = T x through a random complex transmission
   matrix T (1024×256) → speckle |y|². Calibration measures A = T H
   column by column with Hadamard patterns; reconstruction with the
   first K patterns (coarse → fine) is x̂ = H_K A_Kᴴ y.
------------------------------------------------------------------- */
(() => {
  const root = document.querySelector(".fiber");
  if (!root) return;
  const N = 256, M = 1024, S = 16;
  const cIn = root.querySelector(".fb-in"), cSp = root.querySelector(".fb-speckle"), cOut = root.querySelector(".fb-out"), cPat = root.querySelector(".fb-pattern");
  const range = root.querySelector(".fb-range"), kOut = root.querySelector(".fb-k"), rOut = root.querySelector(".fb-r");

  // seeded Gaussian
  let seed = 0x9e3779b9;
  const rand = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand());

  // T and A = T·H (rows transformed with a fast Walsh–Hadamard transform)
  const Tr = new Float32Array(M * N), Ti = new Float32Array(M * N);
  for (let i = 0; i < M * N; i++) { Tr[i] = gauss(); Ti[i] = gauss(); }
  const fwht = (a, off) => {
    for (let len = 1; len < N; len <<= 1)
      for (let i = 0; i < N; i += len << 1)
        for (let j = i; j < i + len; j++) { const u = a[off + j], v = a[off + j + len]; a[off + j] = u + v; a[off + j + len] = u - v; }
  };
  const Ar = Tr.slice(), Ai = Ti.slice();
  for (let m = 0; m < M; m++) { fwht(Ar, m * N); fwht(Ai, m * N); }

  // Hadamard sign table and coarse-to-fine order (2-D sequency)
  const sign = new Int8Array(N * N);
  for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) { let v = i & k, p = 0; while (v) { p ^= 1; v &= v - 1; } sign[i * N + k] = p ? -1 : 1; }
  const seq16 = [];
  for (let r = 0; r < S; r++) { let ch = 0; for (let j = 1; j < S; j++) { const a = (r & (j - 1)), b = (r & j); let pa = 0, pb = 0; for (let v = a; v; v &= v - 1) pa ^= 1; for (let v = b; v; v &= v - 1) pb ^= 1; if (pa !== pb) ch++; } seq16.push(ch); }
  const order = [...Array(N).keys()].sort((p, q) => {
    const sp = seq16[p >> 4] + seq16[p & 15], sq = seq16[q >> 4] + seq16[q & 15];
    return sp - sq || Math.max(seq16[p >> 4], seq16[p & 15]) - Math.max(seq16[q >> 4], seq16[q & 15]) || p - q;
  });

  const presets = {
    D: ["................", "................", "...########.....", "...##.....###...", "...##.......##..", "...##........##.", "...##........##.", "...##........##.", "...##........##.", "...##........##.", "...##........##.", "...##.......##..", "...##.....###...", "...########.....", "................", "................"],
    L: ["................", "................", "....##..........", "....##..........", "....##..........", "....##..........", "....##..........", "....##..........", "....##..........", "....##..........", "....##..........", "....##..........", "....##########..", "....##########..", "................", "................"],
    smile: ["................", ".....######.....", "...##......##...", "..#..........#..", ".#............#.", ".#...##..##...#.", "#....##..##....#", "#..............#", "#..............#", "#..#........#..#", ".#..#......#..#.", ".#...######...#.", "..#..........#..", "...##......##...", ".....######.....", "................"],
  };
  const x = new Float32Array(N);
  const load = (name) => { x.fill(0); if (presets[name]) presets[name].forEach((row, r) => [...row].forEach((ch, c) => (x[r * S + c] = ch === "#" ? 1 : 0))); };
  load("D");

  const yr = new Float32Array(M), yi = new Float32Array(M), cr = new Float32Array(N), ci = new Float32Array(N);
  const forward = () => {
    yr.fill(0); yi.fill(0);
    for (let m = 0; m < M; m++) { let sr = 0, si = 0; const o = m * N; for (let n = 0; n < N; n++) if (x[n]) { sr += Tr[o + n] * x[n]; si += Ti[o + n] * x[n]; } yr[m] = sr; yi[m] = si; }
    // c_k = Σ_m conj(A[m,k]) · y[m]
    cr.fill(0); ci.fill(0);
    for (let m = 0; m < M; m++) { const o = m * N, a = yr[m], b = yi[m]; for (let k = 0; k < N; k++) { const ar = Ar[o + k], ai = Ai[o + k]; cr[k] += ar * a + ai * b; ci[k] += ar * b - ai * a; } }
  };

  const put = (canvas, size, fn) => {
    const ctx = canvas.getContext("2d");
    const img = ctx.createImageData(size, size);
    for (let i = 0; i < size * size; i++) { const [r, g, b] = fn(i); img.data[i * 4] = r; img.data[i * 4 + 1] = g; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255; }
    ctx.putImageData(img, 0, 0);
  };
  const ink = (v) => [Math.round(255 - v * (255 - 27)), Math.round(255 - v * (255 - 59)), Math.round(255 - v * (255 - 184))];
  const speckleMap = (v) => {
    const stops = [[10, 16, 52], [27, 59, 184], [120, 170, 255], [235, 245, 255]];
    const t = Math.min(0.999, v) * 3, i = Math.floor(t), f = t - i;
    return stops[i].map((c, j) => Math.round(c + (stops[i + 1][j] - c) * f));
  };

  const drawInput = () => put(cIn, S, (i) => ink(x[i]));
  const drawSpeckle = () => {
    const I = new Float32Array(M); let mx = 0;
    for (let m = 0; m < M; m++) { I[m] = yr[m] * yr[m] + yi[m] * yi[m]; if (I[m] > mx) mx = I[m]; }
    put(cSp, 32, (i) => speckleMap(mx ? Math.pow(I[i] / mx, 0.55) : 0));
  };
  let K = 256;
  const drawRecon = () => {
    const xr = new Float32Array(N);
    for (let j = 0; j < K; j++) { const k = order[j], c = cr[k]; for (let i = 0; i < N; i++) xr[i] += sign[i * N + k] * c; }
    let mx = 0; for (let i = 0; i < N; i++) { xr[i] = Math.max(0, xr[i]); if (xr[i] > mx) mx = xr[i]; }
    put(cOut, S, (i) => ink(mx ? xr[i] / mx : 0));
    // Pearson r between input and reconstruction
    if (K === 0) { rOut.textContent = "—"; return; }
    let mxv = 0, myv = 0; for (let i = 0; i < N; i++) { mxv += x[i]; myv += xr[i]; } mxv /= N; myv /= N;
    let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < N; i++) { const a = x[i] - mxv, b = xr[i] - myv; sxy += a * b; sxx += a * a; syy += b * b; }
    rOut.textContent = sxx && syy ? (sxy / Math.sqrt(sxx * syy)).toFixed(2) : "—";
  };
  const drawPattern = () => {
    const k = order[Math.max(0, K - 1)];
    put(cPat, S, (i) => (sign[i * N + k] > 0 ? [22, 22, 22] : [255, 255, 255]));
  };
  const setK = (k) => { K = k; range.value = k; kOut.textContent = k; drawRecon(); drawPattern(); };
  const refresh = () => { forward(); drawInput(); drawSpeckle(); drawRecon(); drawPattern(); };
  refresh();

  // painting on the input
  let painting = false, paintVal = 1, pending = false;
  const cell = (e) => { const r = cIn.getBoundingClientRect(); const c = Math.floor(((e.clientX - r.left) / r.width) * S), rr = Math.floor(((e.clientY - r.top) / r.height) * S); return c >= 0 && c < S && rr >= 0 && rr < S ? rr * S + c : -1; };
  const paint = (e) => {
    const i = cell(e); if (i < 0 || x[i] === paintVal) return;
    x[i] = paintVal; drawInput();
    if (!pending) { pending = true; requestAnimationFrame(() => { pending = false; forward(); drawSpeckle(); drawRecon(); }); }
  };
  cIn.addEventListener("pointerdown", (e) => { const i = cell(e); if (i < 0) return; painting = true; paintVal = x[i] ? 0 : 1; cIn.setPointerCapture(e.pointerId); paint(e); });
  cIn.addEventListener("pointermove", (e) => painting && paint(e));
  cIn.addEventListener("pointerup", () => (painting = false));

  range.addEventListener("input", () => { stop(); setK(Number(range.value)); });
  root.querySelectorAll("[data-preset]").forEach((b) => b.addEventListener("click", () => { load(b.dataset.preset); refresh(); }));

  // replay calibration, coarse → fine
  let anim = 0;
  const stop = () => { cancelAnimationFrame(anim); anim = 0; };
  const play = () => {
    stop();
    const t0 = performance.now(), dur = 3600;
    const step = (now) => { const k = Math.min(1, (now - t0) / dur); setK(Math.round(N * (k * k * (3 - 2 * k)))); if (k < 1) anim = requestAnimationFrame(step); else anim = 0; };
    anim = requestAnimationFrame(step);
  };
  root.querySelector(".fb-play").addEventListener("click", play);
  if (!reduceMotion && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); setTimeout(play, 400); } }, { threshold: 0.5 });
    io.observe(root);
  }
})();

/* ------------------------------------------------------------------
   Copy email
------------------------------------------------------------------- */
(() => {
  document.querySelectorAll("[data-copy]").forEach((btn) => btn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(btn.dataset.copy);
      btn.textContent = "Copied"; btn.classList.add("is-copied");
      setTimeout(() => { btn.textContent = "Copy"; btn.classList.remove("is-copied"); }, 1600);
    } catch { window.location.href = `mailto:${btn.dataset.copy}`; }
  }));
})();

/* ------------------------------------------------------------------
   Footer: year + Columbus time
------------------------------------------------------------------- */
(() => {
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
  const clock = document.getElementById("clock");
  if (!clock) return;
  const fmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
  const tick = () => (clock.textContent = fmt.format(new Date()));
  tick();
  setInterval(tick, 15000);
})();

/* ------------------------------------------------------------------
   Experience: Fudan mini diagram (input → speckle → reconstruction)
------------------------------------------------------------------- */
(() => {
  const cin = document.querySelector(".fviz-in"), csp = document.querySelector(".fviz-sp"), cout = document.querySelector(".fviz-out");
  if (!cin) return;
  const D = ["............", "..#######...", "..##....##..", "..##.....##.", "..##.....##.", "..##.....##.", "..##.....##.", "..##.....##.", "..##....##..", "..#######...", "............", "............"];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const paint = (c, n, f) => {
    const ctx = c.getContext("2d"), img = ctx.createImageData(n, n);
    for (let i = 0; i < n * n; i++) { const [r, g, b] = f(i); img.data.set([r, g, b, 255], i * 4); }
    ctx.putImageData(img, 0, 0);
  };
  const ink = (v) => [Math.round(255 - v * 228), Math.round(255 - v * 196), Math.round(255 - v * 71)];
  paint(cin, 12, (i) => ink(D[Math.floor(i / 12)][i % 12] === "#" ? 1 : 0));
  paint(csp, 24, () => { const v = Math.pow(rnd(), 2.2); return [Math.round(10 + v * 200), Math.round(16 + v * 220), Math.round(52 + v * 203)]; });
  paint(cout, 12, (i) => { const on = D[Math.floor(i / 12)][i % 12] === "#"; return ink(Math.max(0, Math.min(1, (on ? 0.85 : 0.04) + (rnd() - 0.5) * 0.3))); });
})();
