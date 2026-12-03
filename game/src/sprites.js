// All the art, drawn once at boot onto offscreen canvases. The main loop
// then only ever calls drawImage, so a frame allocates nothing and never
// pays for a gradient or a shadow: every glow here was painted once, here.
// Colours come from config.js; every name, face and livery is original.
import { CARS, PALETTE } from './config.js';

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Deterministic 0..1 from an integer (the sky is built once at boot, so it must not use Math.random). */
function hash01(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function hexA(hex, alpha) {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 0xff},${(n >> 8) & 0xff},${n & 0xff},${alpha})`;
}

/** A soft neon glow, painted once: the loop only ever calls drawImage on it. */
function makeGlow(color) {
  const canvas = makeCanvas(256, 128);
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(128, 64, 8, 128, 64, 120);
  grad.addColorStop(0, hexA(color, 0.6));
  grad.addColorStop(0.5, hexA(color, 0.22));
  grad.addColorStop(1, hexA(color, 0));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);
  return canvas;
}

function rr(ctx, x, y, w, h, r) {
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
}

/** A rear-view race car, 320x220, with a visible anime driver. `lean` tilts the body. */
function drawPlayerCar(color, accent, lean) {
  const canvas = makeCanvas(320, 220);
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.translate(160, 110);
  ctx.rotate(lean * 0.06);
  ctx.translate(-160, -110);

  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(160, 196, 118, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rear wing.
  ctx.fillStyle = '#14101f';
  ctx.fillRect(52, 66, 14, 26);
  ctx.fillRect(254, 66, 14, 26);
  const wingGrad = ctx.createLinearGradient(0, 58, 0, 78);
  wingGrad.addColorStop(0, accent);
  wingGrad.addColorStop(1, color);
  ctx.fillStyle = wingGrad;
  rr(ctx, 40, 58, 240, 18, 8);
  ctx.fill();
  // Number roundel on the wing.
  ctx.fillStyle = '#f5f0e6';
  circle(ctx, 160, 67, 12);
  ctx.fillStyle = '#14101f';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('01', 160, 68);

  // Body: wide haunches, narrow cabin.
  const bodyGrad = ctx.createLinearGradient(0, 80, 0, 195);
  bodyGrad.addColorStop(0, color);
  bodyGrad.addColorStop(0.55, shade(color, -18));
  bodyGrad.addColorStop(1, '#14101f');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(58, 195);
  ctx.lineTo(62, 128);
  ctx.quadraticCurveTo(66, 100, 96, 92);
  ctx.lineTo(224, 92);
  ctx.quadraticCurveTo(254, 100, 258, 128);
  ctx.lineTo(262, 195);
  ctx.quadraticCurveTo(262, 202, 252, 202);
  ctx.lineTo(68, 202);
  ctx.quadraticCurveTo(58, 202, 58, 195);
  ctx.closePath();
  ctx.fill();

  // Cabin and the driver's back: hair, shoulders, a scarf streaming behind.
  ctx.fillStyle = '#1c1626';
  rr(ctx, 108, 74, 104, 34, 12);
  ctx.fill();
  ctx.fillStyle = '#ff5e8a';
  circle(ctx, 160, 66, 21);
  ctx.fillStyle = '#ff2e63';
  ctx.beginPath();
  ctx.moveTo(139, 62);
  ctx.quadraticCurveTo(160, 34, 181, 62);
  ctx.quadraticCurveTo(181, 84, 172, 92);
  ctx.lineTo(148, 92);
  ctx.quadraticCurveTo(139, 84, 139, 62);
  ctx.closePath();
  ctx.fill();
  // Twin-tails streaming in the wind.
  ctx.fillStyle = '#ff2e63';
  ctx.beginPath();
  ctx.moveTo(142, 70);
  ctx.quadraticCurveTo(118, 84, 112, 116);
  ctx.quadraticCurveTo(128, 112, 138, 96);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(178, 70);
  ctx.quadraticCurveTo(202, 84, 208, 116);
  ctx.quadraticCurveTo(192, 112, 182, 96);
  ctx.closePath();
  ctx.fill();
  // Scarf.
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(146, 92);
  ctx.quadraticCurveTo(160, 100, 174, 92);
  ctx.lineTo(196, 104);
  ctx.lineTo(190, 116);
  ctx.lineTo(150, 108);
  ctx.closePath();
  ctx.fill();

  // Taillight bar: full-width LED strip, glowing.
  ctx.fillStyle = 'rgba(255,23,68,0.35)';
  rr(ctx, 66, 126, 188, 26, 10);
  ctx.fill();
  const lightGrad = ctx.createLinearGradient(70, 0, 250, 0);
  lightGrad.addColorStop(0, '#ff1744');
  lightGrad.addColorStop(0.5, '#ff5e7a');
  lightGrad.addColorStop(1, '#ff1744');
  ctx.fillStyle = lightGrad;
  rr(ctx, 70, 132, 180, 16, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  rr(ctx, 78, 136, 164, 4, 2);
  ctx.fill();

  // Neon side trim along the haunches.
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(64, 128);
  ctx.lineTo(66, 192);
  ctx.moveTo(256, 128);
  ctx.lineTo(254, 192);
  ctx.stroke();

  // Diffuser, fins and exhausts.
  ctx.fillStyle = '#0c0a14';
  rr(ctx, 92, 176, 136, 20, 6);
  ctx.fill();
  ctx.fillStyle = '#2a2438';
  ctx.fillRect(120, 178, 4, 16);
  ctx.fillRect(158, 178, 4, 16);
  ctx.fillRect(196, 178, 4, 16);
  ctx.fillStyle = '#35c4ff';
  circle(ctx, 118, 186, 7);
  circle(ctx, 202, 186, 7);
  // Wheels.
  ctx.fillStyle = '#0a0812';
  rr(ctx, 56, 168, 30, 32, 8);
  ctx.fill();
  rr(ctx, 234, 168, 30, 32, 8);
  ctx.fill();
  ctx.restore();
  return canvas;
}

/** A rival car, same rear view, simpler: 260x180, no driver detail. */
function drawRivalCar(color, accent, name) {
  const canvas = makeCanvas(260, 180);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(130, 162, 96, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#14101f';
  ctx.fillRect(46, 56, 12, 20);
  ctx.fillRect(202, 56, 12, 20);
  const wingGrad = ctx.createLinearGradient(0, 48, 0, 64);
  wingGrad.addColorStop(0, accent);
  wingGrad.addColorStop(1, color);
  ctx.fillStyle = wingGrad;
  rr(ctx, 36, 48, 188, 14, 7);
  ctx.fill();
  // Initial roundel on the wing.
  ctx.fillStyle = '#f5f0e6';
  circle(ctx, 130, 55, 10);
  ctx.fillStyle = '#14101f';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name.slice(0, 1), 130, 56);
  const bodyGrad = ctx.createLinearGradient(0, 66, 0, 160);
  bodyGrad.addColorStop(0, color);
  bodyGrad.addColorStop(0.6, shade(color, -18));
  bodyGrad.addColorStop(1, '#14101f');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(52, 160);
  ctx.lineTo(56, 108);
  ctx.quadraticCurveTo(60, 86, 86, 80);
  ctx.lineTo(174, 80);
  ctx.quadraticCurveTo(200, 86, 204, 108);
  ctx.lineTo(208, 160);
  ctx.quadraticCurveTo(208, 166, 200, 166);
  ctx.lineTo(60, 166);
  ctx.quadraticCurveTo(52, 166, 52, 160);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1c1626';
  rr(ctx, 92, 64, 76, 26, 10);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,23,68,0.35)';
  rr(ctx, 58, 106, 144, 20, 8);
  ctx.fill();
  const lightGrad = ctx.createLinearGradient(60, 0, 200, 0);
  lightGrad.addColorStop(0, '#ff1744');
  lightGrad.addColorStop(0.5, '#ff5e7a');
  lightGrad.addColorStop(1, '#ff1744');
  ctx.fillStyle = lightGrad;
  rr(ctx, 62, 112, 136, 12, 6);
  ctx.fill();
  // Neon side trim.
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(58, 108);
  ctx.lineTo(60, 158);
  ctx.moveTo(202, 108);
  ctx.lineTo(200, 158);
  ctx.stroke();
  ctx.fillStyle = '#0a0812';
  rr(ctx, 50, 138, 26, 26, 7);
  ctx.fill();
  rr(ctx, 184, 138, 26, 26, 7);
  ctx.fill();
  return canvas;
}

function drawPalm() {
  const canvas = makeCanvas(160, 260);
  const ctx = canvas.getContext('2d');
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(80, 258);
  ctx.quadraticCurveTo(76, 170, 86, 96);
  ctx.stroke();
  ctx.fillStyle = '#2fae5f';
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ctx.save();
    ctx.translate(86, 92);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(52, 0, 56, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#3dff8e';
  circle(ctx, 78, 96, 9);
  circle(ctx, 94, 100, 8);
  return canvas;
}

function drawNeonPole() {
  const canvas = makeCanvas(60, 300);
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 300);
  grad.addColorStop(0, '#35c4ff');
  grad.addColorStop(0.5, '#ff2e88');
  grad.addColorStop(1, '#ffd166');
  ctx.fillStyle = '#1c1626';
  ctx.fillRect(24, 40, 12, 260);
  ctx.fillStyle = grad;
  rr(ctx, 18, 0, 24, 260, 10);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  rr(ctx, 26, 8, 8, 244, 4);
  ctx.fill();
  // Glowing orb on top.
  ctx.fillStyle = 'rgba(53,196,255,0.4)';
  circle(ctx, 30, 12, 18);
  ctx.fillStyle = '#e8fbff';
  circle(ctx, 30, 12, 9);
  return canvas;
}

function drawBillboard(text, accent) {
  const canvas = makeCanvas(320, 200);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#14101f';
  ctx.fillRect(140, 120, 40, 80);
  ctx.fillStyle = '#0c0a14';
  rr(ctx, 0, 0, 320, 130, 10);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  rr(ctx, 4, 4, 312, 122, 8);
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 160, 48);
  ctx.fillStyle = '#f5f0e6';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('SUNSET GP ★ 300 KM/H', 160, 92);
  ctx.fillStyle = '#b9a8d9';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('DRIFT • NITRO • WIN', 160, 118);
  return canvas;
}

function drawCherry() {
  const canvas = makeCanvas(200, 260);
  const ctx = canvas.getContext('2d');
  ctx.strokeStyle = '#4a2c1a';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(100, 258);
  ctx.quadraticCurveTo(96, 180, 104, 120);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(100, 180);
  ctx.quadraticCurveTo(70, 150, 58, 120);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(102, 170);
  ctx.quadraticCurveTo(134, 140, 146, 112);
  ctx.stroke();
  const blobs = [[100, 96, 62], [62, 120, 44], [140, 116, 46], [100, 60, 40], [76, 82, 34], [128, 78, 34]];
  for (const [x, y, r] of blobs) {
    ctx.fillStyle = '#ff8fb3';
    circle(ctx, x, y, r);
    ctx.fillStyle = '#ffc2d4';
    circle(ctx, x - r * 0.25, y - r * 0.25, r * 0.55);
  }
  return canvas;
}

function drawArch() {
  const canvas = makeCanvas(640, 260);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#241a3f';
  ctx.fillRect(0, 0, 36, 260);
  ctx.fillRect(604, 0, 36, 260);
  const grad = ctx.createLinearGradient(0, 0, 640, 0);
  grad.addColorStop(0, '#ff2e88');
  grad.addColorStop(0.5, '#c26bff');
  grad.addColorStop(1, '#35c4ff');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.arc(320, 260, 288, Math.PI, 0);
  ctx.stroke();
  // Inner arc for depth.
  ctx.strokeStyle = '#7df9ff';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(320, 260, 258, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  for (let i = 0; i <= 10; i += 1) {
    const a = Math.PI + (i / 10) * Math.PI;
    circle(ctx, 320 + Math.cos(a) * 288, 260 + Math.sin(a) * 288, 7);
  }
  return canvas;
}

function drawGantry() {
  const canvas = makeCanvas(640, 200);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#14101f';
  ctx.fillRect(0, 0, 30, 200);
  ctx.fillRect(610, 0, 30, 200);
  ctx.fillStyle = '#f5f0e6';
  ctx.fillRect(30, 0, 580, 74);
  ctx.fillStyle = '#14101f';
  for (let x = 0; x < 580; x += 36) {
    for (let y = 0; y < 74; y += 36) {
      if (((x + y) / 36) % 2 === 0) ctx.fillRect(30 + x, y, 36, 36);
    }
  }
  ctx.fillStyle = '#ff2e88';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★ NEON SUNSET GP ★', 320, 130);
  return canvas;
}

function drawBuoy() {
  const canvas = makeCanvas(120, 160);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ff5e3a';
  ctx.beginPath();
  ctx.moveTo(60, 10);
  ctx.lineTo(96, 110);
  ctx.lineTo(24, 110);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(40, 60, 40, 16);
  ctx.fillStyle = '#f5f0e6';
  circle(ctx, 60, 8, 8);
  return canvas;
}

/** The sky for one zone: gradient dusk, a huge sun, skyline, clouds. 1280x420. */
function drawSky(zone) {
  const canvas = makeCanvas(1280, 420);
  const ctx = canvas.getContext('2d');
  const bands = PALETTE.sky[zone];
  const grad = ctx.createLinearGradient(0, 0, 0, 420);
  grad.addColorStop(0, bands[0]);
  grad.addColorStop(0.45, bands[1]);
  grad.addColorStop(0.75, bands[2]);
  grad.addColorStop(1, bands[3]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 420);
  // Stars in the upper dusk.
  for (let i = 0; i < 48; i += 1) {
    ctx.fillStyle = `rgba(255,255,255,${(0.3 + hash01(i * 7 + 5) * 0.55).toFixed(2)})`;
    circle(ctx, hash01(i * 3 + 1) * 1280, hash01(i * 3 + 2) * 150, 0.8 + hash01(i * 3 + 3) * 1.4);
  }
  // Sun: a big disc with a halo, setting over the sea or the city.
  const sunX = zone === 'seaside' ? 880 : 640;
  const sunY = 268;
  const halo = ctx.createRadialGradient(sunX, sunY, 20, sunX, sunY, 220);
  halo.addColorStop(0, 'rgba(255,220,130,0.55)');
  halo.addColorStop(0.55, 'rgba(255,150,90,0.18)');
  halo.addColorStop(1, 'rgba(255,150,90,0)');
  ctx.fillStyle = halo;
  circle(ctx, sunX, sunY, 220);
  ctx.fillStyle = PALETTE.sun[zone];
  circle(ctx, sunX, sunY, 118);
  ctx.fillStyle = bands[2];
  for (let i = 0; i < 5; i += 1) {
    ctx.fillRect(sunX - 122, sunY + 18 + i * 20, 244, 7 + i * 2);
  }
  // Clouds: flat warm streaks.
  ctx.fillStyle = 'rgba(255,214,150,0.55)';
  const clouds = [[120, 90, 260, 16], [420, 60, 200, 12], [980, 120, 280, 16], [760, 48, 180, 12], [60, 170, 180, 12], [1080, 190, 160, 12]];
  for (const [x, y, w, h] of clouds) {
    rr(ctx, x, y, w, h, h / 2);
    ctx.fill();
  }
  // Birds, far away.
  ctx.strokeStyle = 'rgba(20,16,31,0.75)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  const birds = [[240, 150], [268, 138], [1020, 90], [1052, 104]];
  for (const [bx, by] of birds) {
    ctx.beginPath();
    ctx.moveTo(bx - 10, by);
    ctx.lineTo(bx, by + 7);
    ctx.lineTo(bx + 10, by);
    ctx.stroke();
  }
  // Skyline silhouettes, two depths, with lit windows in three colours.
  const windowColors = ['#ffd166', '#7df9ff', '#ff8fb3'];
  ctx.fillStyle = zone === 'tunnel' ? '#160b2e' : '#241536';
  let x = -20;
  let building = 0;
  while (x < 1300) {
    const w = 46 + ((x * 37) % 70);
    const h = 90 + ((x * 53) % 130);
    ctx.fillRect(x, 420 - h, w, h);
    // Antenna with a beacon on every fifth tower.
    if (building % 5 === 2) {
      ctx.fillStyle = zone === 'tunnel' ? '#160b2e' : '#241536';
      ctx.fillRect(x + w / 2 - 2, 420 - h - 26, 4, 26);
      ctx.fillStyle = '#ff1744';
      circle(ctx, x + w / 2, 420 - h - 28, 4);
      ctx.fillStyle = zone === 'tunnel' ? '#160b2e' : '#241536';
    }
    x += w + 14;
    building += 1;
  }
  ctx.fillStyle = zone === 'tunnel' ? '#0f0722' : '#180e2a';
  x = 0;
  while (x < 1300) {
    const w = 60 + ((x * 29) % 90);
    const h = 50 + ((x * 41) % 90);
    ctx.fillRect(x, 420 - h, w, h);
    ctx.fillStyle = windowColors[Math.floor(x / 60) % 3];
    for (let wy = 420 - h + 12; wy < 400; wy += 18) ctx.fillRect(x + 10, wy, 8, 10);
    ctx.fillStyle = zone === 'tunnel' ? '#0f0722' : '#180e2a';
    x += w + 22;
  }
  return canvas;
}

/** The driver's face, 150x150, in three moods: calm, gritting, shouting. */
function drawPortrait(mood) {
  const canvas = makeCanvas(150, 150);
  const ctx = canvas.getContext('2d');
  // Frame.
  ctx.fillStyle = 'rgba(10,6,28,0.85)';
  rr(ctx, 2, 2, 146, 146, 18);
  ctx.fill();
  ctx.strokeStyle = mood === 'shout' ? '#ff2e88' : '#35c4ff';
  ctx.lineWidth = 4;
  rr(ctx, 4, 4, 142, 142, 16);
  ctx.stroke();
  // Shoulders / suit.
  ctx.fillStyle = '#ff2e88';
  ctx.beginPath();
  ctx.moveTo(30, 150);
  ctx.quadraticCurveTo(75, 108, 120, 150);
  ctx.closePath();
  ctx.fill();
  // White shirt V under the gold tie.
  ctx.fillStyle = '#f5f0e6';
  ctx.beginPath();
  ctx.moveTo(64, 120);
  ctx.lineTo(86, 120);
  ctx.lineTo(75, 142);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(70, 122, 10, 28);
  // Face.
  ctx.fillStyle = '#ffe3c2';
  ctx.beginPath();
  ctx.ellipse(75, 78, 34, 40, 0, 0, Math.PI * 2);
  ctx.fill();
  // Hair: pink, swept to the side, covering one eye a little.
  ctx.fillStyle = '#ff2e63';
  ctx.beginPath();
  ctx.moveTo(38, 78);
  ctx.quadraticCurveTo(40, 28, 78, 28);
  ctx.quadraticCurveTo(114, 28, 112, 74);
  ctx.quadraticCurveTo(104, 52, 88, 50);
  ctx.quadraticCurveTo(96, 40, 78, 42);
  ctx.quadraticCurveTo(58, 40, 52, 60);
  ctx.quadraticCurveTo(44, 66, 38, 78);
  ctx.closePath();
  ctx.fill();
  // Hair shine and a gold earring.
  ctx.fillStyle = 'rgba(255,143,179,0.75)';
  ctx.beginPath();
  ctx.ellipse(58, 48, 14, 6, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  circle(ctx, 108, 90, 3);
  ctx.beginPath();
  ctx.moveTo(104, 52);
  ctx.quadraticCurveTo(118, 70, 112, 96);
  ctx.quadraticCurveTo(106, 80, 100, 66);
  ctx.closePath();
  ctx.fill();
  // Eyes.
  ctx.fillStyle = '#1c1626';
  if (mood === 'grit') {
    ctx.beginPath();
    ctx.moveTo(52, 76);
    ctx.lineTo(66, 72);
    ctx.lineTo(66, 78);
    ctx.lineTo(52, 82);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(84, 72);
    ctx.lineTo(98, 76);
    ctx.lineTo(98, 82);
    ctx.lineTo(84, 78);
    ctx.closePath();
    ctx.fill();
  } else {
    circle(ctx, 59, 76, 5);
    circle(ctx, 91, 76, 5);
  }
  ctx.fillStyle = '#35c4ff';
  circle(ctx, 60, 75, 2);
  circle(ctx, 92, 75, 2);
  // Mouth.
  ctx.strokeStyle = '#7a3b2e';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (mood === 'shout') {
    ctx.fillStyle = '#7a1f1f';
    ctx.beginPath();
    ctx.ellipse(75, 106, 10, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (mood === 'grit') {
    ctx.moveTo(62, 106);
    ctx.lineTo(88, 106);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(62, 106);
    ctx.lineTo(62, 100);
    ctx.moveTo(70, 106);
    ctx.lineTo(70, 100);
    ctx.moveTo(78, 106);
    ctx.lineTo(78, 100);
    ctx.moveTo(86, 106);
    ctx.lineTo(86, 100);
    ctx.stroke();
  } else {
    ctx.moveTo(66, 104);
    ctx.quadraticCurveTo(75, 110, 84, 104);
    ctx.stroke();
  }
  return canvas;
}

/** The speedometer dial, 320x320; the needle is drawn per frame. */
function drawDial() {
  const canvas = makeCanvas(320, 320);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(10,6,28,0.78)';
  circle(ctx, 160, 160, 150);
  ctx.strokeStyle = '#ff2e88';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(160, 160, 148, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f5f0e6';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= 12; i += 1) {
    const a = Math.PI * 0.75 + (i / 12) * Math.PI * 1.5;
    const x1 = 160 + Math.cos(a) * 118;
    const y1 = 160 + Math.sin(a) * 118;
    const x2 = 160 + Math.cos(a) * 132;
    const y2 = 160 + Math.sin(a) * 132;
    ctx.strokeStyle = i % 3 === 0 ? '#ffd166' : '#b9a8d9';
    ctx.lineWidth = i % 3 === 0 ? 5 : 3;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    if (i % 3 === 0) {
      ctx.fillText(String((i / 12) * 300), 160 + Math.cos(a) * 94, 160 + Math.sin(a) * 94);
    }
  }
  ctx.fillStyle = '#b9a8d9';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('KM/H', 160, 216);
  // Redline arc at the top of the range.
  ctx.strokeStyle = '#ff1744';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(160, 160, 132, Math.PI * 0.75 + Math.PI * 1.35, Math.PI * 0.75 + Math.PI * 1.5);
  ctx.stroke();
  return canvas;
}

function shade(hex, amount) {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amount));
  return `rgb(${r},${g},${b})`;
}

/** Build every sprite once. Returns the set the renderer draws from. */
export function buildSprites() {
  const player = CARS[0];
  const rivals = {};
  for (let index = 1; index < CARS.length; index += 1) {
    rivals[CARS[index].name] = drawRivalCar(CARS[index].color, CARS[index].accent, CARS[index].name);
  }
  // Neon underglow, one per car colour plus the three drift-stage colours.
  const glow = {};
  const glowColors = new Set([player.color, player.accent, '#35c4ff', '#ff9a3c', '#c26bff']);
  for (let index = 1; index < CARS.length; index += 1) glowColors.add(CARS[index].color);
  for (const color of glowColors) glow[color] = makeGlow(color);
  return {
    playerCar: {
      straight: drawPlayerCar(player.color, player.accent, 0),
      left: drawPlayerCar(player.color, player.accent, -1),
      right: drawPlayerCar(player.color, player.accent, 1),
      drift: drawPlayerCar(player.color, player.accent, 1.6),
    },
    rivals,
    glow,
    roadside: {
      palm: drawPalm(),
      pole: drawNeonPole(),
      billboard: drawBillboard('NEON', '#ff2e88'),
      billboard2: drawBillboard('TURBO', '#35c4ff'),
      cherry: drawCherry(),
      arch: drawArch(),
      gantry: drawGantry(),
      buoy: drawBuoy(),
    },
    sky: {
      city: drawSky('city'),
      tunnel: drawSky('tunnel'),
      seaside: drawSky('seaside'),
    },
    portrait: {
      calm: drawPortrait('calm'),
      grit: drawPortrait('grit'),
      shout: drawPortrait('shout'),
    },
    dial: drawDial(),
  };
}
