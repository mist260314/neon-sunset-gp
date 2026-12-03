// Boot and the one loop: input is read every frame, the race advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there.
//
// The game opens in attract mode: the car is already auto-driving, drifting
// and throwing sparks from the first frame, with the title as a translucent
// watermark — never a black screen with "press start". Any key or click
// takes the wheel: a short 3-2-1-GO, then the race is yours, 3 laps against
// 7 rivals on the sunset seaside circuit.
//
// ?seed=N fixes the track and the rivals. ?shot=start|play|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, RACE, STEP } from './config.js';
import { createRandom } from './random.js';
import { buildTrack } from './track.js';
import { createRace, EVENT_BUMP, EVENT_FINAL_LAP, EVENT_FINISH, EVENT_NITRO, EVENT_OVERTAKE } from './world.js';
import { buildSprites } from './sprites.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_ATTRACT, SCREEN_COUNTDOWN, SCREEN_FINISH, SCREEN_PAUSED, SCREEN_PLAY } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** Countdown seconds before the lights go out. */
const COUNTDOWN_SECONDS = 2.4;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const track = buildTrack(createRandom(seed));
const race = createRace(track, createRandom(seed + 7));
const sprites = buildSprites();
const renderer = createRenderer(canvas, sprites, track);
const audio = createAudio();

// Visible error reporting: if anything throws in the real browser, show the
// message on screen instead of silently freezing. The frame loop must never
// die from one bad draw.
let errBox = null;
function showError(err) {
  const msg = 'ERROR: ' + (err && err.message ? err.message : String(err));
  try {
    if (!errBox) {
      errBox = document.createElement('div');
      errBox.id = 'errBox';
      errBox.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99;max-width:92vw;background:#3a0a1e;color:#ffd7de;font:13px system-ui,sans-serif;padding:8px 10px;border:1px solid #ff4d6d;border-radius:8px;white-space:pre-wrap;word-break:break-word;';
      document.body.appendChild(errBox);
    }
    errBox.textContent = msg;
  } catch {
    // If even the error box fails, there is nothing left to show.
  }
  try { status.textContent = msg; } catch { /* ignore */ }
}
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('error', (e) => showError(e && e.error ? e.error : e && e.message ? new Error(e.message) : new Error('unknown error')));
}

