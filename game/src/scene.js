// scene.js — painting the lake: a sky that walks from dawn to night, layered
// hills, a wooden dock with a lantern-lit angler, living water, and fish drawn
// from each species' colours and pattern. Pure canvas, no image assets.

export const W = 1280;
export const H = 720;
export const WATER_Y = 438;

// Palette keyframes across one fishing day: dawn, morning, golden hour, night.
const SKY_KEYS = [
  { t: 0.0, top: '#2e3a67', mid: '#c96f4a', low: '#f7c873', waterTop: '#3a5a7c', waterDeep: '#16283f', sun: '#ffd9a0', glow: 0.9 },
  { t: 0.3, top: '#4a90c4', mid: '#8fc7e8', low: '#dff2f7', waterTop: '#2e7fa8', waterDeep: '#123c5c', sun: '#fff6d8', glow: 0.35 },
  { t: 0.68, top: '#3d6ea5', mid: '#7fb2d9', low: '#f2e3c2', waterTop: '#2b6f96', waterDeep: '#10334e', sun: '#ffeec2', glow: 0.5 },
  { t: 0.86, top: '#463a6b', mid: '#c65d63', low: '#f4a261', waterTop: '#33506e', waterDeep: '#101f33', sun: '#ffb37a', glow: 1.0 },
  { t: 1.0, top: '#0d1530', mid: '#1d2b52', low: '#35507a', waterTop: '#1c3350', waterDeep: '#081426', sun: '#e8efff', glow: 0.25 },
];

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function mix(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  const c = ca.map((v, i) => Math.round(v + (cb[i] - v) * t));
  return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
}

export function paletteAt(dayT) {
  let a = SKY_KEYS[0];
  let b = SKY_KEYS[SKY_KEYS.length - 1];
  for (let i = 0; i < SKY_KEYS.length - 1; i++) {
    if (dayT >= SKY_KEYS[i].t && dayT <= SKY_KEYS[i + 1].t) { a = SKY_KEYS[i]; b = SKY_KEYS[i + 1]; break; }
  }
  const t = b.t === a.t ? 0 : (dayT - a.t) / (b.t - a.t);
  const out = {};
  for (const k of ['top', 'mid', 'low', 'waterTop', 'waterDeep', 'sun']) out[k] = mix(a[k], b[k], t);
  out.glow = a.glow + (b.glow - a.glow) * t;
  out.night = Math.max(0, (dayT - 0.84) / 0.16);
  return out;
}

export function phaseAt(dayT) {
  if (dayT < 0.22) return 'dawn';
  if (dayT < 0.68) return 'day';
  if (dayT < 0.88) return 'golden';
  return 'night';
}
export const PHASE_LABEL = { dawn: 'Dawn', day: 'Daytime', golden: 'Golden hour', night: 'Night' };
export const WEATHER_LABEL = { clear: 'Clear', breeze: 'Breeze', rain: 'Rain', mist: 'Mist' };

function ridge(ctx, baseY, amp, seed, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y);
  for (let x = 0; x <= W; x += 16) {
    const y = baseY - Math.abs(Math.sin(x * 0.004 + seed)) * amp - Math.sin(x * 0.013 + seed * 2) * amp * 0.3;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, WATER_Y);
  ctx.closePath();
  ctx.fill();
}

