// The chase-view renderer: sky, sun, clouds and mountains; a perspective
// ground plane painted band by band from the terrain function; rings, runway,
// trees and houses as projected features; and the courier plane itself,
// code-drawn, banked and pitched in the centre of the frame.

import { COLORS, HOME_RUNWAY, RUNWAY, VIEW } from './config.js';
import { clamp, lerp } from './random.js';
import { groundHeight, riverX, terrainColor } from './world.js';

const FOCAL = 760; // focal length in pixels at 1280x720
const CAM_PITCH = 0.1; // radians the camera looks down
const CAM_DIST = 42; // metres behind the plane
const CAM_HEIGHT = 11; // metres above the plane
const BANDS = 52; // ground bands from far to near
const FAR = 2600;
const NEAR = 16;

export function createCamera() {
  return { x: 0, y: 0, z: 0, heading: 0 };
}

/** Chase camera: behind the plane, above it, looking along its heading. */
export function updateCamera(cam, plane) {
  const s = Math.sin(plane.heading);
  const c = Math.cos(plane.heading);
  cam.x = plane.x - s * CAM_DIST;
  cam.y = plane.y + CAM_HEIGHT;
  cam.z = plane.z - c * CAM_DIST;
  cam.heading = plane.heading;
}

/**
 * Project a world point into screen space. Returns { x, y, d } with d the
 * forward distance, or null when behind the camera.
 */
export function project(cam, px, py, pz) {
  const dx = px - cam.x;
  const dy = py - cam.y;
  const dz = pz - cam.z;
  const s = Math.sin(cam.heading);
  const c = Math.cos(cam.heading);
  const fwd = dx * s + dz * c;
  const right = dx * c - dz * s;
  // Apply the camera's downward pitch.
  const cp = Math.cos(CAM_PITCH);
  const sp = Math.sin(CAM_PITCH);
  const f2 = fwd * cp + dy * sp;
  const u2 = -fwd * sp + dy * cp;
  if (f2 < 2) return null;
  return {
    x: VIEW.width / 2 + (right / f2) * FOCAL,
    y: VIEW.height * 0.46 - (u2 / f2) * FOCAL,
    d: f2,
  };
}

/** Screen y of the horizon (the vanishing line of the ground plane). */
export function horizonY() {
  return VIEW.height * 0.46 + Math.tan(CAM_PITCH) * FOCAL;
}

