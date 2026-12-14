// hud.js — everything drawn over the water: the top bar (score, coins, catch
// count, clock, weather), the day-log panel that prices the day so far, the
// tension fight meter, and the title / pause / shop / logbook / summary cards.

import { W, H, drawFish } from './scene.js';
import { SPECIES, BAITS, GEAR, RARITY_NAMES, RARITY_COLORS } from './species.js';
import { PHASE_LABEL, WEATHER_LABEL } from './scene.js';

export function panel(ctx, x, y, w, h, r, fill) {
  ctx.fillStyle = fill || 'rgba(13,26,38,0.82)';
  ctx.strokeStyle = 'rgba(255,209,102,0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r || 14);
  ctx.fill();
  ctx.stroke();
}

function text(ctx, str, x, y, font, color, align) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function drawTopBar(ctx, g) {
  panel(ctx, 14, 12, 1252, 56, 16, 'rgba(10,22,34,0.93)');
  text(ctx, 'LANTERNTIDE ANGLER', 34, 41, '900 21px Georgia, serif', '#ffd166');
  const mins = Math.max(0, Math.ceil(g.dayLeft));
  const clock = Math.floor(mins / 60) + ':' + String(mins % 60).padStart(2, '0');
  const items = [
    ['Score', String(g.score)],
    ['Coins', String(g.coins)],
    ['Day left', clock],
  ];
  let x = 380;
  for (const [label, value] of items) {
    text(ctx, label.toUpperCase(), x, 29, '700 11px Verdana, sans-serif', '#9fc3d8');
    text(ctx, value, x, 52, '900 24px Verdana, sans-serif', '#ffffff');
    x += 150;
  }
  const sky = PHASE_LABEL[g.phase] + ' · ' + WEATHER_LABEL[g.weather];
  text(ctx, sky, 1250, 32, '700 15px Verdana, sans-serif', '#ffe8b3', 'right');
  text(ctx, BAITS[g.bait].name + '  ·  ' + GEAR[0].names[g.gear.rod], 1250, 54, '12px Verdana, sans-serif', '#9fc3d8', 'right');
}

export function drawDayLog(ctx, g) {
  const x = 1046;
  const y = 82;
  panel(ctx, x, y, 220, 168, 14, 'rgba(10,22,34,0.72)');
  text(ctx, 'DAY LOG', x + 16, y + 24, '900 15px Georgia, serif', '#ffd166');
  text(ctx, g.caught + ' fish · streak ' + (g.streak > 1 ? 'x' + g.streak : '-'), x + 16, y + 47, '12px Verdana, sans-serif', '#cfe6f2');
  const rows = g.log.slice(-3).reverse();
  if (rows.length === 0) {
    text(ctx, 'Nothing yet — cast into', x + 16, y + 82, '13px Verdana, sans-serif', '#9fc3d8');
    text(ctx, 'a spot, watch the bobber.', x + 16, y + 104, '13px Verdana, sans-serif', '#9fc3d8');
  }
  rows.forEach((entry, i) => {
    const ry = y + 76 + i * 26;
    ctx.fillStyle = RARITY_COLORS[entry.rarity];
    ctx.beginPath();
    ctx.arc(x + 22, ry, 5, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, entry.name, x + 36, ry, '700 12.5px Verdana, sans-serif', '#ffffff');
    text(ctx, entry.kg.toFixed(1) + 'kg +' + entry.value, x + 204, ry, '12px Verdana, sans-serif', '#ffe8b3', 'right');
  });
  text(ctx, 'B shop · L logbook · P pause', x + 16, y + 150, '11px Verdana, sans-serif', '#8fb4c9');
}

export function drawPrompt(ctx, g) {
  if (!g.prompt) return;
  ctx.font = '700 19px Verdana, sans-serif';
  const w = ctx.measureText(g.prompt).width + 44;
  panel(ctx, (W - w) / 2, H - 62, w, 44, 22, 'rgba(10,22,34,0.85)');
  text(ctx, g.prompt, W / 2, H - 39, '700 19px Verdana, sans-serif', '#ffffff', 'center');
}