function readBest() {
  try {
    return JSON.parse(window.localStorage.getItem(BEST_KEY) ?? 'null') || null;
  } catch {
    return null;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(value));
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const staged = stageShot(name, race);
  let painted = 0;
  function paint() {
    renderer.draw(race.state, staged.screen, staged.ui, STEP);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_ATTRACT;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let countdown = 0;
  let countdownShown = '';
  const popups = [];
  let speech = '';
  let speechT = 0;
  let muted = false;
  let newBest = false;
  let attractSteps = 0;
  // Test hook only: when set, the play screen steers itself like the
  // attract mode, so a headless check can drive a whole race.
  let testAuto = false;

  function announce(message) {
    status.textContent = message;
  }

  function pushPopup(text, color, big) {
    popups.push({ text, color, t: 1.6, big: !!big });
    if (popups.length > 3) popups.shift();
  }

  function takeWheel() {
    audio.unlock();
    race.reset();
    countdown = COUNTDOWN_SECONDS;
    countdownShown = '3';
    screen = SCREEN_COUNTDOWN;
    popups.length = 0;
    speech = '';
    speechT = 0;
    newBest = false;
    announce('Neon Sunset GP. Three, two, one, go!');
  }

  function finishRace() {
    screen = SCREEN_FINISH;
    audio.finish();
    const result = { place: race.state.position, time: race.state.player.finishTime, score: race.state.player.score };
    newBest = !best || result.score > best.score;
    if (newBest) {
      best = result;
      saveBest(best);
    }
    announce(`Finish! ${result.place} place, ${result.time.toFixed(1)} seconds, score ${result.score}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      muted = audio.toggleMute();
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_ATTRACT || screen === SCREEN_FINISH)) {
      takeWheel();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    } else if (actions & ACTION_RESTART && (screen === SCREEN_PAUSED || screen === SCREEN_FINISH)) {
      takeWheel();
    }
  }

  function step() {
    if (screen === SCREEN_ATTRACT) {
      race.step(STEP, 0, false, false, true);
      attractSteps += 1;
      // The attract race never ends: loop it back to the start line so the
      // demo runs forever.
      if (race.state.player.finished || attractSteps > 60 * 95) {
        race.reset();
        attractSteps = 0;
      }
      return;
    }
    if (screen === SCREEN_COUNTDOWN) {
      countdown -= STEP;
      const shown = countdown > 1.6 ? '3' : countdown > 0.8 ? '2' : countdown > 0 ? '1' : 'GO!';
      if (shown !== countdownShown) {
        countdownShown = shown;
        audio.countdown(shown === 'GO!');
      }
      if (countdown <= -0.5) {
        screen = SCREEN_PLAY;
        pushPopup('GO!', '#ffd166', true);
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const steer = testAuto ? 0 : input.direction() || input.mouseAmount();
    const events = race.step(STEP, steer, testAuto ? false : input.driftHeld(), input.brakeHeld(), testAuto, testAuto ? true : input.accelerateHeld());
    audio.update(race.state.player.speed / RACE.maxSpeed, race.state.player.drifting);
    if (events & EVENT_OVERTAKE) {
      pushPopup('+100 OVERPASS!', '#ffd166', true);
      speech = "LET'S GO!";
      speechT = 1.6;
      audio.overtake();
    }
    if (events & EVENT_NITRO) {
      pushPopup('NITRO BOOST!', '#35c4ff', false);
      audio.nitro();
    }
    if (events & EVENT_BUMP) {
      pushPopup('BUMP!', '#ff6b35', false);
      audio.bump();
    }
    if (events & EVENT_FINAL_LAP) {
      pushPopup('FINAL LAP!', '#ffd166', true);
      speech = 'LAST LAP — GO!';
      speechT = 1.6;
    }
    if (events & EVENT_FINISH) finishRace();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    // Clamp the frame delta to [0, MAX_FRAME]: in some embedded/webview
    // browsers the rAF timestamp and performance.now() use different origins,
    // so (now - last) can be very negative on the first frames. An unclamped
    // negative delta drove the accumulator far negative, step() never ran,
    // and the race froze (car never moves, player cannot play) for minutes
    // until the accumulator climbed back. Same root cause as the WORDGRAFT
    // title freeze.
    accumulator += Math.min(Math.max((now - last) / 1000, 0), MAX_FRAME);
    if (accumulator < 0) accumulator = 0;
    last = now;
    handleActions();
    while (accumulator >= STEP && (screen === SCREEN_ATTRACT || screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY)) {
      step();
      accumulator -= STEP;
    }
    if (screen === SCREEN_PAUSED || screen === SCREEN_FINISH) accumulator = 0;
    for (let i = popups.length - 1; i >= 0; i -= 1) {
      popups[i].t -= 1 / 60;
      if (popups[i].t <= 0) popups.splice(i, 1);
    }
    if (speechT > 0) speechT -= 1 / 60;
    const countdownText = screen === SCREEN_COUNTDOWN ? countdownShown : '';
    try {
      renderer.draw(
        race.state,
        screen,
        {
          popups,
          speech,
          speechT,
          countdownText,
          countdownAlpha: screen === SCREEN_COUNTDOWN ? 1 : 0,
          muted,
          best,
          newBest,
        },
        STEP,
      );
    } catch (err) {
      showError(err);
    }
  }

  // Leaving the tab pauses a running race rather than letting rivals run away unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A handle for headless checks: the race state, the screen and the seed.
  window.__race = {
    state: race.state,
    screen: () => screen,
    seed,
    takeWheel,
    step,
    setAuto: (value) => {
      testAuto = !!value;
    },
  };
  announce('Neon Sunset GP. The car is already racing — press any key to take the wheel.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