function drawSky(ctx, cam, now) {
  const W = VIEW.width;
  const H = VIEW.height;
  const horizon = horizonY();
  const g = ctx.createLinearGradient(0, 0, 0, horizon + 4);
  g.addColorStop(0, COLORS.skyTop);
  g.addColorStop(0.55, COLORS.skyMid);
  g.addColorStop(1, COLORS.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, horizon + 2);

  // Sun: fixed azimuth, so it slides across the sky as the plane turns.
  const sunAz = 2.1;
  let diff = sunAz - cam.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) < 1.35) {
    const sx = W / 2 + Math.tan(diff) * FOCAL * 0.85;
    const sy = H * 0.15;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 110);
    glow.addColorStop(0, 'rgba(255,243,196,0.95)');
    glow.addColorStop(0.35, 'rgba(255,236,170,0.45)');
    glow.addColorStop(1, 'rgba(255,236,170,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 110, sy - 110, 220, 220);
    ctx.fillStyle = COLORS.sun;
    ctx.beginPath();
    ctx.arc(sx, sy, 26, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mountain ridge along the horizon, shaped by the heading so it turns
  // with the world instead of sitting still on the screen.
  ctx.beginPath();
  ctx.moveTo(0, horizon + 2);
  for (let x = 0; x <= W; x += 16) {
    const a = cam.heading * 2.3 + x * 0.006;
    const h = 34 + 58 * Math.abs(Math.sin(a * 1.7 + Math.sin(a * 3.1) * 1.3)) + 26 * Math.abs(Math.sin(a * 5.3));
    ctx.lineTo(x, horizon - h);
  }
  ctx.lineTo(W, horizon + 2);
  ctx.closePath();
  const mg = ctx.createLinearGradient(0, horizon - 120, 0, horizon);
  mg.addColorStop(0, '#6f7f92');
  mg.addColorStop(1, '#8a7f74');
  ctx.fillStyle = mg;
  ctx.fill();
  // Snow caps on the tallest teeth.
  ctx.fillStyle = COLORS.snow;
  for (let x = 8; x < W; x += 16) {
    const a = cam.heading * 2.3 + x * 0.006;
    const h = 34 + 58 * Math.abs(Math.sin(a * 1.7 + Math.sin(a * 3.1) * 1.3)) + 26 * Math.abs(Math.sin(a * 5.3));
    if (h > 108) {
      ctx.beginPath();
      ctx.moveTo(x - 5, horizon - h + 8);
      ctx.lineTo(x, horizon - h);
      ctx.lineTo(x + 5, horizon - h + 8);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawGround(ctx, cam) {
  const W = VIEW.width;
  const horizon = horizonY();
  const s = Math.sin(cam.heading);
  const c = Math.cos(cam.heading);
  const COLS = 64;

  // Depths from far to near, geometrically spaced.
  const depths = [];
  for (let i = 0; i < BANDS; i += 1) {
    const t = i / (BANDS - 1);
    depths.push(FAR * Math.pow(NEAR / FAR, t));
  }
  // Screen y of the ground at a depth straight ahead.
  const rowY = (d) => horizon + (cam.y / d) * FOCAL * Math.cos(CAM_PITCH);

  // The far ground meets the horizon: paint the strip between the horizon
  // and the farthest band first, so no sky-coloured gap is ever left.
  const farTop = horizon;
  const farBottom = rowY(depths[0]);
  if (farBottom > farTop) {
    ctx.fillStyle = '#7ba05c';
    ctx.fillRect(0, farTop, W, farBottom - farTop + 1);
  }

  let prevY = farBottom;
  for (let i = 0; i < depths.length; i += 1) {
    const d = depths[i];
    const y = i === depths.length - 1 ? VIEW.height + 2 : rowY(d);
    const top = Math.min(prevY, y);
    const bottom = Math.max(prevY, y);
    if (bottom > horizon && top < VIEW.height) {
      const zc = cam.z + d * c;
      const xc = cam.x + d * s;
      const halfW = d * 0.62; // lateral half-width visible at this depth
      const colW = W / COLS;
      for (let col = 0; col < COLS; col += 1) {
        const lat = -halfW + ((col + 0.5) / COLS) * halfW * 2;
        const wx = xc + lat * c;
        const wz = zc - lat * s;
        ctx.fillStyle = terrainColor(wx, wz);
        ctx.fillRect(col * colW, top, colW + 1, bottom - top + 1);
      }
    }
    prevY = y;
  }
  // Atmospheric haze: the far ground fades into the sky colour.
  const haze = ctx.createLinearGradient(0, horizon, 0, VIEW.height);
  haze.addColorStop(0, 'rgba(207, 232, 247, 0.5)');
  haze.addColorStop(0.25, 'rgba(207, 232, 247, 0.08)');
  haze.addColorStop(1, 'rgba(207, 232, 247, 0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, horizon, W, VIEW.height - horizon);
}

function drawClouds(ctx, cam, world, now) {
  for (const cloud of world.clouds) {
    const p = project(cam, cloud.x, cloud.y, cloud.z);
    if (!p || p.d < 30 || p.x < -160 || p.x > VIEW.width + 160 || p.y < -80 || p.y > horizonY()) continue;
    const k = clamp(FOCAL / p.d, 0.08, 1.4);
    const s = cloud.s * k;
    const drift = Math.sin(now * 0.1 + cloud.z * 0.001) * 4 * k;
    ctx.fillStyle = COLORS.cloud;
    ctx.beginPath();
    ctx.arc(p.x + drift, p.y, s * 0.55, 0, Math.PI * 2);
    ctx.arc(p.x - s * 0.5 + drift, p.y + s * 0.12, s * 0.42, 0, Math.PI * 2);
    ctx.arc(p.x + s * 0.5 + drift, p.y + s * 0.1, s * 0.45, 0, Math.PI * 2);
    ctx.arc(p.x + drift, p.y + s * 0.16, s * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function projectClamped(cam, px, py, pz) {
  // Like project(), but a point behind the camera is pulled just in front of
  // it along the view direction, so a strip the plane sits on still draws.
  const s = Math.sin(cam.heading);
  const c = Math.cos(cam.heading);
  const fwd = (px - cam.x) * s + (pz - cam.z) * c;
  if (fwd < 8) {
    const push = 8 - fwd;
    px += s * push;
    pz += c * push;
  }
  return project(cam, px, py, pz);
}

function drawRunway(ctx, cam, strip, withLights) {
  // Project the four corners; a corner behind the camera is pulled just in
  // front of it, so a strip the plane is sitting on still draws instead of
  // vanishing the moment its near end passes the camera.
  const corners = [
    projectClamped(cam, strip.x - strip.halfWidth, 0.4, strip.z0),
    projectClamped(cam, strip.x + strip.halfWidth, 0.4, strip.z0),
    projectClamped(cam, strip.x + strip.halfWidth, 0.4, strip.z1),
    projectClamped(cam, strip.x - strip.halfWidth, 0.4, strip.z1),
  ];
  if (corners.some((p) => !p)) return;
  ctx.fillStyle = COLORS.runway;
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  for (let i = 1; i < 4; i += 1) ctx.lineTo(corners[i].x, corners[i].y);
  ctx.closePath();
  ctx.fill();
  // Centreline dashes.
  ctx.strokeStyle = COLORS.runwayMark;
  ctx.lineWidth = 2;
  for (let z = strip.z0 + 40; z < strip.z1; z += 90) {
    const a = project(cam, strip.x, 0.6, z);
    const b = project(cam, strip.x, 0.6, z + 45);
    if (!a || !b) continue;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  // Threshold bars at both ends.
  for (const z of [strip.z0 + 12, strip.z1 - 12]) {
    const a = project(cam, strip.x - 11, 0.6, z);
    const b = project(cam, strip.x + 11, 0.6, z);
    if (!a || !b) continue;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  if (!withLights) return;
  // Approach lights: a row of amber dots before the threshold.
  for (let i = 1; i <= 4; i += 1) {
    const p = project(cam, strip.x, 1, strip.z0 - i * 55);
    if (!p) continue;
    const r = clamp(90 / p.d, 1, 7);
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRing(ctx, cam, ring, isNext, now) {
  const p = project(cam, ring.x, ring.y, ring.z);
  if (!p || p.d < 12) return;
  const rx = (ring.r * FOCAL) / p.d;
  const ry = rx * 0.94;
  if (rx < 2 || p.x < -rx - 40 || p.x > VIEW.width + rx + 40) return;
  const color = ring.done ? COLORS.ringDone : isNext ? COLORS.ringNext : COLORS.ringTodo;
  const pulse = isNext ? 1 + 0.12 * Math.sin(now * 5) : 1;
  // Light beam down to the ground so the ring is findable from far away.
  const base = project(cam, ring.x, groundHeight(ring.x), ring.z);
  if (base) {
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = Math.max(1, 3 * (FOCAL / p.d) * 0.2);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(base.x, base.y);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(pulse, pulse);
  ctx.lineWidth = Math.max(2, rx * 0.14);
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.lineWidth = Math.max(1, rx * 0.05);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.82, ry * 0.82, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawFeatures(ctx, cam, world) {
  // Collect drawables with their depth, draw far to near.
  const items = [];
  for (const t of world.trees) {
    const dx = t.x - cam.x;
    const dz = t.z - cam.z;
    const s = Math.sin(cam.heading);
    const c = Math.cos(cam.heading);
    const fwd = dx * s + dz * c;
    if (fwd < 18 || fwd > 1400) continue;
    items.push({ d: fwd, kind: 'tree', t });
  }
  for (const h of world.houses) {
    const dx = h.x - cam.x;
    const dz = h.z - cam.z;
    const s = Math.sin(cam.heading);
    const c = Math.cos(cam.heading);
    const fwd = dx * s + dz * c;
    if (fwd < 18 || fwd > 1600) continue;
    items.push({ d: fwd, kind: 'house', h });
  }
  items.sort((a, b) => b.d - a.d);
  for (const item of items) {
    if (item.kind === 'tree') {
      const t = item.t;
      const p = project(cam, t.x, groundHeight(t.x), t.z);
      if (!p) continue;
      const h = (34 * t.s * FOCAL) / p.d;
      if (h < 2 || p.x < -20 || p.x > VIEW.width + 20) continue;
      const w = h * 0.62;
      ctx.fillStyle = '#5a4632';
      ctx.fillRect(p.x - w * 0.06, p.y - h * 0.22, w * 0.12, h * 0.22);
      ctx.fillStyle = t.hue < 0.5 ? '#2f6b2a' : '#3f7d33';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - h);
      ctx.lineTo(p.x - w / 2, p.y - h * 0.18);
      ctx.lineTo(p.x + w / 2, p.y - h * 0.18);
      ctx.closePath();
      ctx.fill();
    } else {
      const h = item.h;
      const p = project(cam, h.x, groundHeight(h.x), h.z);
      if (!p) continue;
      const w = (h.w * FOCAL) / p.d;
      const hh = (h.h * FOCAL) / p.d;
      if (w < 2 || p.x < -w || p.x > VIEW.width + w) continue;
      ctx.fillStyle = COLORS.townWall;
      ctx.fillRect(p.x - w / 2, p.y - hh, w, hh);
      ctx.fillStyle = COLORS.townRoof;
      ctx.beginPath();
      ctx.moveTo(p.x - w / 2 - 1, p.y - hh);
      ctx.lineTo(p.x, p.y - hh - hh * 0.55);
      ctx.lineTo(p.x + w / 2 + 1, p.y - hh);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawPlaneShadow(ctx, cam, plane) {
  const ground = groundHeight(plane.x);
  const p = project(cam, plane.x, ground + 0.6, plane.z);
  if (!p || p.d < 4) return;
  const k = clamp(1 - (plane.y - ground) / 500, 0.12, 0.8);
  const rx = clamp((26 * FOCAL) / p.d, 2, 90) * k;
  ctx.fillStyle = `rgba(10, 20, 10, ${0.28 * k})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, rx, rx * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * The courier plane, drawn in screen space at the bottom centre, banked by
 * roll and nosed by pitch. Rear chase view: the tail and rear fuselage in
 * the middle, wings spread almost flat across the frame, the vertical fin
 * on top, the tailplane at the bottom.
 */
function drawPlane(ctx, plane, now) {
  const cx = VIEW.width / 2;
  const cy = VIEW.height * 0.76 - plane.pitch * 90;
  const bank = plane.roll;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bank * 0.85);

  // Main wings: one near-flat span, slightly higher at the tips (dihedral),
  // drawn behind the fuselage.
  ctx.fillStyle = '#c7d2da';
  ctx.beginPath();
  ctx.moveTo(-12, -8);
  ctx.lineTo(-96, -18);
  ctx.lineTo(-100, -8);
  ctx.lineTo(-12, 2);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(12, -8);
  ctx.lineTo(96, -18);
  ctx.lineTo(100, -8);
  ctx.lineTo(12, 2);
  ctx.closePath();
  ctx.fill();
  // Wing-tip navigation lights.
  ctx.fillStyle = '#ff5a4e';
  ctx.beginPath();
  ctx.arc(-98, -13, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#58d68d';
  ctx.beginPath();
  ctx.arc(98, -13, 3, 0, Math.PI * 2);
  ctx.fill();

  // Tailplane (horizontal stabiliser), below the wings.
  ctx.fillStyle = '#9fb0bd';
  ctx.beginPath();
  ctx.moveTo(-9, 30);
  ctx.lineTo(-42, 24);
  ctx.lineTo(-40, 32);
  ctx.lineTo(-8, 38);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(9, 30);
  ctx.lineTo(42, 24);
  ctx.lineTo(40, 32);
  ctx.lineTo(8, 38);
  ctx.closePath();
  ctx.fill();

  // Vertical fin, rising from the tail.
  ctx.fillStyle = COLORS.planeAccent;
  ctx.beginPath();
  ctx.moveTo(-7, 30);
  ctx.lineTo(-5, -2);
  ctx.lineTo(5, -2);
  ctx.lineTo(8, 30);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.moveTo(-4, 6);
  ctx.lineTo(4, 6);
  ctx.lineTo(4, 12);
  ctx.lineTo(-4, 12);
  ctx.closePath();
  ctx.fill();

  // Fuselage: a rounded courier body, widest at the tail (nearest us).
  const body = ctx.createLinearGradient(-13, 0, 13, 0);
  body.addColorStop(0, '#b9c6d0');
  body.addColorStop(0.5, COLORS.planeBody);
  body.addColorStop(1, '#aebcc8');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-13, 38);
  ctx.quadraticCurveTo(-15, 4, -9, -24);
  ctx.quadraticCurveTo(-5, -34, 0, -34);
  ctx.quadraticCurveTo(5, -34, 9, -24);
  ctx.quadraticCurveTo(15, 4, 13, 38);
  ctx.quadraticCurveTo(0, 45, -13, 38);
  ctx.closePath();
  ctx.fill();

  // Red cheatline along the body.
  ctx.fillStyle = COLORS.planeAccent;
  ctx.beginPath();
  ctx.moveTo(-13, 14);
  ctx.quadraticCurveTo(0, 9, 13, 14);
  ctx.lineTo(12, 22);
  ctx.quadraticCurveTo(0, 17, -12, 22);
  ctx.closePath();
  ctx.fill();

  // Rear windows and the cockpit hump seen from behind.
  ctx.fillStyle = '#16324a';
  ctx.beginPath();
  ctx.ellipse(0, -24, 6.5, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(-2.5, -26, 2.4, 1.6, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2e4a63';
  for (const wy of [0, 8]) {
    ctx.beginPath();
    ctx.ellipse(-9, wy, 2, 2.8, 0, 0, Math.PI * 2);
    ctx.ellipse(9, wy, 2, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Exhaust shimmer when the throttle is open.
  if (plane.throttle > 0.25) {
    const flicker = 0.5 + 0.5 * Math.sin(now * 31);
    ctx.fillStyle = `rgba(255, 190, 90, ${0.22 * plane.throttle * flicker + 0.08})`;
    ctx.beginPath();
    ctx.ellipse(-5, 42, 3, 5 + plane.throttle * 5, 0, 0, Math.PI * 2);
    ctx.ellipse(5, 42, 3, 5 + plane.throttle * 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Full 3D frame: sky, ground, features, rings, runway, shadow, plane. */
export function renderWorld(ctx, state, world, cam, now) {
  drawSky(ctx, cam, now);
  drawGround(ctx, cam);
  drawRunway(ctx, cam, HOME_RUNWAY, false);
  drawRunway(ctx, cam, RUNWAY, true);
  drawFeatures(ctx, cam, world);
  const nextIndex = state.rings.findIndex((r) => !r.done);
  for (let i = 0; i < state.rings.length; i += 1) {
    drawRing(ctx, cam, state.rings[i], i === nextIndex, now);
  }
  drawClouds(ctx, cam, world, now);
  drawPlaneShadow(ctx, cam, state.plane);
  drawPlane(ctx, state.plane, now);
}

export { lerp };
