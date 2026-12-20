// Keyboard + mouse input. Keys are tracked by code so the layout never matters;
// the mouse steers gently when it has moved recently (pointer position nudges
// roll and pitch toward the pointer, like a stick).

import { clamp } from './random.js';

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    // -1..1, set from the pointer each frame while the mouse is "live"
    mouseRoll: 0,
    mousePitch: 0,
    mouseLive: false,
    // edge-triggered actions, consumed by the state machine each step
    pressed: new Set(),
  };

  const CODE_ALIASES = {
    KeyW: 'climb',
    ArrowUp: 'climb',
    KeyS: 'dive',
    ArrowDown: 'dive',
    KeyA: 'bankLeft',
    ArrowLeft: 'bankLeft',
    KeyD: 'bankRight',
    ArrowRight: 'bankRight',
    ShiftLeft: 'throttleUp',
    ShiftRight: 'throttleUp',
    ControlLeft: 'throttleDown',
    ControlRight: 'throttleDown',
    Equal: 'throttleUp',
    Minus: 'throttleDown',
    Space: 'brake',
    KeyP: 'pause',
    KeyM: 'mute',
    KeyR: 'restart',
    Enter: 'confirm',
  };

  window.addEventListener('keydown', (event) => {
    const action = CODE_ALIASES[event.code];
    if (!action) return;
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    if (!keys.has(action)) input.pressed.add(action);
    keys.add(action);
  });
  window.addEventListener('keyup', (event) => {
    const action = CODE_ALIASES[event.code];
    if (action) keys.delete(action);
  });
  window.addEventListener('blur', () => keys.clear());

  let lastMove = 0;
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    input.mouseRoll = clamp(nx, -1, 1);
    input.mousePitch = clamp(-ny, -1, 1);
    input.mouseLive = true;
    lastMove = performance.now();
  });
  // The mouse only steers for a few seconds after it moves; after that the
  // keyboard owns the stick again, so a parked pointer never fights the pilot.
  input.mouseFresh = () => input.mouseLive && performance.now() - lastMove < 4000;

  input.consumePressed = () => {
    const out = input.pressed;
    input.pressed = new Set();
    return out;
  };
  return input;
}
