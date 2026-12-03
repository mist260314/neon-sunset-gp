// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh race for a fixed number of steps, steered by the
// same autopilot the attract mode uses, so the frame is what a short race
// really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_FINISH } from './world.js';
import { SCREEN_ATTRACT, SCREEN_FINISH, SCREEN_PLAY } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 30;
const END_LIMIT_SECONDS = 600;

/**
 * Set `race` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it, plus the UI state that
 * scene shows (a popup, a speech line, a countdown).
 */
export function stageShot(name, race) {
  race.reset();
  if (name !== 'play' && name !== 'end') {
    // Attract mode, six seconds in: mid-drift on a city curve, sparks out.
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      race.step(STEP, 0, false, false, true);
    }
    return { screen: SCREEN_ATTRACT, ui: { popups: [], speech: '', speechT: 0, countdownText: '', countdownAlpha: 0, muted: false } };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  let events = 0;
  for (let index = 0; index < limit / STEP; index += 1) {
    events = race.step(STEP, 0, false, false, true);
    if (events & EVENT_FINISH) break;
  }
  const finished = race.state.player.finished;
  if (name === 'end' && !finished) {
    // The autopilot never finished in the limit: force the line so the end
    // scene still shows a result.
    race.state.player.finished = true;
    race.state.player.finishTime = race.state.player.raceTime;
  }
  return {
    screen: finished || name === 'end' ? SCREEN_FINISH : SCREEN_PLAY,
    ui: {
      popups: name === 'play' ? [{ text: '+100 OVERPASS!', color: '#ffd166', t: 1.4, big: true }] : [],
      speech: name === 'play' ? "LET'S GO!" : '',
      speechT: name === 'play' ? 1.4 : 0,
      countdownText: '',
      countdownAlpha: 0,
      muted: false,
    },
  };
}
