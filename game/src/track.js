// The track: a ring of segments the renderer projects in pseudo-3D.
// Building it is pure data — no drawing and no browser in here — so the
// race logic can be tested headlessly. One lap is three zones back to back:
// a neon city viaduct, a glowing tunnel of arches, then a sunset seaside
// bridge, and the start/finish gantry closes the ring.
//
// Segment accounting is exact: the pieces below add up to
// SEGMENTS_PER_LAP, and their height changes cancel out, so the ring
// closes level at the start line.
import { ROAD, ZONES } from './config.js';

/** How many segments one lap holds. At full speed a lap takes ~25 seconds. */
export const SEGMENTS_PER_LAP = 1200;

/** Sprite kinds the renderer draws beside the road. */
export const SPRITE_PALM = 'palm';
export const SPRITE_NEON_POLE = 'pole';
export const SPRITE_BILLBOARD = 'billboard';
export const SPRITE_CHERRY = 'cherry';
export const SPRITE_ARCH = 'arch';
export const SPRITE_GANTRY = 'gantry';
export const SPRITE_BUOY = 'buoy';

function easeIn(a, b, t) {
  return a + (b - a) * t * t;
}
function easeInOut(a, b, t) {
  return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
}

export function zoneOf(fraction) {
  for (const zone of ZONES) {
    if (fraction >= zone.from && fraction < zone.to) return zone.name;
  }
  return 'seaside';
}

/** A segment's world-space anchor points, filled in as the track is built. */
function makeSegment(index) {
  return {
    index,
    curve: 0,
    // World y of the road surface at each end (elevation).
    y1: 0,
    y2: 0,
    zone: 'city',
    // Roadside sprites: { kind, offset } where offset is in road-half-widths.
    sprites: [],
    // Rival cars standing on this segment, filled in by the race.
    cars: [],
    // Projected points, filled in every frame by the renderer.
    p1: { world: { x: 0, y: 0, z: 0 }, camera: { x: 0, y: 0, z: 0 }, screen: { x: 0, y: 0, w: 0, scale: 0 } },
    p2: { world: { x: 0, y: 0, z: 0 }, camera: { x: 0, y: 0, z: 0 }, screen: { x: 0, y: 0, w: 0, scale: 0 } },
    fog: 0,
    clip: 0,
  };
}

/**
 * Build the lap. `random` is seeded, so the same seed always builds the
 * same track. Curves are laid out in balanced pairs (a left then a right of
 * the same size) so the road never spirals away from the horizon.
 */
