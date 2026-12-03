// Keyboard and pointer input. Held keys give a steering direction; one-shot
// presses (take over, pause, restart) are queued as bit flags and taken once
// by the loop, so a press between two frames is never lost or counted twice.
// Moving the mouse steers too, so the game plays with mouse alone.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const ACCEL = new Set(['ArrowUp', 'KeyW']);
const DRIFT = new Set(['Space', 'ShiftLeft', 'ShiftRight']);
const BRAKE = new Set(['ArrowDown', 'KeyS']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);
const MUTE = new Set(['KeyM']);

export function createInput(target) {
  let left = false;
  let right = false;
  let accel = false;
  let drift = false;
  let brake = false;
  let actions = 0;
  // Mouse steering: -1..1 from the pointer's distance from screen centre.
  let mouseSteer = 0;
  let mouseActive = false;
  let mouseSeenAt = 0;

  window.addEventListener('keydown', (event) => {
    // Any key takes the wheel in attract mode / restarts at the finish /
    // resumes when paused: the screen says "PRESS ANY KEY", so every key
    // must work, not just Enter/Space. Arrow keys used to set only the
    // steering flags, which attract mode ignores, so the car kept
    // auto-steering left/right and keys felt completely dead.
    if (!event.repeat) actions |= ACTION_CONFIRM;
    if (LEFT.has(event.code)) left = true;
    if (RIGHT.has(event.code)) right = true;
    if (ACCEL.has(event.code)) accel = true;
    if (DRIFT.has(event.code)) drift = true;
    if (BRAKE.has(event.code)) brake = true;
    if (PAUSE.has(event.code) && !event.repeat) actions |= ACTION_PAUSE;
    else if (RESTART.has(event.code) && !event.repeat) actions |= ACTION_RESTART;
    else if (MUTE.has(event.code) && !event.repeat) actions |= ACTION_MUTE;
    else if (!LEFT.has(event.code) && !RIGHT.has(event.code) && !ACCEL.has(event.code) && !DRIFT.has(event.code) && !BRAKE.has(event.code)) return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (ACCEL.has(event.code)) accel = false;
    else if (DRIFT.has(event.code)) drift = false;
    else if (BRAKE.has(event.code)) brake = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of
  // everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    accel = false;
    drift = false;
    brake = false;
    mouseSteer = 0;
  });
  target.addEventListener('pointerdown', (event) => {
    actions |= ACTION_CONFIRM;
    mouseSteer = (event.clientX / window.innerWidth) * 2 - 1;
    mouseActive = true;
    mouseSeenAt = performance.now();
  });
  target.addEventListener('pointermove', (event) => {
    if (event.buttons === 0) return;
    mouseSteer = (event.clientX / window.innerWidth) * 2 - 1;
    mouseActive = true;
    mouseSeenAt = performance.now();
  });

  return {
    /** -1 for left, 1 for right, 0 for neither or both (keys win over mouse). */
    direction() {
      if (left || right) return (right ? 1 : 0) - (left ? 1 : 0);
      if (mouseActive && performance.now() - mouseSeenAt < 2500) {
        if (mouseSteer > 0.12) return 1;
        if (mouseSteer < -0.12) return -1;
      }
      return 0;
    },
    /** Fine steering amount from the mouse, -1..1, for smooth analogue feel. */
    mouseAmount() {
      if (!mouseActive || performance.now() - mouseSeenAt > 2500) return 0;
      return Math.max(-1, Math.min(1, mouseSteer * 1.6));
    },
    driftHeld() {
      return drift;
    },
    /** Hold Up / W to accelerate. The car never moves on its own in a race. */
    accelerateHeld() {
      return accel;
    },
    brakeHeld() {
      return brake;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
