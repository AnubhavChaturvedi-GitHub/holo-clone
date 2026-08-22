"use strict";

/* =========================================================
   HoloExperience — original recreation of the Forge demo
   Parametric holographic HUD rendered on 2D canvas
   ========================================================= */

// ---------- Parameters ----------
const P = {
  seed: 368,
  layers: 11,
  lineColor: "#C9DCEF",
  accentColor: "#FFFFFF",
  readoutColor: "#D8ECFF",
  dustColor: "#9FB4C8",
  bgColor: "#101212",
  instrumentRadius: 2,
  layerSpacing: 2,
  tickDensity: 8,
  ringFill: 0.05,
  layerTilt: 0,
  maxBrightBars: 2,
  maxDotLayers: 2,
  accentOverlay: true,
  dust: 2000,
  dustSize: 0.2,
  bokeh: 0,
  bokehSize: 0.5,
  calloutLines: true,
  calloutCount: 6,
  calloutReach: 0.35,
  calloutOpacity: 0.48,
  dataGlyphs: true,
  glyphCount: 40,
  glyphSize: 0.75,
  glyphOpacity: 0.23,
  orbitSpin: 0,
  layerSpin: 0,
  breathe: 0.09,
  glitch: 0.49,
  twinkle: 0.57,
  bloom: 0.35,
  bloomRadius: 0.4,
  dof: true,
  focusOffset: 0,
  sharpBand: 3,
  blurStrength: 12,
  grain: 0.1,
  vignette: 0.57,
  chromatic: 0,
  grid: true,
  gridSpacing: 1,
  gridExtent: 5.8,
  gridOpacity: 0.15,
  gridColor: "#B3A5A1",
  sticks: true,
  stickLength: 0.4,
  stickDensity: 0.1,
  stickColor: "#FFFFFF",
  stickOpacity: 0,
  sticksBelow: false,
  topo: true,
  topoSpeed: 0.18,
  topoMirror: true,
  topoSpread: 0.75,
  contourLevels: 8,
  reliefDepth: 0.95,
  featureScale: 1.75,
  contourOpacity: 0.65,
  contourColor: "#D4D4D4",
  hud: true,
  hudOpacity: 0.25,
  badge: true,
  azimuth: 129,
  elevation: -27.5,
  distance: 0.9,
  roll: 0,
  fov: 20,
  exposure: 1,
  bootIntro: true,
  revealDuration: 1.2,
  tapReveal: true,
  trackers: true,
  trackerCount: 8,
  trackerColor: "#F7734A",
  trackerRainbow: 0.18,
  trackerOpacity: 0.5,
  trackerReadouts: true,
  markersAlwaysOn: false,
};