export function drawPowerMeter(ctx, g) {
  if (g.mode !== 'aim') return;
  const x = 470;
  const y = 646;
  panel(ctx, x, y, 340, 34, 17, 'rgba(10,22,34,0.8)');
  const grad = ctx.createLinearGradient(x, 0, x + 340, 0);
  grad.addColorStop(0, '#7fd08c');
  grad.addColorStop(0.62, '#ffd166');
  grad.addColorStop(1, '#e4572e');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x + 5, y + 5, 330 * Math.max(0.02, g.power / 100), 24, 12);
  ctx.fill();
  // The golden zone: release here and the bobber lands on the aim marker.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.strokeRect(x + 5 + 330 * 0.63, y + 3, 330 * 0.14, 28);
  text(ctx, g.charging ? 'RELEASE TO CAST' : 'HOLD SPACE / MOUSE TO CHARGE', x + 170, y + 18, '900 13px Verdana, sans-serif', '#10202f', 'center');
  // Spot labels under the water.
  for (const s of g.spots) {
    const active = g.aimSpot && g.aimSpot.id === s.id;
    text(ctx, s.name.toUpperCase(), (s.x0 + s.x1) / 2, 612, (active ? '900 ' : '700 ') + '13px Verdana, sans-serif',
      active ? '#ffd166' : 'rgba(220,240,250,0.75)', 'center');
  }
}

export function drawAimMarker(ctx, g, time) {
  if (g.mode !== 'aim') return;
  const x = g.markerX;
  const y = 500 + Math.sin(time * 3) * 3;
  ctx.strokeStyle = 'rgba(255,209,102,0.9)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(x, y, 30 + Math.sin(time * 4) * 4, 10, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - 26);
  ctx.lineTo(x, y - 12);
  ctx.stroke();
  if (g.aimSpot) {
    text(ctx, g.aimSpot.name + ' — ' + g.aimSpot.hint, x, y - 44, '700 14px Verdana, sans-serif', '#ffffff', 'center');
  }
}

export function drawFightMeter(ctx, g) {
  if (g.mode !== 'fight') return;
  const x = 390;
  const y = 86;
  panel(ctx, x, y, 500, 92, 16, 'rgba(10,22,34,0.82)');
  const sp = g.hooked.species;
  text(ctx, sp.name + '  ·  ' + g.hooked.kg.toFixed(1) + ' kg', x + 20, y + 24, '900 17px Georgia, serif', RARITY_COLORS[sp.rarity]);
  const surge = g.fishMood === 'run' ? (g.fishDir < 0 ? 'RUNNING LEFT — steer right (D)' : 'RUNNING RIGHT — steer left (A)')
    : g.fishMood === 'telegraph' ? 'IT IS ABOUT TO RUN…' : 'calm — reel it in';
  text(ctx, surge, x + 480, y + 24, '700 12.5px Verdana, sans-serif', g.fishMood === 'run' ? '#ff9d7a' : '#9fc3d8', 'right');
  // Reel progress.
  text(ctx, 'REEL', x + 20, y + 50, '700 11px Verdana, sans-serif', '#9fc3d8');
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x + 66, y + 42, 394, 15, 8); ctx.fill();
  ctx.fillStyle = '#7fd08c';
  ctx.beginPath(); ctx.roundRect(x + 66, y + 42, 394 * g.reelProgress / 100, 15, 8); ctx.fill();
  // Line tension.
  text(ctx, 'TENSION', x + 20, y + 76, '700 11px Verdana, sans-serif', '#9fc3d8');
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x + 96, y + 68, 364, 15, 8); ctx.fill();
  const tColor = g.tension > 80 ? '#e4572e' : g.tension > 55 ? '#ffb703' : '#6cb8ff';
  ctx.fillStyle = tColor;
  ctx.beginPath(); ctx.roundRect(x + 96, y + 68, 364 * Math.min(100, g.tension) / 100, 15, 8); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + 96 + 364 * 0.85, y + 66, 2.4, 19);
  if (g.tension > 82) {
    text(ctx, 'LINE ABOUT TO SNAP — LET GO!', x + 250, y + 116, '900 17px Verdana, sans-serif', '#ff8a66', 'center');
  }
}

export function drawBanner(ctx, g) {
  if (!g.banner || g.bannerT <= 0) return;
  const a = Math.min(1, g.bannerT / 0.4);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.font = '900 36px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(20,32,43,0.85)';
  ctx.strokeText(g.banner, W / 2, 226);
  ctx.fillStyle = '#ffd166';
  ctx.fillText(g.banner, W / 2, 226);
  ctx.restore();
}