export function buildTrack(random) {
  const segments = [];
  for (let index = 0; index < SEGMENTS_PER_LAP; index += 1) {
    segments.push(makeSegment(index));
  }

  let cursor = 0;
  let lastY = 0;
  function addRoad(length, curve, height) {
    const enter = Math.floor(length / 3);
    const hold = Math.floor(length / 3);
    const leave = length - enter - hold;
    const startY = lastY;
    const endY = startY + height * ROAD.segmentLength;
    for (let n = 0; n < enter; n += 1) {
      const seg = segments[cursor];
      seg.curve = easeIn(0, curve, n / enter);
      seg.y1 = startY + easeInOut(0, height, n / length) * ROAD.segmentLength;
      seg.y2 = startY + easeInOut(0, height, (n + 1) / length) * ROAD.segmentLength;
      cursor += 1;
    }
    for (let n = 0; n < hold; n += 1) {
      const seg = segments[cursor];
      seg.curve = curve;
      seg.y1 = startY + easeInOut(0, height, (enter + n) / length) * ROAD.segmentLength;
      seg.y2 = startY + easeInOut(0, height, (enter + n + 1) / length) * ROAD.segmentLength;
      cursor += 1;
    }
    for (let n = 0; n < leave; n += 1) {
      const seg = segments[cursor];
      seg.curve = easeInOut(curve, 0, n / leave);
      seg.y1 = startY + easeInOut(0, height, (enter + hold + n) / length) * ROAD.segmentLength;
      seg.y2 = startY + easeInOut(0, height, (enter + hold + n + 1) / length) * ROAD.segmentLength;
      cursor += 1;
    }
    lastY = endY;
  }
  function addStraight(length) {
    addRoad(length, 0, 0);
  }
  function addCurve(length, curve, height) {
    addRoad(length, curve, height || 0);
  }
  function addHill(length, height) {
    addRoad(length, 0, height);
  }
  function addSCurves() {
    addRoad(30, -2, 0);
    addRoad(30, 4, 0);
    addRoad(30, 2, 0);
    addRoad(30, -4, 0);
    addRoad(30, 2, 0);
  }

  // --- Zone 1: neon city viaduct, segments 0-407 (408) ---
  addStraight(60);
  addSCurves(); // 150
  addCurve(60, 3, 10);
  addCurve(60, -3, -10);
  addHill(48, 10);
  addCurve(30, -4, 0);
  // --- Zone 2: glowing tunnel of arches, segments 408-803 (396) ---
  addStraight(60);
  addCurve(60, 2, 0);
  addCurve(60, -2, 20);
  addCurve(60, 5, -10);
  addCurve(60, -5, 10);
  addHill(36, -20);
  addStraight(60);
  // --- Zone 3: sunset seaside bridge, segments 804-1199 (396) ---
  addCurve(60, -3, 0);
  addHill(60, 20);
  addCurve(60, 3, -20);
  addCurve(60, -4, 0);
  addCurve(60, 4, -10);
  addStraight(60);
  addHill(36, 0);

  // The layout above must land exactly on SEGMENTS_PER_LAP with level ground.
  if (cursor !== SEGMENTS_PER_LAP) throw new Error(`track layout is ${cursor} segments, expected ${SEGMENTS_PER_LAP}`);
  if (lastY !== 0) throw new Error(`track does not close level: end height ${lastY}`);

  // World z and zone for every segment.
  let z = 0;
  for (const seg of segments) {
    seg.p1.world.z = z;
    seg.p2.world.z = z + ROAD.segmentLength;
    seg.zone = zoneOf(seg.index / SEGMENTS_PER_LAP);
    z += ROAD.segmentLength;
  }

  // Roadside dressing, seeded so it is identical every run.
  for (const seg of segments) {
    const roll = random();
    const side = random() < 0.5 ? -1 : 1;
    if (seg.index === 0) {
      seg.sprites.push({ kind: SPRITE_GANTRY, offset: 0 });
      continue;
    }
    if (seg.index % 20 === 0 && seg.zone === 'tunnel') {
      seg.sprites.push({ kind: SPRITE_ARCH, offset: 0 });
      continue;
    }
    if (seg.index % 12 === 0) {
      const kind =
        seg.zone === 'city'
          ? pick(random, [SPRITE_NEON_POLE, SPRITE_BILLBOARD, SPRITE_NEON_POLE])
          : seg.zone === 'tunnel'
            ? SPRITE_NEON_POLE
            : pick(random, [SPRITE_PALM, SPRITE_CHERRY, SPRITE_BUOY]);
      seg.sprites.push({ kind, offset: side * (1.6 + random() * 1.4) });
    } else if (roll < 0.12) {
      seg.sprites.push({
        kind: seg.zone === 'seaside' ? SPRITE_PALM : SPRITE_NEON_POLE,
        offset: side * (1.6 + random() * 1.6),
      });
    }
  }

  return { segments, trackLength: SEGMENTS_PER_LAP * ROAD.segmentLength };
}

function pick(random, list) {
  return list[Math.floor(random() * list.length)];
}

/** The segment under a distance along the track, wrapping around the ring. */
export function findSegment(track, z) {
  const wrapped = ((z % track.trackLength) + track.trackLength) % track.trackLength;
  return track.segments[Math.floor(wrapped / ROAD.segmentLength) % SEGMENTS_PER_LAP];
}