// ---------- Utilities ----------
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex) {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function rgba(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }

// Value noise 2D (seeded)
function makeNoise2D(seed) {
  const rand = mulberry32(seed);
  const perm = new Uint8Array(512);
  const p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(rand() * (i + 1));[p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const grads = [];
  for (let i = 0; i < 256; i++) { const a = rand() * Math.PI * 2; grads.push([Math.cos(a), Math.sin(a)]); }
  function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
  return function (x, y) {
    const X = Math.floor(x), Y = Math.floor(y);
    const xf = x - X, yf = y - Y;
    const tl = grads[perm[(perm[X & 255] + Y) & 255]];
    const tr = grads[perm[(perm[(X + 1) & 255] + Y) & 255]];
    const bl = grads[perm[(perm[X & 255] + Y + 1) & 255]];
    const br = grads[perm[(perm[(X + 1) & 255] + Y + 1) & 255]];
    const u = fade(xf), v = fade(yf);
    const d0 = tl[0] * xf + tl[1] * yf;
    const d1 = tr[0] * (xf - 1) + tr[1] * yf;
    const d2 = bl[0] * xf + bl[1] * (yf - 1);
    const d3 = br[0] * (xf - 1) + br[1] * (yf - 1);
    return lerp(lerp(d0, d1, u), lerp(d2, d3, u), v);
  };
}

// ---------- Instrument frame ----------
// The whole instrument is a coaxial exploded stack: every ring lies on a
// plane perpendicular to one shared axis. The axis points at the default
// camera, so head-on it reads as concentric circles; orbiting reveals depth.
const IAZ = (129 * Math.PI) / 180, IEL = (-27.5 * Math.PI) / 180;
const AX = [Math.cos(IEL) * Math.sin(IAZ), Math.sin(IEL), Math.cos(IEL) * Math.cos(IAZ)];
const BU = (() => {
  const c = [AX[2], 0, -AX[0]]; // cross(worldUp, AX)
  const l = Math.hypot(c[0], c[1], c[2]);
  return [c[0] / l, c[1] / l, c[2] / l];
})();
const BV = [
  AX[1] * BU[2] - AX[2] * BU[1],
  AX[2] * BU[0] - AX[0] * BU[2],
  AX[0] * BU[1] - AX[1] * BU[0],
];
// instrument-plane coords → world: u,v in ring plane, w along the axis
function ipoint(u, v, w) {
  return [
    BU[0] * u + BV[0] * v + AX[0] * w,
    BU[1] * u + BV[1] * v + AX[1] * w,
    BU[2] * u + BV[2] * v + AX[2] * w,
  ];
}
function iproject(u, v, w) {
  const p = ipoint(u, v, w);
  return project(p[0], p[1], p[2]);
}

// ---------- Scene generation (seed-dependent) ----------
let scene = null;
let noise2D = null;

function buildScene() {
  const rand = mulberry32(P.seed * 7919 + 13);
  noise2D = makeNoise2D(P.seed * 31 + 7);
  const rings = [];
  const n = Math.round(P.layers);
  for (let i = 0; i < n; i++) {
    const y = ((i + 0.2 + rand() * 0.6) / n - 0.5) * 2;
    // lens-stack profile: large discs mid-stack, small ones at the ends
    const r = 0.3 + 1.15 * Math.pow(Math.cos(y * Math.PI * 0.5), 0.8) + (rand() - 0.5) * 0.3;
    const segs = [];
    const segCount = 1 + Math.floor(rand() * 3);
    for (let s = 0; s < segCount; s++) {
      segs.push({ start: rand() * Math.PI * 2, len: (0.25 + rand() * 1.3), w: 0.5 + rand() * 1.6 });
    }
    rings.push({
      r, y,
      phase: rand() * Math.PI * 2,
      speed: (rand() - 0.5) * 0.5,
      tiltX: (rand() - 0.5) * 0.9,
      tiltZ: (rand() - 0.5) * 0.9,
      segs,
      ticks: rand() > 0.35,
      tickCount: 24 + Math.floor(rand() * 80),
      tickLen: 0.03 + rand() * 0.06,
      hasBar: false,
      barStart: rand() * Math.PI * 2,
      barLen: 0.5 + rand() * 1.4,
      hasDots: false,
      dotCount: 6 + Math.floor(rand() * 22),
      dashed: rand() > 0.6,
      alpha: 0.55 + rand() * 0.45,
    });
  }
  // assign bright bars & dot layers
  const idx = [...rings.keys()];
  for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1));[idx[i], idx[j]] = [idx[j], idx[i]]; }
  idx.slice(0, Math.round(P.maxBrightBars)).forEach(i => rings[i].hasBar = true);
  idx.slice(0, Math.round(P.maxDotLayers)).forEach(i => rings[i].hasDots = true);

  // dust particles in a large sphere
  const dust = [];
  for (let i = 0; i < 6000; i++) {
    const th = rand() * Math.PI * 2, ph = Math.acos(2 * rand() - 1);
    const rr = Math.cbrt(rand()) * 6;
    dust.push({
      x: rr * Math.sin(ph) * Math.cos(th), y: rr * Math.cos(ph) * 0.7, z: rr * Math.sin(ph) * Math.sin(th),
      tw: rand() * Math.PI * 2, s: 0.5 + rand(),
    });
  }
  const bokeh = [];
  for (let i = 0; i < 200; i++) {
    const th = rand() * Math.PI * 2, ph = Math.acos(2 * rand() - 1);
    const rr = 1 + Math.cbrt(rand()) * 5;
    bokeh.push({ x: rr * Math.sin(ph) * Math.cos(th), y: rr * Math.cos(ph) * 0.6, z: rr * Math.sin(ph) * Math.sin(th), s: 0.4 + rand() });
  }

  // callouts: anchored to ring layers, elbow lines with codes
  const callouts = [];
  for (let i = 0; i < 24; i++) {
    const ring = rings[Math.floor(rand() * rings.length)];
    callouts.push({
      ring, ang: rand() * Math.PI * 2,
      dir: rand() > 0.5 ? 1 : -1,
      code: `${"AKEVZL"[Math.floor(rand() * 6)]}${"ZLA"[Math.floor(rand() * 3)]} ${(1000 + rand() * 9000).toFixed(rand() > 0.5 ? 2 : 0)}${rand() > 0.5 ? ["C", "T", "K"][Math.floor(rand() * 3)] : ""}`,
    });
  }

  // data glyphs scattered in space
  const glyphChars = "▲△▶◀●○◆◇■□+×—|:·";
  const glyphs = [];
  for (let i = 0; i < 200; i++) {
    const th = rand() * Math.PI * 2;
    const rr = 0.8 + rand() * 2.4;
    const pos = ipoint(rr * Math.cos(th), rr * Math.sin(th), (rand() - 0.5) * 1.6);
    glyphs.push({
      x: pos[0], y: pos[1], z: pos[2],
      ch: glyphChars[Math.floor(rand() * glyphChars.length)],
      txt: rand() > 0.7 ? `${(rand() * 10).toFixed(2)}` : null,
      tw: rand() * Math.PI * 2,
    });
  }

  // trackers: points that ride the topo blob
  const trackers = [];
  for (let i = 0; i < 24; i++) {
    const th = rand() * Math.PI * 2;
    const rr = Math.sqrt(rand()) * 0.85;
    trackers.push({ u: rr * Math.cos(th), v: rr * Math.sin(th), id: i + 1, jitter: rand() * Math.PI * 2 });
  }

  scene = { rings, dust, bokeh, callouts, glyphs, trackers };
}

