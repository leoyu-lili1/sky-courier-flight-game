// The flight model: arcade, but honest — speed comes from the throttle, pitch
// trades speed for altitude, banking turns the plane, and the wing stalls when
// the airspeed drops. Fuel burns with throttle; the ground, the mountains and
// the runway decide what a landing was.

import { HOME_RUNWAY, MISSIONS, PLANE, RUNWAY, SCORE } from './config.js';
import { clamp, lerp } from './random.js';
import { groundHeight, stripAt } from './world.js';

export function createPlane() {
  return {
    x: HOME_RUNWAY.x, y: 0, z: 150, // parked on the home runway, facing north
    heading: 0, pitch: 0, roll: 0,
    speed: 0, throttle: 0,
    fuel: PLANE.fuelStart,
    damage: 0,
    verticalSpeed: 0,
    airborne: false,
  };
}

/**
 * One fixed step of flight. `ctl` is { pitch: -1..1 (up positive), roll: -1..1
 * (right positive), throttleUp, throttleDown, brake } already merged from keys
 * and mouse. Returns events: 'ring', 'landed', 'crash', 'fuelOut', 'stall'.
 */
export function stepFlight(state, ctl, dt) {
  const p = state.plane;
  const events = [];

  // Throttle.
  if (ctl.throttleUp) p.throttle = clamp(p.throttle + dt * 0.5, 0, 1);
  if (ctl.throttleDown) p.throttle = clamp(p.throttle - dt * 0.5, 0, 1);
  if (state.fuelOut) p.throttle = 0;

  // Pitch and roll ease toward the stick, so the plane never snaps.
  const targetPitch = ctl.pitch * PLANE.climbRate;
  const targetRoll = ctl.roll * PLANE.maxRoll;
  p.pitch = lerp(p.pitch, targetPitch, 1 - Math.exp(-dt * 3.2));
  p.roll = lerp(p.roll, targetRoll, 1 - Math.exp(-dt * PLANE.rollRate * 2));

  // Speed chases the throttle, and pitch trades speed for height.
  let targetSpeed = PLANE.minSpeed + p.throttle * (PLANE.maxSpeed - PLANE.minSpeed);
  if (ctl.brake) targetSpeed = Math.min(targetSpeed, 55);
  const climbDrag = Math.max(0, Math.sin(p.pitch)) * 26;
  targetSpeed -= climbDrag;
  if (p.pitch < 0) targetSpeed += Math.min(30, -Math.sin(p.pitch) * 60); // dive picks up speed
  p.speed = lerp(p.speed, Math.max(0, targetSpeed), 1 - Math.exp(-dt * 0.55));

  // Stall: below stall speed the wing gives up and the nose drops.
  const stalled = p.speed < PLANE.stallSpeed && p.airborne;
  if (stalled) {
    p.pitch = lerp(p.pitch, -0.25, dt * 1.5);
    events.push('stall');
  }

  // Turn: bank turns the nose; faster flight turns wider.
  const turn = p.roll * PLANE.turnRate * clamp(p.speed / 90, 0.35, 1.15);
  p.heading += turn * dt;

  // Move. Lift needs airflow: below ~25 m/s the wing makes no lift at all,
  // and the plane stays on the ground however hard the stick is pulled.
  const lift = clamp((p.speed - 25) / 35, 0, 1);
  const prevZ = p.z;
  const prevY = p.y;
  const fwdX = Math.sin(p.heading);
  const fwdZ = Math.cos(p.heading);
  p.x += fwdX * p.speed * Math.cos(p.pitch) * dt;
  p.z += fwdZ * p.speed * Math.cos(p.pitch) * dt;
  p.y += p.speed * Math.sin(p.pitch) * lift * dt;
  if (stalled) p.y -= (PLANE.stallSpeed - p.speed) * 0.22 * dt;
  // Slow flight cannot hold altitude: below 75 m/s the wing sinks, so
  // cutting the throttle on final actually brings the plane down to land.
  if (p.airborne && p.speed < 75) p.y -= (75 - p.speed) * 0.12 * dt;
  p.verticalSpeed = (p.y - prevY) / dt;
  if (p.y > 2) p.airborne = true;
  // Taxiing: the ground is solid — a plane that has not lifted off stays on it.
  if (!p.airborne && p.y < groundHeight(p.x)) p.y = groundHeight(p.x);

  // Fuel.
  if (p.airborne) {
    const burn = PLANE.fuelBurnIdle + p.throttle * (PLANE.fuelBurnFull - PLANE.fuelBurnIdle);
    p.fuel = Math.max(0, p.fuel - burn * dt);
    if (p.fuel <= 0 && !state.fuelOut) {
      state.fuelOut = true;
      events.push('fuelOut');
    }
  }

  // Rings: crossing a ring's z-plane inside its circle scores it.
  if (state.missionIndex < 2) {
    for (const ring of state.rings) {
      if (ring.done) continue;
      const crossed = (prevZ - ring.z) * (p.z - ring.z) <= 0 && p.z !== prevZ;
      if (!crossed) continue;
      const dx = p.x - ring.x;
      const dy = p.y - ring.y;
      if (Math.hypot(dx, dy) <= ring.r) {
        ring.done = true;
        state.ringsHit += 1;
        state.score += SCORE.ring;
        events.push('ring');
      }
    }
  }

  // Ground and mountains.
  const ground = groundHeight(p.x);
  if (p.y <= ground + 0.5 && p.airborne) {
    const strip = stripAt(p.x, p.z);
    const vs = p.verticalSpeed;
    const gentle = vs > -9 && p.speed < 96 && Math.abs(p.roll) < 0.35;
    if (strip && gentle) {
      state.landedOn = strip;
      p.y = ground;
      p.speed = Math.max(0, p.speed - 60 * dt);
      events.push('landed');
    } else if (strip && vs > -15 && p.speed < 125) {
      // Hard landing: survives, but bent — bounce back up with damage.
      p.damage += 30;
      p.y = ground + 6;
      p.pitch = 0.12;
      p.speed *= 0.55;
      events.push('hardLanding');
    } else {
      p.y = ground;
      events.push('crash');
    }
  }

  // World edges: the valley is long, not wide.
  if (Math.abs(p.x) > 2600 || p.z < -400 || p.z > 10100) {
    events.push('crash');
  }
  return events;
}

/** Landing quality 0..1 from vertical speed, speed and centre-line offset. */
export function landingQuality(p) {
  const vsScore = clamp(1 - Math.abs(p.verticalSpeed) / 9, 0, 1);
  const speedScore = clamp(1 - Math.abs(p.speed - 62) / 45, 0, 1);
  const centreScore = clamp(1 - Math.abs(p.x - RUNWAY.x) / RUNWAY.halfWidth, 0, 1);
  return (vsScore * 0.5 + speedScore * 0.25 + centreScore * 0.25);
}

export function missionTimeBonus(missionIndex, seconds) {
  const par = MISSIONS[missionIndex].parSeconds;
  return Math.max(0, Math.round((par - seconds) * SCORE.timeBonusPerSecond));
}
