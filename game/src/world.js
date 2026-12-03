// The race rules and state, with no drawing and no browser in it: the
// player's car, the seven rivals, drift charging, nitro, laps, position and
// overtakes. step() advances one fixed step and returns what happened as bit
// flags, so the caller can react without the world knowing about screens or
// sound. Nothing here allocates after createRace returns.
import { CARS, RACE, ROAD, SCORE, STEP } from './config.js';
import { findSegment } from './track.js';

export const EVENT_OVERTAKE = 1;
export const EVENT_BUMP = 2;
export const EVENT_FINISH = 4;
export const EVENT_FINAL_LAP = 8;
export const EVENT_NITRO = 16;
export const EVENT_DRIFT_STAGE = 32;

/** Drift spark stages: 0 none, 1 blue, 2 orange, 3 purple. */
export function driftStage(charge) {
  if (charge >= 3) return 3;
  if (charge >= 2) return 2;
  if (charge >= 1) return 1;
  return 0;
}

export function createRace(track, random) {
  const player = {
    z: 0,
    speed: 0,
    // Lateral position in road-half-widths: 0 is the centre, +-1 the edge.
    x: 0,
    // Steering lean for the sprite: -1 left, 1 right.
    lean: 0,
    driftCharge: 0,
    drifting: false,
    nitro: 0,
    nitroBar: 0,
    lap: 1,
    lapStart: 0,
    lapTimes: [],
    raceTime: 0,
    score: 0,
    overtakes: 0,
    finished: false,
    finishTime: 0,
    offRoad: false,
    shake: 0,
  };

  const rivals = [];
  for (let index = 1; index < CARS.length; index += 1) {
    rivals.push({
      def: CARS[index],
      // Staggered ahead of the player on the grid.
      z: 400 + index * 260,
      speed: 0,
      x: -0.6 + (index % 3) * 0.6,
      wander: random() * Math.PI * 2,
      pace: CARS[index].pace,
      passed: false,
    });
  }

  const state = { player, rivals, track, position: RACE.totalCars, countdown: 0 };

  function reset() {
    player.z = 0;
    player.speed = 0;
    player.x = 0;
    player.lean = 0;
    player.driftCharge = 0;
    player.drifting = false;
    player.nitro = 0;
    player.nitroBar = 0;
    player.lap = 1;
    player.lapStart = 0;
    player.lapTimes = [];
    player.raceTime = 0;
    player.score = 0;
    player.overtakes = 0;
    player.finished = false;
    player.finishTime = 0;
    player.offRoad = false;
    player.shake = 0;
    for (let index = 0; index < rivals.length; index += 1) {
      const rival = rivals[index];
      rival.z = 400 + (index + 1) * 260;
      rival.speed = 0;
      rival.x = -0.6 + ((index + 1) % 3) * 0.6;
      rival.passed = false;
    }
    state.position = RACE.totalCars;
    state.countdown = 0;
  }

  function speedPercent() {
    return player.speed / RACE.maxSpeed;
  }

  function updateRivals(dt) {
    for (const rival of rivals) {
      // Rubber band: a rival far behind runs a touch quicker, one far ahead
      // eases off, so the field stays close for the whole race — but never
      // quicker than the player's own top speed, so a good drive can win.
      const gap = player.z - rival.z;
      let pace = rival.pace;
      if (gap > 6000) pace += 0.02;
      else if (gap < -6000) pace -= 0.02;
      pace = Math.max(0.86, Math.min(0.965, pace));
      const target = RACE.maxSpeed * pace;
      const accel = RACE.maxSpeed / 3.2;
      rival.speed += (target - rival.speed) * Math.min(1, dt * 1.4);
      if (rival.speed < 0) rival.speed = 0;
      if (rival.speed > RACE.maxSpeed) rival.speed = RACE.maxSpeed;
      rival.z += rival.speed * dt;
      // Gentle weave across the road, each rival on its own phase.
      rival.wander += dt * 0.6;
      const segment = findSegment(track, rival.z);
      const curvePush = -segment.curve * 0.12;
      rival.x += (Math.sin(rival.wander) * 0.55 + curvePush - rival.x) * Math.min(1, dt * 0.8);
      rival.x = Math.max(-0.85, Math.min(0.85, rival.x));
      void accel;
    }
  }

  function rank() {
    let place = 1;
    for (const rival of rivals) {
      if (rival.z > player.z) place += 1;
    }
    return place;
  }

  /**
   * One fixed step. `steer` is -1, 0 or 1, `driftHeld` charges a drift,
   * `brakeHeld` brakes, `accelHeld` is the gas pedal (Up / W). `auto` drives
   * like the attract-mode autopilot when set. In a race the car only moves
   * while the gas is held (or nitro is firing); releasing the gas coasts it
   * to a stop. Returns event flags.
   */
  function step(dt, steer, driftHeld, brakeHeld, auto, accelHeld) {
    let events = 0;
    if (player.finished) return events;

    const segment = findSegment(track, player.z + ROAD.playerZ);
    const percent = speedPercent();

    // --- steering and drift ---
    let steerPower = steer;
    if (auto) {
      steerPower = autopilotSteer();
      driftHeld = autopilotDrift(segment);
    }
    const wasDrifting = player.drifting;
    // Once a drift has started, a flicker of the steering back through
    // centre does not break it: the charge keeps building while the button
    // is held, which is what makes the drift feel fair.
    player.drifting = driftHeld && (Math.abs(steerPower) > 0 || wasDrifting) && percent > 0.25;
    if (player.drifting) {
      const before = driftStage(player.driftCharge);
      player.driftCharge += RACE.driftChargeRate * dt;
      if (player.driftCharge > 3.2) player.driftCharge = 3.2;
      const after = driftStage(player.driftCharge);
      if (after > before) events |= EVENT_DRIFT_STAGE;
      player.score += SCORE.driftPerSecond * dt;
    } else if (wasDrifting) {
      // Letting go of a charged drift fires the nitro.
      const stage = driftStage(player.driftCharge);
      if (stage >= 1) {
        player.nitro = stage * RACE.nitroPerStage;
        player.nitroBar = Math.max(player.nitroBar, stage / 3);
        events |= EVENT_NITRO;
      }
      player.driftCharge = 0;
    }

    // --- speed ---
    // Manual gas: in a race the car only accelerates while the gas pedal is
    // held (Up / W) or nitro is firing; the autopilot (attract mode) always
    // has its foot down. Releasing the gas coasts the car to a stop.
    const nitroOn = player.nitro > 0;
    if (nitroOn) player.nitro -= dt;
    let top = RACE.maxSpeed * (nitroOn ? RACE.nitroBoost : 1);
    if (player.drifting) top *= RACE.driftSpeedTrim;
    const accel = RACE.maxSpeed / 2.6;
    if (brakeHeld) player.speed -= RACE.maxSpeed / 1.4 * dt;
    else if (auto || accelHeld || nitroOn) player.speed += accel * dt;
    else player.speed -= RACE.maxSpeed / 3.5 * dt;
    if (player.offRoad) top = Math.min(top, RACE.offRoadMax);
    if (player.speed > top) player.speed = top;
    if (player.speed < 0) player.speed = 0;

    // --- lateral movement: steering plus the curve throwing the car out ---
    const steerRate = RACE.steerRate * (player.drifting ? RACE.driftSteer : 1);
    player.x += steerPower * steerRate * percent * dt;
    player.x -= percent * segment.curve * RACE.centrifugal * dt;
    // A forgiving arcade edge: the car slides along the verge instead of
    // stopping dead, but the verge itself is slow.
    if (player.x < -1.25) player.x = -1.25;
    if (player.x > 1.25) player.x = 1.25;
    player.offRoad = Math.abs(player.x) > 1;
    player.lean += (steerPower - player.lean) * Math.min(1, dt * 8);

    player.z += player.speed * dt;
    player.raceTime += dt;
    if (player.shake > 0) player.shake = Math.max(0, player.shake - dt * 3);

    // --- rivals and position ---
    const beforePlace = state.position;
    updateRivals(dt);
    state.position = rank();
    if (state.position < beforePlace) {
      const gained = beforePlace - state.position;
      player.overtakes += gained;
      player.score += SCORE.overtake * gained;
      events |= EVENT_OVERTAKE;
    }

    // --- bumps: clipping a rival scrubs speed and throws sparks ---
    for (const rival of rivals) {
      const dz = rival.z - player.z;
      if (dz > -220 && dz < 220 && Math.abs(rival.x - player.x) < 0.32) {
        if (player.speed > rival.speed) {
          player.speed *= RACE.bumpSlow;
          player.z -= 60;
          player.shake = 0.5;
          // Shove sideways, away from the rival, so the next step is a
          // pass instead of another bump.
          player.x += player.x < rival.x ? -0.18 : 0.18;
          if (player.x < -1.25) player.x = -1.25;
          if (player.x > 1.25) player.x = 1.25;
          events |= EVENT_BUMP;
        }
      }
    }

    // --- laps and the finish ---
    const lap = Math.floor(player.z / track.trackLength) + 1;
    if (lap !== player.lap) {
      if (lap === RACE.laps) events |= EVENT_FINAL_LAP;
      if (lap > RACE.laps) {
        player.finished = true;
        player.finishTime = player.raceTime;
        if (state.position === 1) player.score += SCORE.winBonus;
        events |= EVENT_FINISH;
      } else {
        player.lapTimes.push(player.raceTime - player.lapStart);
        player.lapStart = player.raceTime;
        player.lap = lap;
      }
    }

    return events;
  }

  /**
   * Where the autopilot wants to steer, as a smooth -1..1 amount: a
   * feedforward term that cancels the curve's outward push (a curve of 5
   * needs about 0.38 of full lock to hold the line) plus a pull back to the
   * centre, so the wheel eases instead of slamming lock to lock.
   */
  function autopilotSteer() {
    const look = findSegment(track, player.z + ROAD.playerZ + ROAD.segmentLength * 12);
    const now = findSegment(track, player.z + ROAD.playerZ);
    const curve = (look.curve + now.curve) / 2;
    let target = curve * 0.1 - player.x * 1.5;
    // Overtaking: when a rival sits right ahead, swing to the clear side
    // instead of ramming it.
    for (const rival of rivals) {
      const dz = rival.z - player.z;
      if (dz > 0 && dz < 900 && Math.abs(rival.x - player.x) < 0.45) {
        target += player.x < rival.x ? -0.7 : 0.7;
        break;
      }
    }
    return Math.max(-1, Math.min(1, target));
  }

  /** The autopilot drifts through strong curves, like a show-off — but it
   * lets go once the charge is high, so the drift pays off as nitro. */
  function autopilotDrift(segment) {
    return Math.abs(segment.curve) >= 2 && speedPercent() > 0.4 && player.driftCharge < 2.2;
  }

  reset();
  return { state, reset, step, rank };
}