// ---------- Camera ----------
const cam = { az: P.azimuth, el: P.elevation, dist: P.distance, roll: P.roll };
let W = 0, H = 0, DPR = 1;

function project(x, y, z) {
  // world → camera
  const azr = cam.az * Math.PI / 180, elr = cam.el * Math.PI / 180;
  const ca = Math.cos(azr), sa = Math.sin(azr);
  const ce = Math.cos(elr), se = Math.sin(elr);
  // rotate around Y (azimuth)
  let X = x * ca - z * sa, Z = x * sa + z * ca, Y = y;
  // rotate around X (elevation)
  let Y2 = Y * ce - Z * se, Z2 = Y * se + Z * ce;
  const camDist = 10 * cam.dist * P.instrumentRadius * 0.5 + 4;
  Z2 += camDist;
  if (Z2 < 0.1) return null;
  const f = (Math.min(W, H) * 0.5) / Math.tan((P.fov * Math.PI / 180) / 2);
  let sx = (X * f) / Z2, sy = (Y2 * f) / Z2;
  // roll
  const rr = (cam.roll * Math.PI) / 180;
  if (rr) {
    const cr = Math.cos(rr), sr = Math.sin(rr);
    const rx = sx * cr - sy * sr, ry = sx * sr + sy * cr;
    sx = rx; sy = ry;
  }
  return { x: W / 2 + sx, y: H / 2 - sy, z: Z2, depth: Z2 - camDist };
}

// height field for topography
function topoHeight(u, v, t) {
  const s = P.featureScale;
  let h = noise2D(u * s + t * 0.3, v * s - t * 0.2) * 0.7
        + noise2D(u * s * 2.3 + 5.2 + t * 0.5, v * s * 2.3 + 1.7) * 0.3;
  return h;
}

// ---------- Rendering ----------
const canvas = document.getElementById("scene");
const ctx = canvas.getContext("2d");
const sceneBuf = document.createElement("canvas");
const sctx = sceneBuf.getContext("2d");
const bloomBuf = document.createElement("canvas");
const bctx = bloomBuf.getContext("2d");
const grainBuf = document.createElement("canvas");

let time = 0, lastT = performance.now();
let reveal = 0;          // 0 hidden → 1 fully visible
let revealTarget = 1;
let bootT = 0;

function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = W * DPR; canvas.height = H * DPR;
  sceneBuf.width = W * DPR; sceneBuf.height = H * DPR;
  bloomBuf.width = Math.max(2, (W * DPR) / 4 | 0); bloomBuf.height = Math.max(2, (H * DPR) / 4 | 0);
  makeGrain();
}
function makeGrain() {
  grainBuf.width = 256; grainBuf.height = 256;
  const g = grainBuf.getContext("2d");
  const img = g.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 28;
  }
  g.putImageData(img, 0, 0);
}
window.addEventListener("resize", resize);

function ringPoint(ring, ang, spinOffset) {
  const a = ang + ring.phase + spinOffset * ring.speed;
  const tilt = (P.layerTilt * Math.PI) / 180;
  const R = P.instrumentRadius * 0.5 * ring.r * (1 + Math.sin(time * 1.4 + ring.phase) * P.breathe * 0.35);
  const cu = Math.cos(a) * R, cv = Math.sin(a) * R;
  // offset along the shared instrument axis (exploded stack)
  let w = ring.y * P.layerSpacing * 0.62;
  w += Math.sin(time * 0.9 + ring.phase) * P.breathe * 0.12;
  // per-ring tilt = slight rocking of the ring plane around the axis
  w += cu * Math.sin(ring.tiltX * 0.12 + tilt) + cv * Math.sin(ring.tiltZ * 0.12);
  return ipoint(cu, cv, w);
}

function strokePath3D(pts, color, width, alphaByDepth) {
  let started = false;
  sctx.beginPath();
  for (const p3 of pts) {
    const p = project(p3[0], p3[1], p3[2]);
    if (!p) { started = false; continue; }
    if (!started) { sctx.moveTo(p.x, p.y); started = true; }
    else sctx.lineTo(p.x, p.y);
  }
  sctx.strokeStyle = color;
  sctx.lineWidth = width;
  sctx.stroke();
}

