// Keyboard and pointer input for a flight game. Held keys give pitch and throttle;
// the mouse steers too: the plane pitches toward the pointer's height and a click
// (or Space) confirms. One-shot presses (start, pause) are queued as bit flags and
// taken once by the loop, so a press between two frames is never lost or counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_FLARE = 4;

const PITCH_UP = new Set(['ArrowUp', 'KeyW']);
const PITCH_DOWN = new Set(['ArrowDown', 'KeyS']);
const THROTTLE_UP = new Set(['ArrowRight', 'KeyD']);
const THROTTLE_DOWN = new Set(['ArrowLeft', 'KeyA']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let pitchUp = false;
  let pitchDown = false;
  let throttleUp = false;
  let throttleDown = false;
  let actions = 0;
  /** Pointer height as a fraction of the canvas (0 top, 1 bottom), or null. */
  let pointerY = null;
  let pointerActive = false;

  window.addEventListener('keydown', (event) => {
    if (PITCH_UP.has(event.code)) pitchUp = true;
    else if (PITCH_DOWN.has(event.code)) pitchDown = true;
    else if (THROTTLE_UP.has(event.code)) throttleUp = true;
    else if (THROTTLE_DOWN.has(event.code)) throttleDown = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (PITCH_UP.has(event.code)) pitchUp = false;
    else if (PITCH_DOWN.has(event.code)) pitchDown = false;
    else if (THROTTLE_UP.has(event.code)) throttleUp = false;
    else if (THROTTLE_DOWN.has(event.code)) throttleDown = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    pitchUp = false;
    pitchDown = false;
    throttleUp = false;
    throttleDown = false;
    pointerActive = false;
  });
  target.addEventListener('pointermove', (event) => {
    const rect = target.getBoundingClientRect();
    pointerY = (event.clientY - rect.top) / Math.max(1, rect.height);
    pointerActive = true;
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    pointerY = (event.clientY - rect.top) / Math.max(1, rect.height);
    pointerActive = true;
    actions |= ACTION_CONFIRM | ACTION_FLARE;
  });
  target.addEventListener('pointerleave', () => {
    pointerActive = false;
  });

  return {
    /** -1 to climb, 1 to descend, 0 for level: keys first, pointer second. */
    pitch() {
      if (pitchUp && !pitchDown) return -1;
      if (pitchDown && !pitchUp) return 1;
      if (pointerActive && pointerY !== null) {
        if (pointerY < 0.42) return -1;
        if (pointerY > 0.58) return 1;
      }
      return 0;
    },
    /** -1 to ease off, 1 for more throttle, 0 to hold. */
    throttle() {
      return (throttleUp ? 1 : 0) - (throttleDown ? 1 : 0);
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