function bigCard(ctx, w, h) {
  ctx.fillStyle = 'rgba(6,14,24,0.55)';
  ctx.fillRect(0, 0, W, H);
  const x = (W - w) / 2;
  const y = (H - h) / 2;
  panel(ctx, x, y, w, h, 22, 'rgba(13,28,42,0.94)');
  return [x, y];
}

export function drawTitle(ctx, g, time) {
  const [x, y] = bigCard(ctx, 760, 560);
  text(ctx, 'LANTERNTIDE', W / 2, y + 66, '900 58px Georgia, serif', '#ffd166', 'center');
  text(ctx, 'A N G L E R', W / 2, y + 112, '700 24px Georgia, serif', '#9fc3d8', 'center');
  // The goal, up front: what you are trying to do and how it is scored.
  ctx.fillStyle = 'rgba(255,209,102,0.13)';
  ctx.beginPath();
  ctx.roundRect(x + 60, y + 136, 640, 74, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  text(ctx, 'GOAL', W / 2, y + 158, '900 14px Verdana, sans-serif', '#ffd166', 'center');
  text(ctx, 'One day on the lake: land as many of the 12 species as you can', W / 2, y + 180, '700 16.5px Verdana, sans-serif', '#ffffff', 'center');
  text(ctx, 'and run up the score before the lantern goes out at dusk.', W / 2, y + 200, '700 16.5px Verdana, sans-serif', '#ffffff', 'center');
  const how = [
    ['1 · AIM + CAST', 'Mouse or A / D picks the spot — hold SPACE, release in the golden zone'],
    ['2 · HOOK', 'Wait for the nibbles, press the instant the bobber plunges (!)'],
    ['3 · FIGHT', 'Hold to reel, let go when tension screams, steer A / D against the run'],
    ['SCORE', 'Fish pay coins by rarity and weight · streaks and perfect hooks pay bonus'],
    ['GROW', 'Spend coins in the tackle shop (B) · logbook (L) hints where each fish hides'],
  ];
  how.forEach(([k, v], i) => {
    const ry = y + 248 + i * 40;
    text(ctx, k, x + 84, ry, '900 14.5px Verdana, sans-serif', '#ffd166');
    text(ctx, v, x + 232, ry, '14.5px Verdana, sans-serif', '#eaf4fa');
  });
  const pulse = 0.75 + 0.25 * Math.sin(time * 4);
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = 'rgba(127,208,140,0.18)';
  ctx.beginPath();
  ctx.roundRect(W / 2 - 250, y + 468, 500, 54, 27);
  ctx.fill();
  ctx.strokeStyle = '#7fd08c';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, '▶  CLICK OR PRESS ENTER TO FISH', W / 2, y + 496, '900 19px Verdana, sans-serif', '#7fd08c', 'center');
  ctx.restore();
  void g;
}

export function drawPause(ctx) {
  const [, y] = bigCard(ctx, 480, 300);
  text(ctx, 'PAUSED', W / 2, y + 70, '900 40px Georgia, serif', '#ffd166', 'center');
  text(ctx, 'The lake waits for no one — except now.', W / 2, y + 118, '15px Verdana, sans-serif', '#cfe6f2', 'center');
  text(ctx, 'P / Esc resume · B shop · L logbook', W / 2, y + 168, '15px Verdana, sans-serif', '#eaf4fa', 'center');
  text(ctx, 'R restart the day · M mute', W / 2, y + 198, '15px Verdana, sans-serif', '#eaf4fa', 'center');
}

export function shopRows(g) {
  const rows = [];
  for (const gear of GEAR) {
    const lvl = g.gear[gear.id];
    rows.push({
      kind: 'gear', id: gear.id, title: gear.name + ': ' + gear.names[lvl],
      desc: gear.desc, level: lvl, max: gear.max,
      price: lvl + 1 < gear.max ? gear.prices[lvl + 1] : null,
      next: lvl + 1 < gear.max ? gear.names[lvl + 1] : 'fully upgraded',
    });
  }
  BAITS.forEach((bait, i) => {
    if (i === 0) return;
    rows.push({
      kind: 'bait', id: 'bait' + i, title: 'Bait: ' + bait.name,
      desc: bait.desc, level: g.baitUnlocked >= i ? 1 : 0, max: 1,
      price: g.baitUnlocked >= i ? null : bait.price,
      next: g.baitUnlocked >= i ? 'owned — press 1/2/3 to equip' : 'unlock this bait',
      baitIndex: i,
    });
  });
  return rows;
}