function dofAlpha(depth) {
  if (!P.dof) return 1;
  const d = Math.abs(depth - P.focusOffset);
  const band = P.sharpBand;
  if (d <= band * 0.5) return 1;
  return clamp(1 - (d - band * 0.5) / (P.blurStrength * 0.35 + 0.001), 0.15, 1);
}

function flicker(seedv) {
  if (P.glitch <= 0) return 1;
  const n = Math.sin(time * 23 + seedv * 17.3) * Math.sin(time * 7.7 + seedv * 5.1);
  return n > (0.95 - P.glitch * 0.25) ? 0.25 + Math.random() * 0.4 : 1;
}

function drawRings(spin) {
  const lc = P.lineColor, ac = P.accentColor;
  for (let ri = 0; ri < scene.rings.length; ri++) {
    const ring = scene.rings[ri];
    const fl = flicker(ri);
    const mid = ringPoint(ring, 0, spin);
    const midP = project(mid[0], mid[1], mid[2]);
    const da = midP ? dofAlpha(midP.depth) : 1;
    const baseA = ring.alpha * fl * da;

    // base circle (thin, sometimes dashed)
    const pts = [];
    for (let i = 0; i <= 128; i++) pts.push(ringPoint(ring, (i / 128) * Math.PI * 2, spin));
    if (ring.dashed) sctx.setLineDash([6, 8]); else sctx.setLineDash([]);
    strokePath3D(pts, rgba(lc, 0.6 * baseA), 1.1);
    sctx.setLineDash([]);

    // ring fill arcs
    if (P.ringFill > 0) {
      for (const seg of ring.segs) {
        const arc = [];
        const len = seg.len * (0.4 + P.ringFill * 3);
        for (let i = 0; i <= 40; i++) arc.push(ringPoint(ring, seg.start + (i / 40) * len, spin));
        strokePath3D(arc, rgba(lc, 0.5 * baseA), 1 + seg.w * P.ringFill * 10);
      }
    }

    // ticks
    if (ring.ticks && P.tickDensity > 0) {
      const count = Math.round(ring.tickCount * (P.tickDensity / 8));
      sctx.strokeStyle = rgba(lc, 0.55 * baseA);
      sctx.lineWidth = 1;
      sctx.beginPath();
      const Rr = P.instrumentRadius * 0.5 * ring.r;
      const wOff = ring.y * P.layerSpacing * 0.62;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + ring.phase + spin * ring.speed;
        const rl = Rr * (1 + ring.tickLen * (i % 8 === 0 ? 2.2 : 1));
        const q1 = iproject(Math.cos(a) * Rr, Math.sin(a) * Rr, wOff);
        const q2 = iproject(Math.cos(a) * rl, Math.sin(a) * rl, wOff);
        if (q1 && q2) { sctx.moveTo(q1.x, q1.y); sctx.lineTo(q2.x, q2.y); }
      }
      sctx.stroke();
    }

    // bright accent bar
    if (ring.hasBar) {
      const arc = [];
      for (let i = 0; i <= 60; i++) arc.push(ringPoint(ring, ring.barStart + time * 0.15 * (ring.speed > 0 ? 1 : -1) + (i / 60) * ring.barLen, spin));
      sctx.save();
      sctx.shadowColor = rgba(ac, 0.9);
      sctx.shadowBlur = 12;
      strokePath3D(arc, rgba(ac, 0.95 * fl * da), 3.2);
      strokePath3D(arc, rgba(ac, 0.5 * fl * da), 6.5);
      sctx.restore();
    }

    // dots
    if (ring.hasDots && P.tickDensity > 0) {
      sctx.fillStyle = rgba(ac, 0.85 * baseA);
      for (let i = 0; i < ring.dotCount; i++) {
        const a = (i / ring.dotCount) * Math.PI * 2 + time * 0.1 * ring.speed;
        const p3 = ringPoint(ring, a, spin);
        const p = project(p3[0], p3[1], p3[2]);
        if (p) { sctx.beginPath(); sctx.arc(p.x, p.y, 1.6, 0, 7); sctx.fill(); }
      }
    }
  }
}

