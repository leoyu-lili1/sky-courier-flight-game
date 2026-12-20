// The staged screenshots behind ?shot=start|play|end&seed=1. Each one sets up
// a real game state — the same state a player reaches by flying — then freezes
// the clock, so the frame is what the game really looks like and the same
// seed always gives the same frame. No simulated input, no fake pixels.

import { MISSIONS, PLANE } from './config.js';
import { SCREEN, createState } from './state.js';

const FIXED_NOW = 3.0; // frozen clock: clouds, prop and pulses never drift

/** Parse ?shot= and ?seed= from the page URL. Returns 'start'|'play'|'end'|null. */
export function shotFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot === 'start' || shot === 'play' || shot === 'end') return shot;
  return null;
}

/**
 * Build the staged state for a shot. `seed` is accepted for the query
 * contract; the world is already seeded, so the frame is stable for any seed.
 */
export function stagedState(shot) {
  const state = createState();
  state.now = FIXED_NOW;
  const p = state.plane;

  if (shot === 'start') {
    // Title screen: the courier sits on the home runway threshold, the valley
    // and the home strip ahead, HUD lit with live instruments.
    state.screen = SCREEN.TITLE;
    p.x = -900; p.y = 0; p.z = 150; p.heading = 0;
    p.throttle = 0.45;
    p.speed = 0;
    p.fuel = 96;
    state.score = 0;
    return state;
  }

  if (shot === 'play') {
    // Mid-flight in mission 1: banked through the river valley, the next
    // ring glowing gold ahead, three rings already flown, fuel burning.
    state.screen = SCREEN.FLY;
    state.missionIndex = 0;
    state.rings.forEach((r, i) => { r.done = i < 3; });
    state.ringsHit = 3;
    state.score = 300;
    state.missionTime = 41;
    state.totalTime = 41;
    p.x = 705; p.y = 245; p.z = 2500; p.heading = 0.02;
    p.pitch = 0.08; p.roll = -0.18;
    p.speed = 96; p.throttle = 0.72;
    p.fuel = 78;
    p.airborne = true;
    p.verticalSpeed = 7.4;
    state.flash = { text: '信环 +100  RING +100', color: '#ffd23e', until: FIXED_NOW + 2 };
    return state;
  }

  // 'end': the win screen after the final landing — plane on the island
  // runway, delivery complete, score and time on the panel.
  state.screen = SCREEN.WIN;
  state.missionIndex = 2;
  state.rings = [];
  state.score = 2140;
  state.totalTime = 248;
  state.missionTime = 62;
  state.lastLanding = { quality: 0.92, points: 288, timeBonus: 56 };
  p.x = 160; p.y = 0; p.z = 9100; p.heading = 0;
  p.throttle = 0;
  p.speed = 0;
  p.fuel = 100;
  p.airborne = false;
  return state;
}

export { MISSIONS, PLANE };