export function drawShop(ctx, g) {
  const [x, y] = bigCard(ctx, 780, 560);
  text(ctx, 'TACKLE SHOP', x + 40, y + 48, '900 34px Georgia, serif', '#ffd166');
  text(ctx, g.coins + ' coins', x + 740, y + 48, '900 24px Verdana, sans-serif', '#7fd08c', 'right');
  text(ctx, 'Up / Down choose · Enter buy · 1/2/3 equip bait · B or Esc close', x + 40, y + 82, '13px Verdana, sans-serif', '#9fc3d8');
  const rows = shopRows(g);
  rows.forEach((row, i) => {
    const ry = y + 116 + i * 66;
    const selected = i === g.shopIndex;
    if (selected) {
      ctx.fillStyle = 'rgba(255,209,102,0.16)';
      ctx.beginPath();
      ctx.roundRect(x + 28, ry - 26, 724, 58, 12);
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.stroke();
    }
    text(ctx, row.title, x + 48, ry - 8, '900 17px Verdana, sans-serif', '#ffffff');
    text(ctx, row.desc + '  →  ' + row.next, x + 48, ry + 16, '13px Verdana, sans-serif', '#9fc3d8');
    for (let p = 0; p < row.max; p++) {
      ctx.fillStyle = p <= row.level && !(row.kind === 'gear' && row.level === 0 && p === 0) ? '#ffd166' : 'rgba(255,255,255,0.2)';
      if (row.kind === 'gear' && p === 0) ctx.fillStyle = '#ffd166';
      if (row.kind === 'bait') ctx.fillStyle = row.level ? '#ffd166' : 'rgba(255,255,255,0.2)';
      ctx.beginPath();
      ctx.arc(x + 560 + p * 22, ry - 8, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    if (row.price === null) {
      text(ctx, row.kind === 'bait' ? 'OWNED' : 'MAX', x + 732, ry - 8, '900 15px Verdana, sans-serif', '#7fd08c', 'right');
    } else {
      text(ctx, row.price + ' coins', x + 732, ry - 8, '900 16px Verdana, sans-serif', g.coins >= row.price ? '#ffd166' : '#e4572e', 'right');
    }
  });
  text(ctx, 'Equipped bait: ' + BAITS[g.bait].name, x + 40, y + 116 + rows.length * 66 + 6, '700 14px Verdana, sans-serif', '#ffe8b3');
}

export function drawLogbook(ctx, g, time) {
  const [x, y] = bigCard(ctx, 920, 580);
  text(ctx, 'LOGBOOK — WHAT THE DAY WAS WORTH', x + 40, y + 46, '900 28px Georgia, serif', '#ffd166');
  const found = SPECIES.filter((sp) => g.speciesLog[sp.id]).length;
  text(ctx, g.caught + ' fish · ' + g.dayValue + ' coins of fish · ' + found + ' / ' + SPECIES.length + ' species · best ' +
    (g.best ? g.best.name + ' ' + g.best.kg.toFixed(1) + 'kg' : '—'),
    x + 40, y + 80, '14px Verdana, sans-serif', '#cfe6f2');
  SPECIES.forEach((sp, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const cx = x + 40 + col * 292;
    const cy = y + 112 + row * 104;
    const rec = g.speciesLog[sp.id];
    ctx.fillStyle = rec ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.03)';
    ctx.beginPath();
    ctx.roundRect(cx, cy, 276, 92, 12);
    ctx.fill();
    if (rec) {
      drawFish(ctx, sp, cx + 66, cy + 40, Math.min(0.82, 92 / sp.len), 1, time * 6 + i, 1);
      text(ctx, sp.name, cx + 132, cy + 28, '900 13.5px Verdana, sans-serif', '#ffffff');
      text(ctx, RARITY_NAMES[sp.rarity] + ' · x' + rec.count, cx + 132, cy + 50, '12px Verdana, sans-serif', RARITY_COLORS[sp.rarity]);
      text(ctx, 'best ' + rec.bestKg.toFixed(1) + ' kg', cx + 132, cy + 70, '12px Verdana, sans-serif', '#9fc3d8');
    } else {
      ctx.fillStyle = 'rgba(160,190,210,0.35)';
      ctx.font = '900 34px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', cx + 60, cy + 42);
      text(ctx, 'Undiscovered', cx + 116, cy + 30, '700 13.5px Verdana, sans-serif', '#8fb4c9');
      text(ctx, sp.spot + ' · ' + sp.time + ' · ' + sp.weather, cx + 116, cy + 54, '12px Verdana, sans-serif', '#6f93a9');
      text(ctx, RARITY_NAMES[sp.rarity], cx + 116, cy + 74, '12px Verdana, sans-serif', RARITY_COLORS[sp.rarity]);
    }
  });
  text(ctx, 'L or Esc to close — hints name each missing fish’s spot, hour and weather', x + 40, y + 552, '13px Verdana, sans-serif', '#9fc3d8');
}