function drawTopo() {
  if (!P.topo) return;
  const t = time * P.topoSpeed;
  const R = P.instrumentRadius * 0.5 * P.topoSpread * 1.4;
  const levels = Math.round(P.contourLevels);
  const G = 44; // sample grid
  const field = new Float32Array((G + 1) * (G + 1));
  for (let j = 0; j <= G; j++)
    for (let i = 0; i <= G; i++) {
      const u = (i / G) * 2 - 1, v = (j / G) * 2 - 1;
      const rr = Math.hypot(u, v);
      const fall = clamp(1 - rr * rr, 0, 1);
      field[j * (G + 1) + i] = (topoHeight(u, v, t) * 0.5 + 0.5) * fall;
    }
  sctx.lineWidth = 1;
  for (let L = 1; L <= levels; L++) {
    const iso = (L / (levels + 1)) * 0.9;
    const a = P.contourOpacity * (0.35 + 0.65 * (L / levels));
    sctx.strokeStyle = rgba(P.contourColor, a);
    sctx.beginPath();
    // marching squares
    for (let j = 0; j < G; j++) {
      for (let i = 0; i < G; i++) {
        const f00 = field[j * (G + 1) + i], f10 = field[j * (G + 1) + i + 1];
        const f01 = field[(j + 1) * (G + 1) + i], f11 = field[(j + 1) * (G + 1) + i + 1];
        let code = 0;
        if (f00 > iso) code |= 1; if (f10 > iso) code |= 2;
        if (f11 > iso) code |= 4; if (f01 > iso) code |= 8;
        if (code === 0 || code === 15) continue;
        const u0 = (i / G) * 2 - 1, v0 = (j / G) * 2 - 1;
        const du = 2 / G;
        const interp = (fa, fb) => (iso - fa) / (fb - fa || 1e-6);
        const E = {};
        E.top = [u0 + du * interp(f00, f10), v0];
        E.right = [u0 + du, v0 + du * interp(f10, f11)];
        E.bottom = [u0 + du * interp(f01, f11), v0 + du];
        E.left = [u0, v0 + du * interp(f00, f01)];
        const segsFor = {
          1: [["left", "top"]], 2: [["top", "right"]], 3: [["left", "right"]],
          4: [["right", "bottom"]], 5: [["left", "top"], ["right", "bottom"]],
          6: [["top", "bottom"]], 7: [["left", "bottom"]], 8: [["bottom", "left"]],
          9: [["top", "bottom"]], 10: [["top", "right"], ["bottom", "left"]],
          11: [["right", "bottom"]], 12: [["left", "right"]], 13: [["top", "right"]],
          14: [["left", "top"]],
        }[code] || [];
        for (const [e1, e2] of segsFor) {
          const A = E[e1], B = E[e2];
          const mirrorSigns = P.topoMirror ? [1, -1] : [1];
          for (const sgn of mirrorSigns) {
            const w = sgn * ((iso - 0.45) * P.reliefDepth * 0.6) - (sgn < 0 ? 0.02 : 0);
            const paP = iproject(A[0] * R, A[1] * R, w);
            const pbP = iproject(B[0] * R, B[1] * R, w);
            if (paP && pbP) { sctx.moveTo(paP.x, paP.y); sctx.lineTo(pbP.x, pbP.y); }
          }
        }
      }
    }
    sctx.stroke();
  }
}

function drawAtmosphere() {
  const count = Math.min(scene.dust.length, Math.round(P.dust));
  const [dr, dg, db] = hexToRgb(P.dustColor);
  for (let i = 0; i < count; i++) {
    const d = scene.dust[i];
    const p = project(d.x, d.y, d.z);
    if (!p) continue;
    let a = 0.28 * dofAlpha(p.depth);
    if (P.twinkle > 0) a *= 0.55 + 0.45 * Math.sin(time * (2 + d.s * 3) * P.twinkle * 2 + d.tw);
    const sz = Math.max(0.5, (P.dustSize * d.s * 42) / p.z);
    sctx.fillStyle = `rgba(${dr},${dg},${db},${clamp(a, 0, 1)})`;
    sctx.fillRect(p.x, p.y, sz, sz);
  }
  const bcount = Math.min(scene.bokeh.length, Math.round(P.bokeh));
  for (let i = 0; i < bcount; i++) {
    const d = scene.bokeh[i];
    const p = project(d.x, d.y, d.z);
    if (!p) continue;
    const sz = Math.max(2, (P.bokehSize * 14 * d.s * 240) / p.z);
    const g = sctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, sz);
    g.addColorStop(0, `rgba(${dr},${dg},${db},0.20)`);
    g.addColorStop(1, `rgba(${dr},${dg},${db},0)`);
    sctx.fillStyle = g;
    sctx.beginPath(); sctx.arc(p.x, p.y, sz, 0, 7); sctx.fill();
  }
}

