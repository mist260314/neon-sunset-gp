// Drawing only: the race state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin
// filled with the backdrop colour. Every sprite was painted once at boot;
// a frame is drawImage and fillRect only — no gradients, no shadowBlur.
// The road is a classic pseudo-3D projection: each segment is projected
// from world space, drawn back to front, and clipped by the nearest hill.
import { FIELD, FONT, PALETTE, RACE, ROAD } from './config.js';
import { findSegment, SPRITE_ARCH, SPRITE_GANTRY } from './track.js';
import { driftStage } from './world.js';

export const SCREEN_ATTRACT = 'attract';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_FINISH = 'finish';

/** World widths of the roadside sprites, in the same units as roadWidth. */
const SPRITE_WORLD_WIDTH = {
  palm: 320,
  pole: 130,
  billboard: 950,
  billboard2: 950,
  cherry: 340,
  arch: 5400,
  gantry: 5400,
  buoy: 220,
};
const SPRITE_KEY = {
  palm: 'palm',
  pole: 'pole',
  billboard: 'billboard',
  cherry: 'cherry',
  arch: 'arch',
  gantry: 'gantry',
  buoy: 'buoy',
};
const RIVAL_WORLD_WIDTH = 520;

function ordinal(place) {
  if (place === 1) return '1st';
  if (place === 2) return '2nd';
  if (place === 3) return '3rd';
  return `${place}th`;
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.-';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${String(minutes).padStart(2, '0')}:${rest.toFixed(1).padStart(4, '0')}`;
}