function pineTree(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x - 2 * s, y - 14 * s, 4 * s, 14 * s);
  for (let i = 0; i < 3; i++) {
    const wdt = (26 - i * 6) * s;
    const ty = y - 12 * s - i * 16 * s;
    ctx.beginPath();
    ctx.moveTo(x - wdt / 2, ty);
    ctx.lineTo(x + wdt / 2, ty);
    ctx.lineTo(x, ty - 24 * s);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawSky(ctx, g, time) {
  const pal = g.palette;
  const grad = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  grad.addColorStop(0, pal.top);
  grad.addColorStop(0.62, pal.mid);
  grad.addColorStop(1, pal.low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, WATER_Y + 2);

  // Stars fade in at night.
  if (pal.night > 0.05) {
    ctx.fillStyle = 'rgba(255,255,255,' + (0.85 * pal.night) + ')';
    for (let i = 0; i < 90; i++) {
      const sx = (i * 173.3) % W;
      const sy = (i * 97.7) % 300;
      const tw = 0.6 + 0.4 * Math.sin(time * 2 + i);
      ctx.globalAlpha = pal.night * tw;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  // Sun (or moon) travels an arc; its reflection is drawn by the water.
  const sunX = 180 + g.dayT * 920;
  const sunY = 330 - Math.sin(Math.min(1, g.dayT) * Math.PI) * 235;
  g.sunX = sunX;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
  halo.addColorStop(0, pal.sun);
  halo.addColorStop(0.25, 'rgba(255,220,160,' + 0.35 * pal.glow + ')');
  halo.addColorStop(1, 'rgba(255,220,160,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
  ctx.fillStyle = pal.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, pal.night > 0.6 ? 24 : 30, 0, Math.PI * 2);
  ctx.fill();
  if (pal.night > 0.6) {
    ctx.fillStyle = pal.top;
    ctx.beginPath();
    ctx.arc(sunX + 11, sunY - 6, 21, 0, Math.PI * 2);
    ctx.fill();
  }

  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,' + (0.5 - pal.night * 0.32) + ')';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 263 + time * (6 + i * 2)) % (W + 320)) - 160;
    const cy = 52 + (i % 3) * 44;
    const s = 0.8 + (i % 3) * 0.35;
    for (const [dx, dy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [8, -14, 26]]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx * s, cy + dy * s, r * s, r * 0.55 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ridge(ctx, 372, 96, 1.7, 'rgba(38,64,86,' + (0.55 + pal.night * 0.3) + ')');
  ridge(ctx, 404, 58, 4.2, 'rgba(24,48,58,' + (0.8 + pal.night * 0.2) + ')');
  const treeColor = 'rgba(16,40,38,' + (0.9) + ')';
  for (let i = 0; i < 14; i++) {
    const tx = 330 + i * 68 + ((i * 37) % 23);
    pineTree(ctx, tx, WATER_Y - 4 - ((i * 13) % 18), 0.75 + ((i * 29) % 40) / 60, treeColor);
  }
  // Far shore lantern dots at dusk and night.
  if (pal.glow > 0.55) {
    for (let i = 0; i < 7; i++) {
      const lx = 420 + i * 118;
      const ly = WATER_Y - 16 - ((i * 17) % 14);
      const flicker = 0.75 + 0.25 * Math.sin(time * 5 + i * 2.4);
      ctx.fillStyle = 'rgba(255,190,90,' + 0.85 * flicker + ')';
      ctx.beginPath();
      ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawWater(ctx, g, time) {
  const pal = g.palette;
  const grad = ctx.createLinearGradient(0, WATER_Y, 0, H);
  grad.addColorStop(0, pal.waterTop);
  grad.addColorStop(1, pal.waterDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);

  // Sun glitter path.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i++) {
    const yy = WATER_Y + 8 + i * 6.2;
    const spread = 26 + i * 2.6;
    const xx = g.sunX + Math.sin(time * 1.7 + i * 2.3) * spread * 0.55;
    const len = 14 + ((i * 31) % 38);
    ctx.fillStyle = 'rgba(255,214,150,' + (0.16 * pal.glow * (1 - i / 60)) + ')';
    ctx.fillRect(xx - len / 2, yy, len, 2.4);
  }
  ctx.restore();

  // Moving wave strokes.
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 9; row++) {
    const yy = WATER_Y + 22 + row * 30;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 26) {
      const y = yy + Math.sin(x * 0.02 + time * (1.1 + row * 0.14) + row * 1.7) * 3;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.globalAlpha = 0.35 + row * 0.06;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Lily pads in the middle spot, reeds in the shallows.
  for (let i = 0; i < 9; i++) {
    const lx = 640 + ((i * 83) % 210);
    const ly = 486 + ((i * 47) % 120) + Math.sin(time * 1.3 + i) * 2;
    ctx.fillStyle = 'rgba(46,120,74,0.9)';
    ctx.beginPath();
    ctx.ellipse(lx, ly, 26, 9, 0, 0.35, Math.PI * 2 - 0.35);
    ctx.fill();
    if (i % 3 === 0) {
      ctx.fillStyle = '#f7a8b8';
      ctx.beginPath();
      ctx.arc(lx + 8, ly - 5, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(52,110,64,0.95)';
  ctx.lineWidth = 3.4;
  for (let i = 0; i < 16; i++) {
    const rx = 392 + i * 13 + ((i * 19) % 9);
    const sway = Math.sin(time * 1.6 + i * 0.8) * 5;
    ctx.beginPath();
    ctx.moveTo(rx, 560 + (i % 4) * 22);
    ctx.quadraticCurveTo(rx + sway, 505, rx + sway * 1.8, 462 + (i % 3) * 16);
    ctx.stroke();
  }

  // Weather dressing.
  if (g.weather === 'rain') {
    ctx.strokeStyle = 'rgba(190,220,255,0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 110; i++) {
      const rx = (i * 97.3 + time * 620) % W;
      const ry = (i * 61.7 + time * 880) % H;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 5, ry + 15);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 22; i++) {
      const rx = (i * 151.7) % W;
      const ry = WATER_Y + 20 + ((i * 67.3 + time * 90) % 240);
      const rr = 3 + ((time * 26 + i * 7) % 12);
      ctx.beginPath();
      ctx.ellipse(rx, ry, rr, rr * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (g.weather === 'mist') {
    for (let i = 0; i < 5; i++) {
      const my = WATER_Y - 26 + i * 42;
      const off = Math.sin(time * 0.24 + i * 1.9) * 60;
      const mg = ctx.createLinearGradient(0, my - 26, 0, my + 26);
      mg.addColorStop(0, 'rgba(235,242,248,0)');
      mg.addColorStop(0.5, 'rgba(235,242,248,0.34)');
      mg.addColorStop(1, 'rgba(235,242,248,0)');
      ctx.fillStyle = mg;
      ctx.fillRect(off - 80, my - 26, W + 160, 52);
    }
  }
  if (g.weather === 'breeze') {
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const wy = 120 + i * 46;
      const wx = ((time * 190 + i * 240) % (W + 260)) - 130;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 46, wy - 9, wx + 96, wy);
      ctx.stroke();
    }
  }
}

// A fish silhouette/body from species data. dir: 1 faces right, -1 faces left.
export function drawFish(ctx, sp, x, y, scale, dir, wiggle, alpha) {
  const len = sp.len * scale;
  const dep = len * sp.depth;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.globalAlpha = alpha === undefined ? 1 : alpha;
  const bend = Math.sin(wiggle) * dep * 0.22;

  // Tail.
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.38, 0);
  ctx.lineTo(-len * 0.62, -dep * 0.62 + bend);
  ctx.lineTo(-len * 0.54, bend * 0.4);
  ctx.lineTo(-len * 0.62, dep * 0.62 + bend);
  ctx.closePath();
  ctx.fill();
  // Dorsal fin.
  ctx.beginPath();
  ctx.moveTo(-len * 0.12, -dep * 0.42);
  ctx.quadraticCurveTo(len * 0.06, -dep * 0.95, len * 0.24, -dep * 0.4);
  ctx.closePath();
  ctx.fill();

  // Body.
  const grad = ctx.createLinearGradient(0, -dep / 2, 0, dep / 2);
  grad.addColorStop(0, sp.body);
  grad.addColorStop(0.72, sp.body);
  grad.addColorStop(1, sp.belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-len * 0.44, 0);
  ctx.quadraticCurveTo(-len * 0.1, -dep * 0.62, len * 0.3, -dep * 0.34);
  ctx.quadraticCurveTo(len * 0.52, -dep * 0.08, len * 0.5, 0);
  ctx.quadraticCurveTo(len * 0.52, dep * 0.1, len * 0.3, dep * 0.36);
  ctx.quadraticCurveTo(-len * 0.1, dep * 0.62, -len * 0.44, 0);
  ctx.fill();

  // Patterns, clipped to the body.
  ctx.save();
  ctx.clip();
  if (sp.pattern === 'stripe') {
    ctx.fillStyle = sp.fin;
    ctx.globalAlpha *= 0.75;
    ctx.fillRect(-len * 0.45, -dep * 0.1, len * 0.95, dep * 0.2);
  } else if (sp.pattern === 'bars') {
    ctx.fillStyle = sp.fin;
    ctx.globalAlpha *= 0.55;
    for (let i = 0; i < 4; i++) ctx.fillRect(-len * 0.3 + i * len * 0.18, -dep * 0.6, len * 0.07, dep * 1.2);
  } else if (sp.pattern === 'spots') {
    ctx.fillStyle = sp.fin;
    ctx.globalAlpha *= 0.6;
    for (let i = 0; i < 12; i++) {
      const px = -len * 0.36 + ((i * 37) % 70) / 100 * len;
      const py = ((i * 53) % 60) / 100 * dep - dep * 0.3;
      ctx.beginPath();
      ctx.arc(px, py, dep * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (sp.pattern === 'patches') {
    ctx.fillStyle = sp.fin;
    ctx.globalAlpha *= 0.85;
    for (const [px, py, r] of [[-0.2, -0.14, 0.24], [0.12, 0.16, 0.3], [0.34, -0.2, 0.18]]) {
      ctx.beginPath();
      ctx.ellipse(px * len, py * dep, r * dep, r * dep * 0.7, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (sp.pattern === 'cheek') {
    ctx.fillStyle = sp.fin;
    ctx.globalAlpha *= 0.8;
    ctx.beginPath();
    ctx.arc(len * 0.32, dep * 0.08, dep * 0.24, 0, Math.PI * 2);
    ctx.fill();
  } else if (sp.pattern === 'glow') {
    ctx.fillStyle = 'rgba(255,240,180,0.9)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(-len * 0.32 + i * len * 0.13, Math.sin(i * 1.4) * dep * 0.18, dep * 0.07, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Pectoral fin, gill, eye, mouth.
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.ellipse(len * 0.14, dep * 0.24, len * 0.11, dep * 0.16, 0.7 + Math.sin(wiggle * 1.4) * 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = Math.max(1.4, dep * 0.045);
  ctx.beginPath();
  ctx.arc(len * 0.26, 0, dep * 0.34, -1.1, 1.1);
  ctx.stroke();
  ctx.fillStyle = '#14202b';
  ctx.beginPath();
  ctx.arc(len * 0.38, -dep * 0.14, Math.max(2.2, dep * 0.085), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(len * 0.4, -dep * 0.18, Math.max(1, dep * 0.032), 0, Math.PI * 2);
  ctx.fill();
  if (sp.pattern === 'whiskers') {
    ctx.strokeStyle = sp.belly;
    ctx.lineWidth = 2;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(len * 0.48, dep * 0.08);
      ctx.quadraticCurveTo(len * 0.66, dep * 0.3 * s, len * 0.6, dep * 0.62 * s);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawDockAndAngler(ctx, g, time) {
  // Dock planks and posts.
  ctx.fillStyle = '#5d4030';
  ctx.fillRect(0, 452, 318, 16);
  ctx.fillStyle = '#77543c';
  for (let x = 4; x < 318; x += 34) ctx.fillRect(x, 452, 30, 6);
  ctx.fillStyle = '#46301f';
  for (const px of [36, 150, 272]) ctx.fillRect(px, 466, 14, 92);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(0, 466, 318, 3);

  // Bucket and tackle box.
  ctx.fillStyle = '#8a4b2a';
  ctx.beginPath();
  ctx.moveTo(96, 452);
  ctx.lineTo(104, 420);
  ctx.lineTo(140, 420);
  ctx.lineTo(148, 452);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2e6f6a';
  ctx.fillRect(152, 428, 46, 24);
  ctx.fillStyle = '#f2c14e';
  ctx.fillRect(152, 436, 46, 4);

  // Lantern post: brighter as night falls or with lantern upgrades.
  const lampGlow = 0.25 + g.palette.night * 0.75 + g.gear.lantern * 0.22;
  ctx.strokeStyle = '#3a2a1c';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(52, 452);
  ctx.lineTo(52, 330);
  ctx.lineTo(96, 330);
  ctx.stroke();
  const flicker = 0.9 + 0.1 * Math.sin(time * 7.3);
  const halo = ctx.createRadialGradient(96, 352, 2, 96, 352, 92 * lampGlow);
  halo.addColorStop(0, 'rgba(255,196,96,' + 0.55 * lampGlow * flicker + ')');
  halo.addColorStop(1, 'rgba(255,196,96,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 260, 220, 200);
  ctx.fillStyle = '#2c2118';
  ctx.fillRect(84, 334, 24, 34);
  ctx.fillStyle = 'rgba(255,205,110,' + (0.55 + 0.45 * lampGlow * flicker) + ')';
  ctx.fillRect(88, 339, 16, 24);
  ctx.strokeStyle = '#2c2118';
  ctx.lineWidth = 2;
  ctx.strokeRect(84, 334, 24, 34);

  // The angler: hat, coat, boots; the rod bends with tension.
  const ax = 238;
  const ay = 452;
  const lean = g.mode === 'fight' ? g.tension / 100 * 0.16 : 0.03;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(lean);
  ctx.fillStyle = '#31435c'; // legs
  ctx.fillRect(-13, -52, 11, 52);
  ctx.fillRect(4, -52, 11, 52);
  ctx.fillStyle = '#1d2733'; // boots
  ctx.fillRect(-16, -7, 18, 7);
  ctx.fillRect(3, -7, 18, 7);
  ctx.fillStyle = '#c4553b'; // coat
  ctx.beginPath();
  ctx.moveTo(-17, -52);
  ctx.lineTo(-13, -104);
  ctx.quadraticCurveTo(0, -114, 14, -104);
  ctx.lineTo(18, -52);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.fillRect(-15, -66, 32, 6);
  ctx.fillStyle = '#e8b08a'; // head
  ctx.beginPath();
  ctx.arc(2, -120, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e9c46a'; // straw hat
  ctx.beginPath();
  ctx.ellipse(2, -130, 24, 6, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(2, -134, 13, 8, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#264653'; // scarf
  ctx.fillRect(-8, -110, 22, 8);
  // Arms reaching to the rod grip.
  ctx.strokeStyle = '#c4553b';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(8, -96);
  ctx.lineTo(38, -78);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(4, -88);
  ctx.lineTo(30, -66);
  ctx.stroke();
  ctx.fillStyle = '#e8b08a';
  ctx.beginPath();
  ctx.arc(39, -77, 6, 0, Math.PI * 2);
  ctx.arc(31, -65, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Rod: a quadratic curve whose tip the line hangs from.
  const gripX = ax + 34;
  const gripY = ay - 72;
  const bend = g.mode === 'fight' ? g.tension * 0.55 : (g.mode === 'aim' && g.charging ? g.power * 0.35 : 8);
  const tipX = gripX + 168 - bend * 0.55;
  const tipY = gripY - 118 + bend;
  g.rodTip = { x: tipX, y: tipY };
  ctx.strokeStyle = ['#8a5a33', '#a9713f', '#3c4653', '#7a4a8c'][g.gear.rod] || '#8a5a33';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(gripX - 16, gripY + 12);
  ctx.quadraticCurveTo(gripX + 92, gripY - 84 + bend * 0.4, tipX, tipY);
  ctx.stroke();
  // Reel.
  ctx.fillStyle = '#c9a227';
  ctx.beginPath();
  ctx.arc(gripX + 4, gripY + 8, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#31435c';
  ctx.beginPath();
  ctx.arc(gripX + 4, gripY + 8, 3.4, 0, Math.PI * 2);
  ctx.fill();
}

export function drawLineAndBobber(ctx, g, time) {
  if (!g.bobber.active) return;
  const tip = g.rodTip || { x: 430, y: 270 };
  const b = g.bobber;
  const sag = g.mode === 'fight' ? 6 : 46;
  ctx.strokeStyle = g.mode === 'fight' && g.tension > 78 ? 'rgba(255,120,90,0.95)' : 'rgba(240,248,255,0.85)';
  ctx.lineWidth = g.mode === 'fight' ? 2.2 : 1.5;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + b.x) / 2, Math.max(tip.y, b.y) + sag, b.x, b.y);
  ctx.stroke();

  if (g.mode !== 'fight') {
    // Ripples, then the red-and-white bobber riding the swell.
    const dip = g.biteState === 'bite' ? 10 : (g.biteState === 'nibble' ? 4 : 0);
    const bobY = b.y + Math.sin(time * 2.4 + b.x) * 2.4 + dip;
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 3; i++) {
      const rr = 12 + ((time * 22 + i * 13) % 34);
      ctx.globalAlpha = 0.5 * (1 - rr / 52);
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + 4, rr, rr * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#f4f1de';
    ctx.beginPath();
    ctx.arc(b.x, bobY, 9, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#e4572e';
    ctx.beginPath();
    ctx.arc(b.x, bobY, 9, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#264653';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(b.x, bobY - 8);
    ctx.lineTo(b.x, bobY - 20);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(b.x, bobY - 22, 3.6, 0, Math.PI * 2);
    ctx.fill();
    if (g.biteState === 'bite') {
      const pulse = 1 + Math.sin(time * 14) * 0.14;
      ctx.save();
      ctx.translate(b.x, bobY - 58);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#ffd166';
      ctx.strokeStyle = '#7a3b12';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7a3b12';
      ctx.font = '900 30px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, 2);
      ctx.restore();
    }
  }
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