function drawCallouts(spin) {
  if (!P.calloutLines || P.calloutOpacity <= 0) return;
  const count = Math.min(scene.callouts.length, Math.round(P.calloutCount));
  sctx.font = `500 ${10}px ui-monospace, "SF Mono", Menlo, monospace`;
  for (let i = 0; i < count; i++) {
    const c = scene.callouts[i];
    const p3 = ringPoint(c.ring, c.ang, spin);
    const p = project(p3[0], p3[1], p3[2]);
    if (!p) continue;
    const a = P.calloutOpacity * flicker(i + 40) * dofAlpha(p.depth);
    const reach = P.calloutReach * Math.min(W, H) * 0.5;
    const ex = p.x + c.dir * reach * 0.7, ey = p.y - reach * 0.35;
    sctx.strokeStyle = rgba(P.lineColor, a * 0.8);
    sctx.lineWidth = 1;
    sctx.beginPath();
    sctx.moveTo(p.x, p.y);
    sctx.lineTo(ex, ey);
    sctx.lineTo(ex + c.dir * 26, ey);
    sctx.stroke();
    sctx.fillStyle = rgba(P.readoutColor, a);
    sctx.textAlign = c.dir > 0 ? "left" : "right";
    sctx.fillText(c.code, ex + c.dir * 30, ey + 3);
    sctx.beginPath(); sctx.arc(p.x, p.y, 2, 0, 7);
    sctx.fillStyle = rgba(P.accentColor, a); sctx.fill();
  }
  sctx.textAlign = "left";
}

function drawGlyphs() {
  if (!P.dataGlyphs || P.glyphOpacity <= 0) return;
  const count = Math.min(scene.glyphs.length, Math.round(P.glyphCount));
  const size = 9 * P.glyphSize;
  sctx.font = `${size}px ui-monospace, "SF Mono", Menlo, monospace`;
  sctx.textAlign = "center";
  for (let i = 0; i < count; i++) {
    const g = scene.glyphs[i];
    const p = project(g.x, g.y, g.z);
    if (!p) continue;
    let a = P.glyphOpacity * dofAlpha(p.depth);
    if (P.twinkle > 0) a *= 0.6 + 0.4 * Math.sin(time * 2.4 * P.twinkle * 2 + g.tw);
    sctx.fillStyle = rgba(P.readoutColor, clamp(a, 0, 1));
    sctx.fillText(g.txt || g.ch, p.x, p.y);
  }
  sctx.textAlign = "left";
}

function trackerHue(i) {
  const [r, g, b] = hexToRgb(P.trackerColor);
  if (P.trackerRainbow <= 0) return [r, g, b];
  const shift = (i / Math.max(1, Math.round(P.trackerCount) - 1) - 0.5) * P.trackerRainbow * 2;
  return [
    clamp(r + shift * 120, 0, 255) | 0,
    clamp(g + Math.abs(shift) * 130, 0, 255) | 0,
    clamp(b - shift * 90, 0, 255) | 0,
  ];
}

function drawTrackers() {
  if (!P.trackers || P.trackerOpacity <= 0) return;
  const count = Math.min(scene.trackers.length, Math.round(P.trackerCount));
  const R = P.instrumentRadius * 0.5 * P.topoSpread * 1.4;
  const t = time * P.topoSpeed;
  sctx.font = `600 11px ui-monospace, "SF Mono", Menlo, monospace`;
  for (let i = 0; i < count; i++) {
    const tr = scene.trackers[i];
    const h = (topoHeight(tr.u, tr.v, t) * 0.5 + 0.5) * clamp(1 - (tr.u * tr.u + tr.v * tr.v), 0, 1);
    const w = (h - 0.45) * P.reliefDepth * 0.6;
    const p = iproject(tr.u * R, tr.v * R, w);
    if (!p) continue;
    const a = P.trackerOpacity * (0.8 + 0.2 * Math.sin(time * 3 + tr.jitter)) * flicker(i + 80);
    const [cr, cg, cb] = trackerHue(i);
    const col = `rgba(${cr},${cg},${cb},${clamp(a, 0, 1)})`;
    const s = 11;
    sctx.strokeStyle = col; sctx.lineWidth = 1.2;
    sctx.beginPath();
    // corner brackets
    const c = 4;
    sctx.moveTo(p.x - s, p.y - s + c); sctx.lineTo(p.x - s, p.y - s); sctx.lineTo(p.x - s + c, p.y - s);
    sctx.moveTo(p.x + s - c, p.y - s); sctx.lineTo(p.x + s, p.y - s); sctx.lineTo(p.x + s, p.y - s + c);
    sctx.moveTo(p.x + s, p.y + s - c); sctx.lineTo(p.x + s, p.y + s); sctx.lineTo(p.x + s - c, p.y + s);
    sctx.moveTo(p.x - s + c, p.y + s); sctx.lineTo(p.x - s, p.y + s); sctx.lineTo(p.x - s, p.y + s - c);
    sctx.stroke();
    if (P.trackerReadouts) {
      sctx.fillStyle = col;
      const nx = (p.x / W).toFixed(2), ny = (p.y / H).toFixed(2);
      sctx.fillText(`TRK 0${tr.id > 9 ? tr.id : tr.id} · X${nx} Y${ny} · LOCK`, p.x + s + 8, p.y - s + 4);
    }
  }
}