export function drawCatchCard(ctx, g, time) {
  const c = g.lastCatch;
  if (!c) return;
  const [x, y] = bigCard(ctx, 560, 380);
  text(ctx, c.perfect ? 'PERFECT HOOK!' : 'CAUGHT!', W / 2, y + 52, '900 36px Georgia, serif', c.perfect ? '#ffd166' : '#7fd08c', 'center');
  const bob = Math.sin(time * 5) * 6;
  drawFish(ctx, c.species, W / 2, y + 148 + bob, 1.65, 1, time * 9, 1);
  text(ctx, c.species.name, W / 2, y + 232, '900 27px Georgia, serif', RARITY_COLORS[c.species.rarity], 'center');
  text(ctx, RARITY_NAMES[c.species.rarity] + ' · ' + c.kg.toFixed(2) + ' kg · ' + c.spotName, W / 2, y + 264, '15px Verdana, sans-serif', '#cfe6f2', 'center');
  text(ctx, '+' + c.value + ' coins' + (c.streak > 1 ? '   ·   streak x' + c.streak + ' bonus +' + c.bonus : '') + '   ·   score ' + g.score,
    W / 2, y + 298, '900 17px Verdana, sans-serif', '#ffe8b3', 'center');
  text(ctx, 'SPACE / click to cast again · B shop · L logbook', W / 2, y + 340, '13.5px Verdana, sans-serif', '#9fc3d8', 'center');
  void x;
}

export function drawDayEnd(ctx, g, time) {
  const [x, y] = bigCard(ctx, 680, 520);
  text(ctx, 'THE LANTERN GOES OUT', W / 2, y + 62, '900 38px Georgia, serif', '#ffd166', 'center');
  text(ctx, 'Day summary', W / 2, y + 104, '700 17px Verdana, sans-serif', '#9fc3d8', 'center');
  const found = SPECIES.filter((sp) => g.speciesLog[sp.id]).length;
  const rows = [
    ['Final score', String(g.score)],
    ['Fish caught', String(g.caught)],
    ['Coins earned from fish', String(g.dayValue)],
    ['Coins in pocket', String(g.coins)],
    ['Species discovered', found + ' / ' + SPECIES.length],
    ['Best fish', g.best ? g.best.name + ' · ' + g.best.kg.toFixed(1) + ' kg' : 'none'],
    ['Longest streak', 'x' + g.bestStreak],
    ['Legendaries landed', String(g.legendaries)],
  ];
  rows.forEach(([k, v], i) => {
    const ry = y + 150 + i * 36;
    text(ctx, k, x + 90, ry, '15px Verdana, sans-serif', '#cfe6f2');
    text(ctx, v, x + 590, ry, '900 17px Verdana, sans-serif', '#ffffff', 'right');
  });
  const rank = g.score >= 2600 ? 'Legend of the Lantern Lake'
    : g.score >= 1600 ? 'Master Angler' : g.score >= 900 ? 'Seasoned Fisher'
    : g.score >= 400 ? 'Promising Cast' : 'Still Learning the Water';
  text(ctx, rank, W / 2, y + 452, '900 23px Georgia, serif', '#7fd08c', 'center');
  ctx.save();
  ctx.globalAlpha = 0.75 + 0.25 * Math.sin(time * 4);
  text(ctx, 'ENTER — FISH ANOTHER DAY', W / 2, y + 492, '900 17px Verdana, sans-serif', '#ffd166', 'center');
  ctx.restore();
}