export function createRenderer(canvas, sprites, track) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, width: FIELD.width, height: FIELD.height };
  const fonts = new Map();
  const particles = [];
  for (let i = 0; i < 160; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 3, color: '#fff', kind: 0, rot: 0, vr: 0 });
  }
  let skyShift = 0;
  let confettiCount = 0;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
    view.width = width;
    view.height = height;
  }

  function font(size, bold) {
    const key = `${bold ? 'b' : ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? 'bold ' : ''}${size}px ${FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, bold) {
    ctx.font = font(size, bold);
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  /** Big display text with a dark outline, so it reads over the bright sky and road. */
  function textOutlined(value, x, y, size, color, align, bold) {
    ctx.font = font(size, bold);
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = Math.max(3, size / 7);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(10,6,28,0.92)';
    ctx.strokeText(value, x, y);
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  }

  function polygon(x1, y1, x2, y2, x3, y3, x4, y4, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.lineTo(x4, y4);
    ctx.closePath();
    ctx.fill();
  }

  function project(p, cameraX, cameraY, cameraZ) {
    p.camera.x = p.world.x - cameraX;
    p.camera.y = p.world.y - cameraY;
    p.camera.z = p.world.z - cameraZ;
    p.screen.scale = ROAD.cameraDepth / p.camera.z;
    p.screen.x = Math.round(FIELD.width / 2 + p.screen.scale * p.camera.x * (FIELD.width / 2));
    p.screen.y = Math.round(FIELD.height / 2 - p.screen.scale * p.camera.y * (FIELD.height / 2));
    p.screen.w = Math.round(p.screen.scale * ROAD.roadWidth * (FIELD.width / 2));
  }

  function spawnParticle(x, y, vx, vy, life, size, color, kind) {
    for (const p of particles) {
      if (p.active) continue;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = vx;
      p.vy = vy;
      p.life = life;
      p.max = life;
      p.size = size;
      p.color = color;
      p.kind = kind;
      p.rot = 0;
      p.vr = 0;
      return p;
    }
    return null;
  }

  /** One piece of finish-line confetti, placed by a deterministic counter so the same shot paints the same fall. */
  function spawnConfetti() {
    let active = 0;
    for (const p of particles) if (p.active && p.kind === 3) active += 1;
    if (active >= 60) return;
    const index = confettiCount;
    confettiCount += 1;
    const p = spawnParticle(
      ((index * 0.6180339887) % 1) * FIELD.width,
      -12,
      ((index * 0.3819660113) % 1) * 60 - 30,
      55 + (index % 5) * 18,
      3.2,
      5 + (index % 3) * 2,
      PALETTE.confetti[index % PALETTE.confetti.length],
      3,
    );
    if (p) {
      p.vr = ((index % 7) - 3) * 2.4;
      p.rot = index * 0.7;
    }
  }

  function spawnSparks(x, y, stage) {
    const colors = ['#35c4ff', '#ff9a3c', '#c26bff'];
    const color = colors[Math.max(0, stage - 1)] || colors[0];
    // Hot core sparks, plus long streaks thrown backwards.
    for (let i = 0; i < 5; i += 1) {
      spawnParticle(
        x + (Math.random() - 0.5) * 60,
        y + (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 260 - 60,
        -40 - Math.random() * 120,
        0.35 + Math.random() * 0.3,
        2 + Math.random() * 3,
        color,
        1,
      );
    }
    for (let i = 0; i < 2; i += 1) {
      spawnParticle(
        x + (Math.random() - 0.5) * 40,
        y + (Math.random() - 0.5) * 8,
        -160 - Math.random() * 240,
        -20 - Math.random() * 60,
        0.25 + Math.random() * 0.2,
        3 + Math.random() * 3,
        i === 0 ? '#ffffff' : color,
        2,
      );
    }
    if (Math.random() < 0.4) {
      spawnParticle(x + (Math.random() - 0.5) * 80, y - 6, (Math.random() - 0.5) * 40, -30 - Math.random() * 40, 0.7, 14 + Math.random() * 10, 'rgba(245,240,230,0.35)', 0);
    }
  }

  function updateParticles(dt) {
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 0) {
        p.size += 26 * dt;
        p.vy -= 12 * dt;
      } else if (p.kind === 1) {
        p.vy += 260 * dt;
      } else if (p.kind === 2) {
        p.vy += 120 * dt;
      } else {
        // Confetti: gentle gravity, a flutter, a slow tumble.
        p.vy += 26 * dt;
        p.vx += Math.sin(p.life * 8) * 22 * dt;
        p.rot += p.vr * dt;
      }
    }
  }

  function drawParticles() {
    for (const p of particles) {
      if (!p.active) continue;
      const alpha = Math.max(0, p.life / p.max);
      if (p.kind === 1) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      } else if (p.kind === 2) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size / 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      } else if (p.kind === 3) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
        ctx.globalAlpha = 1;
      } else {
        ctx.globalAlpha = alpha * 0.5;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }

  /** The sky for the player's current zone, sliding sideways with the road's curve. */
  function drawSky(zone, curveTotal) {
    skyShift += curveTotal * 0.02;
    const sky = sprites.sky[zone];
    const skyH = 400;
    const sw = 1280;
    let sx = ((skyShift % sw) + sw) % sw;
    ctx.drawImage(sky, sx, 0, sw - sx, 420, 0, 0, FIELD.width * ((sw - sx) / sw), skyH);
    if (sx > 0) {
      ctx.drawImage(sky, 0, 0, sx, 420, FIELD.width * ((sw - sx) / sw), 0, FIELD.width * (sx / sw), skyH);
    }
    // The sea / city floor below the skyline, down to the horizon.
    ctx.fillStyle = zone === 'seaside' ? '#1c2a4a' : zone === 'city' ? '#1a1030' : '#120a24';
    ctx.fillRect(0, skyH, FIELD.width, FIELD.height - skyH);
    if (zone === 'seaside') {
      // Sunlight shimmering on the water, under where the sun sits on screen.
      const sunX = 880;
      const sunScreenX = sunX >= sx ? sunX - sx : sunX - sx + sw;
      for (let i = 0; i < 6; i += 1) {
        const w = 130 - i * 16;
        ctx.fillStyle = `rgba(255,209,102,${(0.14 - i * 0.018).toFixed(3)})`;
        ctx.fillRect(sunScreenX - w / 2, skyH + i * 52, w, 52);
      }
    } else if (zone === 'city') {
      // City glow hugging the horizon.
      ctx.fillStyle = 'rgba(255,46,136,0.15)';
      ctx.fillRect(0, skyH - 16, FIELD.width, 16);
    }
  }

  function drawSegment(segment, playerX) {
    const p1 = segment.p1.screen;
    const p2 = segment.p2.screen;
    const colors = PALETTE.road[segment.zone];
    const light = Math.floor(segment.index / ROAD.rumbleLength) % 2 === 0;
    const y1 = p1.y;
    const y2 = p2.y;
    if (y1 <= y2) return;
    // Ground on both sides of the road.
    ctx.fillStyle = light ? colors.groundLight : colors.groundDark;
    ctx.fillRect(0, y2, FIELD.width, y1 - y2);
    // Rumble strips, then the road itself.
    polygon(p1.x - p1.w * 1.22, y1, p1.x + p1.w * 1.22, y1, p2.x + p2.w * 1.22, y2, p2.x - p2.w * 1.22, y2, light ? colors.rumbleLight : colors.rumbleDark);
    polygon(p1.x - p1.w, y1, p1.x + p1.w, y1, p2.x + p2.w, y2, p2.x - p2.w, y2, light ? colors.light : colors.dark);
    // Start/finish chequer on segment 0.
    if (segment.index === 0) {
      const cols = 10;
      for (let i = 0; i < cols; i += 1) {
        const t0 = i / cols;
        const t1 = (i + 1) / cols;
        polygon(
          p1.x - p1.w + 2 * p1.w * t0, y1,
          p1.x - p1.w + 2 * p1.w * t1, y1,
          p2.x - p2.w + 2 * p2.w * t1, y2,
          p2.x - p2.w + 2 * p2.w * t0, y2,
          i % 2 === 0 ? '#f5f0e6' : '#14101f',
        );
      }
    }
    // Lane markers.
    if (light) {
      for (let lane = 1; lane < ROAD.lanes; lane += 1) {
        const laneW1 = (p1.w * 2 * lane) / ROAD.lanes;
        const laneW2 = (p2.w * 2 * lane) / ROAD.lanes;
        const lx1 = p1.x - p1.w + laneW1;
        const lx2 = p2.x - p2.w + laneW2;
        polygon(lx1 - p1.w * 0.015, y1, lx1 + p1.w * 0.015, y1, lx2 + p2.w * 0.015, y2, lx2 - p2.w * 0.015, y2, colors.lane);
      }
    }
    // Fog: a translucent band over this slice of road, thicker far away.
    if (segment.fog > 0.01) {
      ctx.fillStyle = `${PALETTE.fog[segment.zone]}${segment.fog.toFixed(3)})`;
      ctx.fillRect(0, y2, FIELD.width, y1 - y2);
    }
    void playerX;
  }

  function drawSpriteOnSegment(segment, sprite, offset, worldWidth) {
    const scale = segment.p1.screen.scale;
    const destW = scale * worldWidth * (FIELD.width / 2);
    if (destW < 2) return;
    const destH = destW * (sprite.height / sprite.width);
    const destX = segment.p1.screen.x + scale * offset * ROAD.roadWidth * (FIELD.width / 2) - destW / 2;
    const destY = segment.p1.screen.y - destH;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, FIELD.width, segment.clip);
    ctx.clip();
    ctx.drawImage(sprite, destX, destY, destW, destH);
    ctx.restore();
  }

  function drawRoad(state) {
    const player = state.player;
    // player.z grows past one lap (the race is 3 laps), but every
    // segment's world.z lives in [0, trackLength): the camera must use
    // the lap-wrapped position, or from lap 2 on every segment projects
    // behind the camera plane (p1.camera.z <= cameraDepth), the whole
    // road is skipped — and every rival standing on it is never
    // collected — so the screen shows no road and no rivals at all.
    const position = ((player.z % track.trackLength) + track.trackLength) % track.trackLength;
    const baseSegment = findSegment(track, position);
    const basePercent = ((position % ROAD.segmentLength) + ROAD.segmentLength) % ROAD.segmentLength / ROAD.segmentLength;
    const playerSegment = findSegment(track, position + ROAD.playerZ);
    const playerPercent = ((position + ROAD.playerZ) % ROAD.segmentLength + ROAD.segmentLength) % ROAD.segmentLength / ROAD.segmentLength;
    const playerY = playerSegment.p1.world.y + (playerSegment.p2.world.y - playerSegment.p1.world.y) * playerPercent;

    drawSky(playerSegment.zone, baseSegment.curve);

    let maxY = FIELD.height;
    let x = 0;
    let dx = -(baseSegment.curve * basePercent);
    let curveTotal = 0;
    const visibleCars = [];

    for (let n = 0; n < ROAD.drawDistance; n += 1) {
      const segment = track.segments[(baseSegment.index + n) % track.segments.length];
      const looped = segment.index < baseSegment.index;
      const zOffset = looped ? track.trackLength : 0;
      segment.fog = Math.pow(n / ROAD.drawDistance, 2) * 0.85;
      segment.clip = maxY;
      const cameraZ = position - zOffset;
      project(segment.p1, player.x * ROAD.roadWidth - x, playerY + ROAD.cameraHeight, cameraZ);
      project(segment.p2, player.x * ROAD.roadWidth - x - dx, playerY + ROAD.cameraHeight, cameraZ);
      x += dx;
      dx += segment.curve;
      curveTotal += segment.curve;
      if (segment.p1.camera.z <= ROAD.cameraDepth) continue;
      if (segment.p2.screen.y >= segment.p1.screen.y) continue;
      if (segment.p2.screen.y >= maxY) continue;
      drawSegment(segment, player.x);
      // Roadside sprites, far ones first within the segment.
      for (const sprite of segment.sprites) {
        const key = SPRITE_KEY[sprite.kind];
        if (!key) continue;
        const image = sprites.roadside[key === 'billboard' && segment.index % 24 === 0 ? 'billboard2' : key];
        drawSpriteOnSegment(segment, image, sprite.offset, SPRITE_WORLD_WIDTH[key]);
      }
      // Rivals standing on this segment are collected to draw far-to-near.
      for (const rival of state.rivals) {
        const rivalSegment = Math.floor((((rival.z % track.trackLength) + track.trackLength) % track.trackLength) / ROAD.segmentLength);
        if (rivalSegment === segment.index) {
          visibleCars.push({ rival, segment });
        }
      }
      maxY = segment.p1.screen.y;
    }

    // Rivals, farthest first so nearer cars overlap them.
    visibleCars.sort((a, b) => b.segment.p1.camera.z - a.segment.p1.camera.z);
    for (const { rival, segment } of visibleCars) {
      const scale = segment.p1.screen.scale;
      const destW = scale * RIVAL_WORLD_WIDTH * (FIELD.width / 2);
      if (destW < 3) continue;
      const image = sprites.rivals[rival.def.name];
      const destH = destW * (image.height / image.width);
      const destX = segment.p1.screen.x + scale * rival.x * ROAD.roadWidth * (FIELD.width / 2) - destW / 2;
      const destY = segment.p1.screen.y - destH;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, FIELD.width, segment.clip);
      ctx.clip();
      ctx.drawImage(image, destX, destY, destW, destH);
      // Neon underglow in the rival's own colour.
      const glowImg = sprites.glow[rival.def.color];
      if (glowImg) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.55;
        ctx.drawImage(glowImg, destX - destW * 0.12, destY + destH - 10, destW * 1.24, Math.max(10, destH * 0.24));
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
      // Name plate above near rivals, so the pack reads as named racers.
      if (destW > 70) {
        const nameSize = Math.max(13, Math.min(20, destW * 0.045));
        ctx.font = font(nameSize, true);
        const tw = ctx.measureText(rival.def.name).width;
        const px = destX + destW / 2 - tw / 2 - 8;
        const py = destY - nameSize - 14;
        ctx.fillStyle = 'rgba(10,6,28,0.8)';
        rrPanel(px, py, tw + 16, nameSize + 10, 6);
        ctx.fillStyle = rival.def.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(rival.def.name, destX + destW / 2, py + nameSize + 2);
      }
      ctx.restore();
    }
    void curveTotal;
  }

  function drawPlayerCar(state) {
    const player = state.player;
    const percent = player.speed / RACE.maxSpeed;
    const carSet = sprites.playerCar;
    let image = carSet.straight;
    if (player.drifting) image = carSet.drift;
    else if (player.lean < -0.25) image = carSet.left;
    else if (player.lean > 0.25) image = carSet.right;
    const w = 380 + percent * 40;
    const h = w * (image.height / image.width);
    const bounce = player.offRoad ? (Math.random() - 0.5) * 7 : Math.sin(performance.now() / 90) * 1.2 * percent;
    const cx = FIELD.width / 2 + player.lean * 26;
    const cy = FIELD.height - 26 + bounce;
    // Neon underglow: pink by default, the drift-stage colour while charging, cyan on nitro.
    const stage = driftStage(player.driftCharge);
    const glowColor = player.nitro > 0 ? '#35c4ff' : stage === 3 ? '#c26bff' : stage === 2 ? '#ff9a3c' : stage === 1 ? '#35c4ff' : '#ff2e88';
    const glowImg = sprites.glow[glowColor];
    if (glowImg) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = player.nitro > 0 ? 0.9 : 0.75;
      ctx.drawImage(glowImg, cx - w * 0.62, cy - 26, w * 1.24, 64);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(player.lean * 0.05 + (player.drifting ? player.lean * 0.06 : 0));
    ctx.drawImage(image, -w / 2, -h, w, h);
    ctx.restore();
    // Drift sparks at the rear wheels; nitro flames behind the car.
    if (player.drifting && stage >= 1) {
      spawnSparks(cx - w * 0.32, cy - 8, stage);
      spawnSparks(cx + w * 0.32, cy - 8, stage);
    }
    if (player.nitro > 0) {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 2; i += 1) {
        const fx = cx + (i === 0 ? -w * 0.22 : w * 0.22);
        const len = 34 + Math.random() * 46;
        const grad = ctx.createLinearGradient(0, cy - 6, 0, cy + len);
        grad.addColorStop(0, 'rgba(120,220,255,0.95)');
        grad.addColorStop(0.5, 'rgba(53,196,255,0.7)');
        grad.addColorStop(1, 'rgba(53,196,255,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(fx - 13, cy - 6);
        ctx.lineTo(fx + 13, cy - 6);
        ctx.lineTo(fx, cy + len);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  function drawSpeedLines(state) {
    const player = state.player;
    const percent = player.speed / RACE.maxSpeed;
    if (percent < 0.8 && player.nitro <= 0) return;
    const count = player.nitro > 0 ? 16 : 8;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < count; i += 1) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const y = Math.random() * FIELD.height;
      const len = 60 + Math.random() * 160 * percent;
      const x = side < 0 ? Math.random() * 160 : FIELD.width - Math.random() * 160;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + side * len, y + (Math.random() - 0.5) * 20);
      ctx.stroke();
    }
  }

  /**
   * Rear-view mirror: the chase camera never shows rivals behind the
   * player, so when the player leads the 3D view can look empty. The
   * mirror shows the three nearest rivals behind as small cars (bigger
   * the closer they are) with their names, so the rear is never a blind
   * spot. Only in PLAY: the attract watermark owns the top-centre.
   */
  function drawRearMirror(state) {
    const player = state.player;
    const behind = state.rivals
      .map((rival) => ({ rival, gap: player.z - rival.z }))
      .filter((entry) => entry.gap > 0 && entry.gap < 9000)
      .sort((a, b) => a.gap - b.gap)
      .slice(0, 3);
    if (behind.length === 0) return;
    // Panel: label on top, cars in the middle, names underneath.
    const mw = 380;
    const mh = 92;
    const mx = FIELD.width / 2 - mw / 2;
    const my = 12;
    ctx.fillStyle = PALETTE.hud.panel;
    rrPanel(mx, my, mw, mh, 12);
    ctx.strokeStyle = PALETTE.hud.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    text('REAR VIEW', mx + 14, my + 16, 12, PALETTE.hud.muted, 'left', true);
    const slotW = mw / 3;
    const carBottom = my + mh - 24;
    behind.forEach((entry, index) => {
      const closeness = 1 - entry.gap / 9000; // 0 far, 1 touching
      const image = sprites.rivals[entry.rival.def.name];
      const w = 30 + closeness * 36;
      const h = w * (image.height / image.width);
      const cx = mx + slotW * (index + 0.5);
      ctx.drawImage(image, cx - w / 2, carBottom - h, w, h);
      ctx.font = font(11, true);
      ctx.fillStyle = entry.rival.def.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(entry.rival.def.name, cx, my + mh - 8);
    });
  }

  function drawHud(state, screen, ui) {
    const player = state.player;
    const percent = player.speed / RACE.maxSpeed;
    ctx.textBaseline = 'alphabetic';

    // --- top left: position, lap, progress ---
    ctx.fillStyle = PALETTE.hud.panel;
    rrPanel(16, 14, 250, 112, 12);
    ctx.strokeStyle = PALETTE.hud.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    text('POSITION', 34, 38, 13, PALETTE.hud.muted, 'left', true);
    text(ordinal(state.position), 34, 80, 52, state.position === 1 ? PALETTE.hud.gold : PALETTE.hud.text, 'left', true);
    text(`/ ${RACE.totalCars}`, 34 + ctx.measureText(ordinal(state.position)).width + 12, 80, 26, PALETTE.hud.muted, 'left', true);
    text(`LAP ${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, 34, 108, 24, PALETTE.hud.text, 'left', true);
    // Lap progress with rival dots.
    const barX = 34;
    const barY = 118;
    const barW = 214;
    ctx.fillStyle = 'rgba(245,240,230,0.18)';
    ctx.fillRect(barX, barY, barW, 6);
    const lapProgress = (player.z % track.trackLength) / track.trackLength;
    ctx.fillStyle = PALETTE.hud.gold;
    ctx.fillRect(barX, barY, barW * lapProgress, 6);
    for (const rival of state.rivals) {
      const rp = (rival.z % track.trackLength) / track.trackLength;
      ctx.fillStyle = rival.def.color;
      ctx.fillRect(barX + barW * rp - 2, barY - 2, 4, 10);
    }
    ctx.fillStyle = PALETTE.hud.text;
    ctx.beginPath();
    ctx.arc(barX + barW * lapProgress, barY + 3, 5, 0, Math.PI * 2);
    ctx.fill();

    // --- top right: race time and best lap ---
    ctx.fillStyle = PALETTE.hud.panel;
    rrPanel(FIELD.width - 266, 14, 250, 112, 12);
    text('TIME', FIELD.width - 34, 38, 13, PALETTE.hud.muted, 'right', true);
    text(formatTime(player.raceTime), FIELD.width - 34, 64, 34, PALETTE.hud.text, 'right', true);
    const bestLap = player.lapTimes.length ? Math.min(...player.lapTimes) : null;
    text(bestLap ? `BEST LAP ${formatTime(bestLap)}` : 'BEST LAP --:--.-', FIELD.width - 34, 98, 20, PALETTE.hud.muted, 'right', true);
    text(`SCORE ${player.score}`, FIELD.width - 34, 122, 20, PALETTE.hud.gold, 'right', true);

    // --- top centre: rear-view mirror (PLAY only; attract's watermark owns this spot) ---
    if (screen === SCREEN_PLAY) drawRearMirror(state);

    // --- bottom left: driver portrait and mood line ---
    const mood = ui.speechT > 0 ? 'shout' : player.drifting ? 'grit' : 'calm';
    ctx.drawImage(sprites.portrait[mood], 16, FIELD.height - 166, 150, 150);
    ctx.fillStyle = PALETTE.hud.panel;
    rrPanel(170, FIELD.height - 146, 200, 50, 10);
    text('REI', 178, FIELD.height - 128, 26, PALETTE.hud.text, 'left', true);
    text('SUNSET GP ROOKIE', 178, FIELD.height - 100, 16, PALETTE.hud.muted, 'left', true);
    if (ui.speechT > 0 && ui.speech) {
      const bubbleW = ctx.measureText(ui.speech).width + 36;
      ctx.fillStyle = 'rgba(245,240,230,0.95)';
      rrPanel(178, FIELD.height - 92, bubbleW, 40, 12);
      ctx.fillStyle = '#14101f';
      ctx.font = font(20, true);
      ctx.textAlign = 'left';
      ctx.fillText(ui.speech, 196, FIELD.height - 65);
    }

    // --- bottom right: speedometer, fully on screen, nitro bar above it ---
    const dialSize = 240;
    const dialX = FIELD.width - dialSize - 10;
    const dialY = FIELD.height - dialSize - 20;
    const dialCX = dialX + dialSize / 2;
    const dialCY = dialY + dialSize / 2;
    ctx.drawImage(sprites.dial, dialX, dialY, dialSize, dialSize);
    const needleAngle = Math.PI * 0.75 + Math.min(1.3, percent * 1.3) * Math.PI * 1.5;
    ctx.save();
    ctx.translate(dialCX, dialCY);
    ctx.rotate(needleAngle);
    ctx.strokeStyle = '#ff2e88';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(88, 0);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#14101f';
    ctx.beginPath();
    ctx.arc(dialCX, dialCY, 10, 0, Math.PI * 2);
    ctx.fill();
    const kmh = Math.round(percent * 300 * (player.nitro > 0 ? 1.15 : 1));
    text(String(kmh), dialCX, dialY + dialSize - 30, 40, PALETTE.hud.text, 'center', true);
    // Nitro bar: three stages, coloured by drift charge.
    const stage = driftStage(player.driftCharge);
    const nitroX = dialX;
    const nitroY = dialY - 22;
    for (let i = 0; i < 3; i += 1) {
      const lit = player.nitro > 0 || i < stage || (i === 0 && player.nitroBar > 0.01);
      ctx.fillStyle = lit ? (i === 0 ? PALETTE.hud.nitroBlue : i === 1 ? PALETTE.hud.nitroOrange : PALETTE.hud.nitroPurple) : 'rgba(245,240,230,0.18)';
      ctx.fillRect(nitroX + i * 82, nitroY, 76, 14);
    }
    text('NITRO', nitroX, nitroY - 8, 16, PALETTE.hud.muted, 'left', true);

    // --- centre popups ---
    let popupY = 210;
    for (const popup of ui.popups) {
      const alpha = Math.min(1, popup.t * 2);
      ctx.globalAlpha = alpha;
      const size = popup.big ? 54 : 40;
      ctx.font = font(size, true);
      const w = ctx.measureText(popup.text).width;
      ctx.fillStyle = 'rgba(10,6,28,0.6)';
      ctx.fillRect(FIELD.width / 2 - w / 2 - 18, popupY - size + 6, w + 36, size + 12);
      textOutlined(popup.text, FIELD.width / 2, popupY, size, popup.color, 'center', true);
      ctx.globalAlpha = 1;
      popupY += size + 22;
    }

    // --- countdown ---
    if (screen === SCREEN_COUNTDOWN && ui.countdownText) {
      const size = 150;
      ctx.globalAlpha = Math.min(1, ui.countdownAlpha);
      textOutlined(ui.countdownText, FIELD.width / 2, FIELD.height / 2 + 50, size, ui.countdownText === 'GO!' ? PALETTE.hud.gold : PALETTE.hud.text, 'center', true);
      ctx.globalAlpha = 1;
    }

    // --- attract watermark: the title floats, the race never stops ---
    if (screen === SCREEN_ATTRACT) {
      ctx.fillStyle = 'rgba(10,6,28,0.35)';
      rrPanel(FIELD.width / 2 - 330, 44, 660, 100, 16);
      ctx.globalAlpha = 0.92;
      textOutlined('NEON SUNSET GP', FIELD.width / 2, 92, 58, '#ffd166', 'center', true);
      ctx.globalAlpha = 0.75;
      text('SUNSET SEASIDE GRAND PRIX  •  3 LAPS  •  8 CARS', FIELD.width / 2, 128, 20, PALETTE.hud.text, 'center', true);
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(FIELD.width / 2 - 160, 138, 320, 3);
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(performance.now() / 300);
      text('AUTO DRIVE — PRESS ANY KEY OR CLICK TO TAKE THE WHEEL', FIELD.width / 2, FIELD.height - 24, 22, PALETTE.hud.text, 'center', true);
      ctx.globalAlpha = 0.75;
      text('HOLD UP / W TO ACCELERATE  •  LEFT / RIGHT TO STEER  •  SPACE TO DRIFT  •  DOWN / S TO BRAKE', FIELD.width / 2, FIELD.height - 54, 18, PALETTE.hud.text, 'center', true);
      ctx.globalAlpha = 1;
    }

    // --- paused / finish panels ---
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The sunset will wait for you.', ''], 'PRESS P TO RESUME  •  R TO RESTART', false);
    }
    if (screen === SCREEN_FINISH) {
      const lines = [
        `${ordinal(state.position)} PLACE  •  ${formatTime(player.finishTime)}`,
        `BEST LAP ${bestLap ? formatTime(bestLap) : '--:--.-'}  •  ${player.overtakes} OVERTAKES`,
        `SCORE ${player.score}`,
      ];
      if (ui.newBest) lines.push('★ NEW BEST SCORE ★');
      drawPanel(state.position === 1 ? 'YOU WIN THE SUNSET!' : 'FINISH!', lines, 'PRESS R TO RACE AGAIN', state.position === 1);
    }
    if (ui.muted) {
      text('MUTED (M)', FIELD.width - 20, 150, 18, PALETTE.hud.muted, 'right', true);
    }
  }

  function rrPanel(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
    ctx.fill();
  }

  function drawPanel(title, lines, prompt, celebrate) {
    const width = 640;
    const height = 220 + lines.length * 36;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    ctx.fillStyle = 'rgba(10,6,28,0.82)';
    rrPanel(x, y, width, height, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.hud.panelEdge;
    ctx.lineWidth = 3;
    ctx.stroke();
    if (celebrate) {
      text('★ ★ ★', FIELD.width / 2, y + 44, 30, PALETTE.hud.gold, 'center', true);
    }
    textOutlined(title, FIELD.width / 2, y + 78, 52, PALETTE.hud.gold, 'center', true);
    lines.forEach((line, index) => {
      if (line) text(line, FIELD.width / 2, y + 128 + index * 36, 24, PALETTE.hud.text, 'center', true);
    });
    text(prompt, FIELD.width / 2, y + height - 34, 20, PALETTE.hud.muted, 'center', true);
  }

  /** Paint one frame: sky, road, rivals, the player car, particles, HUD. */
  function draw(state, screen, ui, dt) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, view.width, view.height);
    const shake = state.player.shake > 0 ? state.player.shake * 6 : 0;
    const sx = shake ? (Math.random() - 0.5) * shake : 0;
    const sy = shake ? (Math.random() - 0.5) * shake : 0;
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x + sx * view.scale, view.y + sy * view.scale);
    if (screen === SCREEN_FINISH) {
      for (let i = 0; i < 2; i += 1) spawnConfetti();
    }
    updateParticles(dt);
    drawRoad(state);
    drawPlayerCar(state);
    drawParticles();
    drawSpeedLines(state);
    drawHud(state, screen, ui);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, resize };
}