function drawHUD() {
  if (!P.hud || P.hudOpacity <= 0) return;
  const a = P.hudOpacity;
  const lc = rgba(P.lineColor, a * 0.9);
  const m = 16, cor = 90;
  sctx.strokeStyle = lc; sctx.lineWidth = 1;
  sctx.beginPath();
  // angled corner frame
  sctx.moveTo(m + cor, m); sctx.lineTo(W - m - cor, m); sctx.lineTo(W - m, m + cor);
  sctx.lineTo(W - m, H - m - cor); sctx.lineTo(W - m - cor, H - m);
  sctx.moveTo(m + cor, H - m); sctx.lineTo(m, H - m - cor); sctx.lineTo(m, m + cor); sctx.lineTo(m + cor, m);
  sctx.stroke();

  if (P.accentOverlay) {
    // ruler ticks along bottom
    sctx.strokeStyle = rgba(P.lineColor, a * 0.7);
    sctx.beginPath();
    const rw = W * 0.42, rx = W / 2 - rw / 2, ry = H - m - 26;
    for (let i = 0; i <= 60; i++) {
      const x = rx + (i / 60) * rw;
      const len = i % 10 === 0 ? 10 : i % 5 === 0 ? 7 : 4;
      sctx.moveTo(x, ry); sctx.lineTo(x, ry - len);
    }
    sctx.stroke();
    // codes
    sctx.font = `600 10px ui-monospace, "SF Mono", Menlo, monospace`;
    sctx.fillStyle = rgba(P.readoutColor, a * 0.9);
    sctx.fillText("EZ 2428.18C", W * 0.40, H - m - 44);
    sctx.fillText("VA 0694.12T", W * 0.62, H - m - 30);
    sctx.fillText("AL 63684", m + 30, H * 0.34);
    sctx.fillText("KZ 3153.49T", m + 30, H * 0.34 + 13);
    // brackets
    sctx.strokeStyle = rgba(P.readoutColor, a * 0.8);
    const br = (x, y, s2) => {
      const c = 6;
      sctx.beginPath();
      sctx.moveTo(x, y + c); sctx.lineTo(x, y); sctx.lineTo(x + c, y);
      sctx.moveTo(x + s2 - c, y); sctx.lineTo(x + s2, y); sctx.lineTo(x + s2, y + c);
      sctx.moveTo(x + s2, y + s2 - c); sctx.lineTo(x + s2, y + s2); sctx.lineTo(x + s2 - c, y + s2);
      sctx.moveTo(x + c, y + s2); sctx.lineTo(x, y + s2); sctx.lineTo(x, y + s2 - c);
      sctx.stroke();
    };
    br(W * 0.25, H * 0.30, 34);
    br(W * 0.18, H * 0.62, 26);
    // small arrows
    sctx.fillStyle = rgba(P.accentColor, a * 2);
    const tri = (x, y, s2, up) => {
      sctx.beginPath();
      sctx.moveTo(x, up ? y + s2 : y - s2); sctx.lineTo(x - s2, y); sctx.lineTo(x + s2, y);
      sctx.closePath(); sctx.fill();
    };
    tri(W * 0.46, H * 0.255, 9, true);
    tri(W * 0.55, H * 0.755, 9, false);
    // squares row
    sctx.fillStyle = rgba(P.lineColor, a * 0.5);
    for (let i = 0; i < 3; i++) sctx.fillRect(W * 0.62 + i * 60, H * 0.205, 6, 6);
    // label bar
    sctx.strokeStyle = rgba(P.accentColor, a * 1.6);
    sctx.save();
    sctx.translate(W * 0.47, H * 0.79);
    sctx.rotate(-0.06);
    sctx.strokeRect(-70, -9, 140, 18);
    sctx.fillStyle = rgba(P.accentColor, a * 1.6);
    sctx.fillRect(-4, -3, 62, 6);
    sctx.restore();
  }
}

