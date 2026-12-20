// Sky Courier · 云霄信使 — entry point. Fixed-step loop, input merging,
// screen keys, and one render pass per animation frame. When ?shot= is set,
// the staged state renders once and never advances, for screenshots.

import { STEP, VIEW } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { drawHUD, drawScreen } from './hud.js';
import { createCamera, renderWorld, updateCamera } from './render.js';
import { applyEvents, createState, handleScreenKeys, tickState, SCREEN } from './state.js';
import { stepFlight } from './physics.js';
import { shotFromUrl, stagedState } from './shots.js';
import { buildWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const world = buildWorld();
const cam = createCamera();
const audio = createAudio();
const input = createInput(canvas);

const shot = shotFromUrl();
let state = shot ? stagedState(shot) : createState();
updateCamera(cam, state.plane);

function mergeControls() {
  const keys = input.keys;
  let pitch = 0;
  let roll = 0;
  if (keys.has('climb')) pitch += 1;
  if (keys.has('dive')) pitch -= 1;
  if (keys.has('bankLeft')) roll -= 1;
  if (keys.has('bankRight')) roll += 1;
  // The mouse nudges the stick toward the pointer when it moved recently.
  if (input.mouseFresh()) {
    roll += input.mouseRoll * 0.7;
    pitch += input.mousePitch * 0.5;
  }
  return {
    pitch: Math.max(-1, Math.min(1, pitch)),
    roll: Math.max(-1, Math.min(1, roll)),
    throttleUp: keys.has('throttleUp'),
    throttleDown: keys.has('throttleDown'),
    brake: keys.has('brake'),
  };
}

function renderFrame() {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  updateCamera(cam, state.plane);
  renderWorld(ctx, state, world, cam, state.now);
  drawHUD(ctx, state, world, cam);
  drawScreen(ctx, state, world, cam);
  document.getElementById('status').textContent =
    `Sky Courier 云霄信使 — ${state.screen}, score ${state.score}, ` +
    `altitude ${Math.max(0, Math.round(state.plane.y))} m, speed ${Math.round(state.plane.speed)} m/s`;
}

if (shot) {
  // Staged screenshot: one deterministic frame, no loop, no input.
  renderFrame();
  window.__skyCourierShot = true;
} else {
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25; // a tab that slept does not fast-forward the flight
    accumulator += dt;
    const pressed = input.consumePressed();
    if (pressed.size > 0) {
      if (pressed.has('confirm') || pressed.has('pause') || pressed.has('restart') || pressed.has('mute')) {
        audio.unlock();
      }
      handleScreenKeys(state, pressed, audio);
      if (pressed.has('restart') && (state.screen === SCREEN.CRASH || state.screen === SCREEN.WIN)) {
        // startGame ran inside handleScreenKeys; nothing more to do.
      }
    }
    while (accumulator >= STEP) {
      accumulator -= STEP;
      if (state.screen === SCREEN.FLY) {
        const ctl = mergeControls();
        const events = stepFlight(state, ctl, STEP);
        applyEvents(state, events, audio);
        tickState(state, STEP, audio);
        audio.update(state.plane.throttle, state.plane.speed, true);
      } else {
        tickState(state, STEP, audio);
        audio.update(0, 0, false);
      }
    }
    renderFrame();
  }
  requestAnimationFrame(frame);
}
