// Game state: screens, missions, score and time. The state machine owns what
// screen is showing; physics.js owns how the plane moves on it.

import { HOME_RUNWAY, MISSIONS, PLANE, RUNWAY, SCORE } from './config.js';
import { createPlane, landingQuality, missionTimeBonus } from './physics.js';
import { missionRings } from './world.js';

export const SCREEN = {
  TITLE: 'title',
  BRIEF: 'brief',
  FLY: 'fly',
  PAUSE: 'pause',
  LANDED: 'landed',
  CRASH: 'crash',
  WIN: 'win',
};

export function createState() {
  const state = {
    screen: SCREEN.TITLE,
    screenTime: 0, // seconds on this screen
    missionIndex: 0,
    rings: missionRings(0),
    ringsHit: 0,
    score: 0,
    plane: createPlane(),
    fuelOut: false,
    missionTime: 0, // seconds in the current mission
    totalTime: 0,
    message: null, // { text, sub, until }
    flash: null, // transient banner: { text, color, until }
    now: 0, // game clock, seconds (frozen for screenshot staging)
    lastLanding: null, // { quality, points }
    stalled: false,
    landedOnce: false,
    landedOn: null, // 'island' or 'home' — which strip the last landing used
  };
  return state;
}

/** Show a transient banner for `seconds`. */
export function flash(state, text, color, seconds = 2.2) {
  state.flash = { text, color, until: state.now + seconds };
}

/** Start a mission: fresh rings, plane at the mission's start, fuel topped up. */
export function startMission(state, index) {
  state.missionIndex = index;
  state.rings = missionRings(index);
  state.missionTime = 0;
  state.fuelOut = false;
  const p = state.plane;
  p.fuel = PLANE.fuelStart;
  p.damage = 0;
  p.speed = 0;
  p.throttle = 0;
  p.pitch = 0;
  p.roll = 0;
  p.verticalSpeed = 0;
  if (index === 0) {
    p.x = HOME_RUNWAY.x; p.y = 0; p.z = 150; p.heading = 0; p.airborne = false;
  } else if (index === 1) {
    // Air-start above the valley, already flying toward the pass.
    p.x = 120; p.y = 260; p.z = 4300; p.heading = 0; p.airborne = true;
    p.speed = 78; p.throttle = 0.62;
  } else {
    p.x = 40; p.y = 320; p.z = 7400; p.heading = 0.12; p.airborne = true;
    p.speed = 85; p.throttle = 0.6;
  }
  state.screen = SCREEN.BRIEF;
  state.screenTime = 0;
}

/** Begin flying from the title screen. */
export function startGame(state) {
  state.score = 0;
  state.ringsHit = 0;
  state.totalTime = 0;
  state.landedOnce = false;
  startMission(state, 0);
}

/** React to physics events while flying. */
export function applyEvents(state, events, audio) {
  for (const ev of events) {
    if (ev === 'ring') {
      flash(state, `信环 +${SCORE.ring}  RING +${SCORE.ring}`, '#ffd23e');
      if (audio) audio.ringChime();
    } else if (ev === 'stall') {
      state.stalled = true;
    } else if (ev === 'fuelOut') {
      flash(state, '燃油耗尽！滑翔找跑道  FUEL EMPTY — GLIDE', '#ff5a4e', 3);
      if (audio) audio.warningBeep();
    } else if (ev === 'landed') {
      const p = state.plane;
      const q = landingQuality(p);
      const points = SCORE.landingBase + Math.round(q * SCORE.landingQualityMax);
      state.score += points;
      state.lastLanding = { quality: q, points };
      p.fuel = PLANE.fuelStart;
      state.fuelOut = false;
      state.landedOnce = true;
      if (audio) audio.landingThud();
      // The win only counts on the island runway; landing back home in the
      // final mission just ends the sortie safely — fly it again.
      if (state.missionIndex === 2 && state.landedOn === 'island') {
        // Final landing: time bonus, then the win screen.
        const bonus = missionTimeBonus(2, state.missionTime);
        state.score += bonus;
        state.lastLanding.timeBonus = bonus;
        state.screen = SCREEN.WIN;
        state.screenTime = 0;
      } else {
        state.screen = SCREEN.LANDED;
        state.screenTime = 0;
      }
    } else if (ev === 'hardLanding') {
      flash(state, '重着陆！机体受损  HARD LANDING — DAMAGE', '#ff5a4e');
      if (audio) audio.landingThud();
    } else if (ev === 'crash') {
      state.plane.damage = 100;
      state.screen = SCREEN.CRASH;
      state.screenTime = 0;
      if (audio) audio.crashBang();
    }
  }
}

/** Advance mission flow each step: mission complete, brief timers, totals. */
export function tickState(state, dt, audio) {
  state.now += dt;
  state.screenTime += dt;
  if (state.screen === SCREEN.FLY) {
    state.missionTime += dt;
    state.totalTime += dt;
    // Rings all done (missions 1–2): time bonus, then the next brief.
    if (state.missionIndex < 2 && state.rings.every((r) => r.done)) {
      const bonus = missionTimeBonus(state.missionIndex, state.missionTime);
      state.score += bonus;
      state.lastLanding = null;
      state.flash = {
        text: `任务完成！时间奖励 +${bonus}  MISSION COMPLETE`,
        color: '#58d68d',
        until: state.now + 2.5,
      };
      startMission(state, state.missionIndex + 1);
    }
    // Low-fuel warning.
    if (state.plane.fuel < 18 && !state.fuelOut && Math.floor(state.now * 2) !== Math.floor((state.now - dt) * 2)) {
      if (audio) audio.warningBeep();
    }
  }
  if (state.screen === SCREEN.BRIEF && state.screenTime > 0.4) {
    // The brief waits for Enter / click; nothing automatic here.
  }
  if (state.flash && state.now > state.flash.until) state.flash = null;
}

/** Keys that act on screens (not the stick): confirm, pause, restart, mute. */
export function handleScreenKeys(state, pressed, audio) {
  if (pressed.has('mute') && audio) audio.toggleMute();
  if (state.screen === SCREEN.TITLE && pressed.has('confirm')) {
    startGame(state);
    return;
  }
  if (state.screen === SCREEN.BRIEF && pressed.has('confirm')) {
    state.screen = SCREEN.FLY;
    state.screenTime = 0;
    return;
  }
  if (state.screen === SCREEN.FLY && pressed.has('pause')) {
    state.screen = SCREEN.PAUSE;
    state.screenTime = 0;
    return;
  }
  if (state.screen === SCREEN.PAUSE && (pressed.has('pause') || pressed.has('confirm'))) {
    state.screen = SCREEN.FLY;
    state.screenTime = 0;
    return;
  }
  if (state.screen === SCREEN.LANDED && pressed.has('confirm')) {
    // Landing back home during the final mission restarts that mission;
    // any other landing advances to the next one.
    if (state.missionIndex === 2 && state.landedOn === 'home') startMission(state, 2);
    else startMission(state, state.missionIndex + 1);
    return;
  }
  if ((state.screen === SCREEN.CRASH || state.screen === SCREEN.WIN) && pressed.has('restart')) {
    startGame(state);
  }
}

export { MISSIONS, RUNWAY };