// ---------- Frame composite ----------
function renderFrame(dt) {
  time += dt;
  cam.az += P.orbitSpin * dt * 30;
  const spin = time * P.layerSpin * 2 + time * 0.05;

  // reveal easing
  const spd = dt / Math.max(0.1, P.revealDuration);
  reveal = clamp(reveal + (revealTarget > reveal ? spd : -spd), 0, 1);
  const rv = reveal * reveal * (3 - 2 * reveal);

  sctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  sctx.clearRect(0, 0, W, H);

  if (rv > 0.003) {
    sctx.save();
    sctx.globalAlpha = rv * clamp(P.exposure, 0, 3);
    // dissolve: slight scale during reveal
    const sc = 0.92 + 0.08 * rv;
    sctx.translate(W / 2, H / 2); sctx.scale(sc, sc); sctx.translate(-W / 2, -H / 2);

    drawAtmosphere();
    drawRings(spin);
    drawTopo();
    drawGlyphs();
    drawCallouts(spin);
    if (P.markersAlwaysOn || rv > 0.6) drawTrackers();
    drawHUD();
    sctx.restore();

    // reveal scanline sweep
    if (rv < 0.999) {
      const yLine = H * (1 - rv);
      const g = sctx.createLinearGradient(0, yLine - 60, 0, yLine + 4);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(1, rgba(P.lineColor, 0.25));
      sctx.fillStyle = g;
      sctx.fillRect(0, yLine - 60, W, 64);
      sctx.globalCompositeOperation = "destination-out";
      sctx.fillStyle = "#000";
      sctx.globalAlpha = 1;
      sctx.fillRect(0, yLine + 2, W, H);
      sctx.globalCompositeOperation = "source-over";
    }
  }

  // ---- compose to visible canvas with post FX ----
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.filter = "none";
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = P.bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(sceneBuf, 0, 0);

  // chromatic aberration: shifted tinted copies
  if (P.chromatic > 0) {
    const off = P.chromatic * canvas.width * 2;
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.5;
    ctx.drawImage(sceneBuf, off, 0);
    ctx.drawImage(sceneBuf, -off, 0);
    ctx.globalAlpha = 1;
  }

  // bloom: downscale + blur + additive
  if (P.bloom > 0) {
    bctx.setTransform(1, 0, 0, 1, 0, 0);
    bctx.clearRect(0, 0, bloomBuf.width, bloomBuf.height);
    bctx.filter = `blur(${1 + P.bloomRadius * 4}px) brightness(1.35) contrast(1.6)`;
    bctx.drawImage(sceneBuf, 0, 0, bloomBuf.width, bloomBuf.height);
    bctx.filter = "none";
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = clamp(P.bloom * 0.4, 0, 1);
    ctx.drawImage(bloomBuf, 0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = 1;
  }
  ctx.globalCompositeOperation = "source-over";

  // film grain
  if (P.grain > 0) {
    ctx.globalAlpha = P.grain * 0.9;
    ctx.globalCompositeOperation = "overlay";
    const ox = (Math.random() * 256) | 0, oy = (Math.random() * 256) | 0;
    for (let y = -oy; y < canvas.height; y += 256)
      for (let x = -ox; x < canvas.width; x += 256)
        ctx.drawImage(grainBuf, x, y);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  // vignette
  if (P.vignette > 0) {
    const g = ctx.createRadialGradient(
      canvas.width / 2, canvas.height / 2, Math.min(canvas.width, canvas.height) * 0.35,
      canvas.width / 2, canvas.height / 2, Math.max(canvas.width, canvas.height) * 0.75
    );
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, `rgba(0,0,0,${P.vignette * 0.85})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
}

function loop(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  renderFrame(dt);
  requestAnimationFrame(loop);
}

// ---------- Interactions ----------
let dragging = false, lastX = 0, lastY = 0, downT = 0, moved = 0;
canvas.addEventListener("pointerdown", (e) => {
  dragging = true; moved = 0; downT = performance.now();
  lastX = e.clientX; lastY = e.clientY;
  canvas.classList.add("dragging");
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX, dy = e.clientY - lastY;
  moved += Math.abs(dx) + Math.abs(dy);
  lastX = e.clientX; lastY = e.clientY;
  cam.az += dx * 0.35;
  cam.el = clamp(cam.el - dy * 0.3, -89, 89);
  P.azimuth = +cam.az.toFixed(1); P.elevation = +cam.el.toFixed(1);
});
canvas.addEventListener("pointerup", (e) => {
  dragging = false;
  canvas.classList.remove("dragging");
  if (moved < 6 && performance.now() - downT < 350 && P.tapReveal) toggleReveal();
});
canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  cam.dist = clamp(cam.dist * (1 + e.deltaY * 0.001), 0.3, 3);
  P.distance = +cam.dist.toFixed(2);
}, { passive: false });

function toggleReveal() { revealTarget = revealTarget > 0.5 ? 0 : 1; }

window.addEventListener("keydown", (e) => {
  if (e.code === "Space" && P.tapReveal && !e.target.closest?.("input")) {
    e.preventDefault(); toggleReveal();
  }
});

// ---------- Init ----------
buildScene();
resize();
reveal = 0;
revealTarget = 1;
if (!P.bootIntro) reveal = 1;
requestAnimationFrame((t) => { lastT = t; loop(t); });
