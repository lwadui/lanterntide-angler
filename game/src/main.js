// main.js — Lanterntide Angler's game loop and state machine.
// One day on the lake: aim at a spot, charge the cast, wait through nibbles,
// hook on the plunge, then win a tension fight by reeling, easing off and
// steering against the fish's runs. Coins buy better tackle; the logbook
// remembers every species and what the day was worth.

import { W, H, WATER_Y, paletteAt, phaseAt, drawSky, drawWater, drawDockAndAngler, drawLineAndBobber, drawFish, drawParticles } from './scene.js';
import { SPOTS, SPECIES, BAITS, GEAR, spotAt, pickSpecies, rollWeight } from './species.js';
import { SoundBank } from './audio.js';
import { drawTopBar, drawDayLog, drawPrompt, drawPowerMeter, drawAimMarker, drawFightMeter, drawBanner, drawTitle, drawPause, drawShop, drawLogbook, drawCatchCard, drawDayEnd, shopRows } from './hud.js';

const DAY_SECONDS = 240;
const WEATHERS = ['clear', 'breeze', 'clear', 'rain', 'mist', 'breeze'];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class LanterntideGame {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    const params = new URLSearchParams(location.search);
    this.rng = mulberry32(Number(params.get('seed')) || (Date.now() % 100000));
    this.shot = params.get('shot');
    this.sound = new SoundBank();
    this.keys = new Set();
    this.spots = SPOTS;
    this.resetDay();
    this.mode = 'title';
    this.bindInput();
    if (this.shot) this.stageShot(this.shot);
    this.last = performance.now();
    this.time = 0;
    requestAnimationFrame((t) => this.frame(t));
  }

  resetDay() {
    this.score = 0;
    this.coins = 40;
    this.caught = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.legendaries = 0;
    this.dayValue = 0;
    this.dayLeft = DAY_SECONDS;
    this.dayT = 0.04;
    this.phase = phaseAt(this.dayT);
    this.palette = paletteAt(this.dayT);
    this.weather = 'clear';
    this.weatherTimer = 34;
    this.weatherIndex = 0;
    this.gear = { rod: 0, line: 0, lantern: 0, charm: 0 };
    this.bait = 0;
    this.baitUnlocked = 0;
    this.log = [];
    this.speciesLog = {};
    this.best = null;
    this.lastCatch = null;
    this.overlay = null;
    this.shopIndex = 0;
    this.banner = '';
    this.bannerT = 0;
    this.prompt = '';
    this.aimX = 720;
    this.markerX = 720;
    this.aimSpot = spotAt(this.aimX);
    this.power = 0;
    this.charging = false;
    this.chargeDir = 1;
    this.bobber = { active: false, x: 720, y: 520 };
    this.biteState = 'none';
    this.hooked = null;
    this.tension = 0;
    this.reelProgress = 0;
    this.fishMood = 'calm';
    this.fishDir = 1;
    this.fishX = 760;
    this.fishY = 540;
    this.particles = [];
    this.ambientFish = [];
    for (let i = 0; i < 7; i++) {
      this.ambientFish.push({
        species: SPECIES[Math.floor(this.rng() * 8)],
        x: 420 + this.rng() * 760,
        y: 500 + this.rng() * 150,
        dir: this.rng() > 0.5 ? 1 : -1,
        speed: 14 + this.rng() * 26,
        phase: this.rng() * 9,
      });
    }
    this.mode = 'aim';
    this.setPrompt('Aim with mouse or A/D — hold SPACE to charge your cast');
  }

  setPrompt(text) { this.prompt = text; }
  showBanner(text, seconds) { this.banner = text; this.bannerT = seconds || 1.6; }

  bindInput() {
    window.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      this.sound.wake();
      this.onKey(e.code);
      if (e.code === 'Space') this.pressDown();
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'Space') this.pressUp();
    });
    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width * W;
      if (this.mode === 'aim' && !this.overlay) {
        this.aimX = Math.max(390, Math.min(1180, x));
      }
    });
    this.canvas.addEventListener('mousedown', () => { this.sound.wake(); this.pressDown(); });
    window.addEventListener('mouseup', () => this.pressUp());
    window.addEventListener('resize', () => this.fitCanvas());
    this.fitCanvas();
  }

  fitCanvas() {
    const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
    this.canvas.style.width = Math.floor(W * scale) + 'px';
    this.canvas.style.height = Math.floor(H * scale) + 'px';
  }

  onKey(code) {
    if (code === 'KeyM') {
      const muted = this.sound.toggleMute();
      this.showBanner(muted ? 'Sound off' : 'Sound on', 1);
      return;
    }
    if (this.mode === 'title') {
      if (code === 'Enter' || code === 'Space') this.startDay();
      return;
    }
    if (this.mode === 'dayEnd') {
      if (code === 'Enter' || code === 'Space') { this.resetDay(); this.mode = 'aim'; }
      if (code === 'KeyL') this.overlay = this.overlay === 'log' ? null : 'log';
      return;
    }
    if (code === 'KeyB') {
      this.overlay = this.overlay === 'shop' ? null : 'shop';
      if (this.overlay) this.sound.coin();
      return;
    }
    if (code === 'KeyL') {
      this.overlay = this.overlay === 'log' ? null : 'log';
      return;
    }
    if (code === 'KeyP' || code === 'Escape') {
      if (this.overlay) this.overlay = null;
      else this.overlay = 'pause';
      return;
    }
    if (this.overlay === 'pause' && code === 'KeyR') {
      this.resetDay();
      this.mode = 'aim';
      return;
    }
    if (this.overlay === 'shop') {
      const rows = shopRows(this);
      if (code === 'ArrowUp' || code === 'KeyW') this.shopIndex = (this.shopIndex + rows.length - 1) % rows.length;
      if (code === 'ArrowDown' || code === 'KeyS') this.shopIndex = (this.shopIndex + 1) % rows.length;
      if (code === 'Enter' || code === 'Space') this.buySelected();
      if (['Digit1', 'Digit2', 'Digit3'].includes(code)) this.equipBait(Number(code.slice(-1)) - 1);
      return;
    }
    if (['Digit1', 'Digit2', 'Digit3'].includes(code) && this.mode === 'aim') {
      this.equipBait(Number(code.slice(-1)) - 1);
    }
  }

  equipBait(index) {
    if (index <= this.baitUnlocked) {
      this.bait = index;
      this.showBanner('Bait: ' + BAITS[index].name, 1.1);
      this.sound.coin();
    } else {
      this.showBanner(BAITS[index].name + ' is still locked — visit the shop (B)', 1.4);
      this.sound.denied();
    }
  }

  buySelected() {
    const row = shopRows(this)[this.shopIndex];
    if (!row || row.price === null) { this.sound.denied(); return; }
    if (this.coins < row.price) {
      this.showBanner('Not enough coins — catch more fish', 1.3);
      this.sound.denied();
      return;
    }
    this.coins -= row.price;
    if (row.kind === 'gear') {
      this.gear[row.id] += 1;
      this.showBanner('Bought ' + GEAR.find((g) => g.id === row.id).names[this.gear[row.id]], 1.4);
    } else {
      this.baitUnlocked = Math.max(this.baitUnlocked, row.baitIndex);
      this.bait = row.baitIndex;
      this.showBanner('Bait unlocked: ' + BAITS[row.baitIndex].name, 1.4);
    }
    this.sound.buy();
  }

  startDay() {
    this.resetDay();
    this.mode = 'aim';
    this.showBanner('Dawn on Lantern Lake', 1.8);
  }

  pressDown() {
    if (this.shot) return;
    if (this.mode === 'title') { this.startDay(); return; }
    if (this.overlay) return;
    if (this.mode === 'aim' && !this.charging) {
      this.charging = true;
      this.power = 0;
      this.chargeDir = 1;
      this.setPrompt('Release in the golden zone to land on your aim marker');
    } else if (this.mode === 'waiting') {
      this.tryHook();
    } else if (this.mode === 'caught') {
      this.mode = 'aim';
      this.bobber.active = false;
      this.setPrompt('Aim with mouse or A/D — hold SPACE to charge your cast');
    }
  }

  pressUp() {
    if (this.mode === 'aim' && this.charging && !this.overlay) this.castLine();
  }

  landingX() {
    const reach = 380 + (this.aimX - 380) * (this.power / 70);
    return Math.max(392, Math.min(1186, reach));
  }

  castLine() {
    this.charging = false;
    const targetX = this.landingX();
    const targetY = 562 - (targetX - 380) * 0.085;
    this.castFrom = { x: this.rodTip ? this.rodTip.x : 430, y: this.rodTip ? this.rodTip.y : 270 };
    this.castTo = { x: targetX, y: targetY };
    this.castT = 0;
    this.mode = 'casting';
    this.bobber.active = true;
    this.bobber.x = this.castFrom.x;
    this.bobber.y = this.castFrom.y;
    this.sound.castWhoosh();
    const err = Math.abs(this.power - 70);
    this.castQuality = err <= 7 ? 'perfect' : err <= 18 ? 'good' : 'rough';
    this.setPrompt('The bobber settles… watch for nibbles, hook on the plunge');
  }

  beginWaiting() {
    this.mode = 'waiting';
    this.biteState = 'none';
    const spot = spotAt(this.bobber.x);
    this.castSpot = spot;
    const baitSpeed = BAITS[this.bait].biteSpeed;
    const nightBonus = this.phase === 'night' ? 1 + this.gear.lantern * 0.35 : 1;
    const qualityBonus = this.castQuality === 'perfect' ? 1.35 : this.castQuality === 'good' ? 1.1 : 0.8;
    this.biteTimer = (2.6 + this.rng() * 4.6) / (baitSpeed * nightBonus * qualityBonus);
    this.nibbleTimer = 0.9 + this.rng() * 1.6;
    this.hooked = null;
    this.splash(this.bobber.x, this.bobber.y, 14, '#dff2ff');
    this.sound.splash(false);
    this.showBanner(spot.name + (this.castQuality === 'perfect' ? ' — perfect cast!' : ''), 1.2);
  }

  tryHook() {
    if (this.biteState === 'bite') {
      const perfect = this.biteWindowLeft > this.biteWindow * 0.55;
      this.startFight(perfect);
    } else if (this.biteState === 'nibble') {
      this.showBanner('Too soon — that was only a nibble', 1.3);
      this.sound.escape();
      this.biteState = 'none';
      this.biteTimer += 2.2;
      this.streak = 0;
    } else {
      this.showBanner('Nothing there yet — wait for the plunge', 1.1);
      this.sound.nibble();
    }
  }

  startFight(perfect) {
    const sp = pickSpecies(this.rng, this.castSpot.id, this.phase, this.weather, this.bait, this.gear.charm);
    const kg = rollWeight(this.rng, sp);
    this.hooked = { species: sp, kg, perfect };
    this.mode = 'fight';
    this.biteState = 'none';
    this.reelProgress = perfect ? 34 : 24;
    this.tension = perfect ? 26 : 40;
    this.fishX = this.bobber.x;
    this.fishY = this.bobber.y + 46;
    this.fishDir = this.rng() > 0.5 ? 1 : -1;
    this.fishMood = 'calm';
    this.moodTimer = 1.1 + this.rng();
    this.snapTimer = 0;
    this.reelHeld = false;
    this.clickTimer = 0;
    this.leapT = -1;
    this.sound.hookSet(perfect);
    this.splash(this.fishX, WATER_Y + 40, 22, '#ffffff');
    this.showBanner(perfect ? 'PERFECT HOOK!' : 'HOOKED!', 1.2);
    this.setPrompt('Hold SPACE / mouse to reel · release when tension screams · A/D steer against the run');
  }

  landFish() {
    const sp = this.hooked.species;
    const kg = this.hooked.kg;
    const sizeFactor = 0.7 + (kg - sp.kg[0]) / Math.max(0.01, sp.kg[1] - sp.kg[0]) * 0.9;
    const value = Math.round(sp.value * sizeFactor);
    this.streak += 1;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    const bonus = Math.round(value * Math.min(0.5, (this.streak - 1) * 0.1));
    this.coins += value + bonus;
    this.score += value + bonus + sp.rarity * 25;
    this.caught += 1;
    this.dayValue += value + bonus;
    if (sp.rarity === 3) this.legendaries += 1;
    const entry = { name: sp.name, kg, value: value + bonus, rarity: sp.rarity };
    this.log.push(entry);
    const rec = this.speciesLog[sp.id] || { count: 0, bestKg: 0 };
    rec.count += 1;
    rec.bestKg = Math.max(rec.bestKg, kg);
    this.speciesLog[sp.id] = rec;
    if (!this.best || kg > this.best.kg) this.best = { name: sp.name, kg };
    this.lastCatch = {
      species: sp, kg, value, bonus, streak: this.streak,
      perfect: this.hooked.perfect, spotName: this.castSpot.name,
    };
    this.mode = 'caught';
    this.bobber.active = false;
    this.hooked = null;
    this.tension = 0;
    this.sound.catchChime(sp.rarity);
    this.splash(320, 452, 26, '#ffd166');
    this.setPrompt('');
  }

  loseFish(reason) {
    this.mode = 'aim';
    this.bobber.active = false;
    this.hooked = null;
    this.tension = 0;
    this.streak = 0;
    this.showBanner(reason, 1.7);
    this.setPrompt('Aim with mouse or A/D — hold SPACE to charge your cast');
  }

  splash(x, y, count, color) {
    for (let i = 0; i < count; i++) {
      const a = -Math.PI / 2 + (this.rng() - 0.5) * 1.7;
      const v = 60 + this.rng() * 190;
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        r: 1.6 + this.rng() * 3.2, life: 0.55 + this.rng() * 0.5,
        maxLife: 0.9, color,
      });
    }
  }

  update(dt) {
    if (this.bannerT > 0) this.bannerT -= dt;
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 520 * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.ambientFish) {
      f.x += f.dir * f.speed * dt;
      if (f.x > 1230) f.dir = -1;
      if (f.x < 360) f.dir = 1;
    }
    if (this.overlay || this.mode === 'title' || this.mode === 'dayEnd') return;

    // The day walks from dawn to night; weather turns every half minute.
    this.dayLeft -= dt;
    this.dayT = Math.min(1, 1 - this.dayLeft / DAY_SECONDS);
    this.phase = phaseAt(this.dayT);
    this.palette = paletteAt(this.dayT);
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      this.weatherIndex = (this.weatherIndex + 1) % WEATHERS.length;
      this.weather = WEATHERS[this.weatherIndex];
      this.weatherTimer = 30 + this.rng() * 14;
      this.showBanner('Weather turns: ' + this.weather, 1.4);
    }
    if (this.dayLeft <= 0) {
      this.mode = 'dayEnd';
      this.bobber.active = false;
      this.sound.catchChime(1);
      return;
    }

    if (this.mode === 'aim') {
      const steer = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0)
        - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
      if (steer) this.aimX = Math.max(390, Math.min(1180, this.aimX + steer * 430 * dt));
      if (this.charging) {
        this.power += this.chargeDir * 78 * dt;
        if (this.power >= 100) { this.power = 100; this.chargeDir = -1; }
        if (this.power <= 0) { this.power = 0; this.chargeDir = 1; }
        this.markerX = this.landingX();
      } else {
        this.markerX = this.aimX;
        this.power = Math.max(0, this.power - 160 * dt);
      }
      this.aimSpot = spotAt(this.markerX);
    } else if (this.mode === 'casting') {
      this.castT += dt / 0.85;
      const t = Math.min(1, this.castT);
      this.bobber.x = this.castFrom.x + (this.castTo.x - this.castFrom.x) * t;
      this.bobber.y = this.castFrom.y + (this.castTo.y - this.castFrom.y) * t - Math.sin(t * Math.PI) * 150;
      if (t >= 1) {
        this.bobber.y = this.castTo.y;
        this.beginWaiting();
      }
    } else if (this.mode === 'waiting') {
      if (this.biteState === 'bite') {
        this.biteWindowLeft -= dt;
        if (this.biteWindowLeft <= 0) {
          this.biteState = 'none';
          this.streak = 0;
          this.showBanner('It spat the hook — too slow', 1.4);
          this.sound.escape();
          this.mode = 'aim';
          this.bobber.active = false;
          this.setPrompt('Aim with mouse or A/D — hold SPACE to charge your cast');
        }
      } else {
        this.biteTimer -= dt;
        this.nibbleTimer -= dt;
        if (this.nibbleTimer <= 0 && this.biteTimer > 0.7) {
          this.biteState = 'nibble';
          this.nibbleLeft = 0.45;
          this.nibbleTimer = 1.4 + this.rng() * 2.2;
          this.sound.nibble();
          this.splash(this.bobber.x, this.bobber.y, 5, '#cfeaff');
        }
        if (this.biteState === 'nibble') {
          this.nibbleLeft -= dt;
          if (this.nibbleLeft <= 0) this.biteState = 'none';
        }
        if (this.biteTimer <= 0) {
          this.biteState = 'bite';
          this.biteWindow = 0.95 + this.gear.rod * 0.14;
          this.biteWindowLeft = this.biteWindow;
          this.sound.biteBell();
          this.splash(this.bobber.x, this.bobber.y, 18, '#ffffff');
          this.setPrompt('NOW! Press SPACE or click to set the hook!');
        }
      }
    } else if (this.mode === 'fight') {
      this.updateFight(dt);
    }
  }

  updateFight(dt) {
    const sp = this.hooked.species;
    const strength = sp.fight * (0.75 + this.hooked.kg / Math.max(1, sp.kg[1]) * 0.55);
    this.moodTimer -= dt;
    if (this.moodTimer <= 0) {
      if (this.fishMood === 'calm') {
        this.fishMood = 'telegraph';
        this.fishDir = this.rng() > 0.5 ? 1 : -1;
        this.moodTimer = 0.55;
      } else if (this.fishMood === 'telegraph') {
        this.fishMood = 'run';
        this.moodTimer = 0.9 + this.rng() * 0.9;
        if (this.rng() > 0.45) {
          this.leapT = 0;
          this.sound.splash(true);
          this.splash(this.fishX, WATER_Y + 34, 20, '#ffffff');
        }
      } else {
        this.fishMood = 'calm';
        this.moodTimer = Math.max(0.7, 1.7 - strength * 0.45) + this.rng() * 0.8;
      }
    }

    const holding = this.keys.has('Space') || this.mouseHeld;
    const steer = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0)
      - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    const steeringAgainst = this.fishMood === 'run' && steer === -this.fishDir;
    const steeringWith = this.fishMood === 'run' && steer === this.fishDir;

    if (holding) {
      const reelRate = (9.2 + this.gear.rod * 2.1) * (this.fishMood === 'run' ? 0.42 : 1);
      this.reelProgress += reelRate * dt * (steeringAgainst ? 1.35 : 1);
      let tensionGain = 13 + strength * 9;
      if (this.fishMood === 'run') tensionGain += 24 * strength;
      if (steeringAgainst) tensionGain *= 0.45;
      if (steeringWith) tensionGain *= 1.5;
      tensionGain *= 1 - this.gear.line * 0.14;
      this.tension += tensionGain * dt;
      this.clickTimer -= dt;
      if (this.clickTimer <= 0) {
        this.sound.reelClick(this.tension);
        this.clickTimer = 0.13;
      }
    } else {
      this.tension -= (30 + this.gear.line * 5) * dt;
      if (this.fishMood === 'run') this.reelProgress -= 4.6 * strength * dt;
    }
    if (this.fishMood === 'run' && !holding) this.tension += 5 * strength * dt;
    this.tension = Math.max(0, Math.min(112, this.tension));
    this.reelProgress = Math.max(0, Math.min(100, this.reelProgress));

    // Fish movement: runs drag it sideways, reeling draws it toward the dock.
    const dockPull = holding ? -34 : -6;
    const runSpeed = this.fishMood === 'run' ? this.fishDir * (95 + strength * 55) : Math.sin(this.time * 1.7) * 18;
    this.fishX += (runSpeed + dockPull) * dt;
    this.fishX = Math.max(392, Math.min(1186, this.fishX));
    if (this.leapT >= 0) {
      this.leapT += dt / 0.85;
      if (this.leapT >= 1) {
        this.leapT = -1;
        this.splash(this.fishX, WATER_Y + 34, 18, '#ffffff');
        this.sound.splash(false);
      }
    }
    const leapLift = this.leapT >= 0 ? Math.sin(this.leapT * Math.PI) * 128 : 0;
    this.fishY = 528 - (this.fishX - 380) * 0.05 + Math.sin(this.time * 3.1) * 7 - leapLift;
    this.bobber.x = this.fishX + (this.fishDir > 0 ? 34 : -34);
    this.bobber.y = this.fishY - 4;

    if (this.tension >= 100) {
      this.snapTimer += dt;
      if (this.snapTimer > 0.22) this.sound.lineStrain();
      if (this.snapTimer > 0.65) {
        this.sound.snap();
        this.loseFish('The line snapped! Ease off when tension screams');
        return;
      }
    } else {
      this.snapTimer = Math.max(0, this.snapTimer - dt * 2);
    }
    if (this.reelProgress >= 100) this.landFish();
    else if (this.reelProgress <= 0.5 && this.time > 2) {
      this.sound.escape();
      this.loseFish('It shook free at the dock…');
    }
  }

  draw() {
    const ctx = this.ctx;
    drawSky(ctx, this, this.time);
    drawWater(ctx, this, this.time);
    // Ambient fish shadows under the surface.
    for (const f of this.ambientFish) {
      drawFish(ctx, f.species, f.x, f.y + Math.sin(this.time * 2 + f.phase) * 5, 0.62, f.dir, this.time * 7 + f.phase, 0.34);
    }
    // The interested shadow circling the bobber while waiting.
    if (this.mode === 'waiting') {
      const a = this.time * 1.9;
      const sx = this.bobber.x + Math.cos(a) * (this.biteState === 'bite' ? 16 : 58);
      const sy = this.bobber.y + 42 + Math.sin(a) * 13;
      drawFish(ctx, SPECIES[6], sx, sy, 0.8, Math.cos(a) > 0 ? -1 : 1, this.time * 9, 0.5);
    }
    drawDockAndAngler(ctx, this, this.time);
    if (this.mode === 'fight' && this.hooked) {
      const leaping = this.leapT >= 0 || this.fishY < WATER_Y + 26;
      drawFish(ctx, this.hooked.species, this.fishX, this.fishY, 1.08, this.fishDir, this.time * 11, leaping ? 1 : 0.92);
      if (!leaping) {
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(this.fishX, WATER_Y + 30, 58 + Math.sin(this.time * 6) * 8, 13, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    drawLineAndBobber(ctx, this, this.time);
    drawParticles(ctx, this.particles);
    if (!this.overlay && this.mode !== 'title') drawAimMarker(ctx, this, this.time);
    // Clean first screen: no HUD behind the title goal card. During a fight
    // the day log steps aside so the fish and tension meter own the frame.
    if (this.mode !== 'title') drawTopBar(ctx, this);
    if (this.mode !== 'title' && this.mode !== 'fight') drawDayLog(ctx, this);
    if (!this.overlay) drawFightMeter(ctx, this);
    if (!this.overlay && this.mode !== 'title') drawPowerMeter(ctx, this);
    if (!this.overlay) drawBanner(ctx, this);
    if (!this.overlay && this.mode !== 'title' && this.mode !== 'dayEnd') drawPrompt(ctx, this);
    if (this.mode === 'title') drawTitle(ctx, this, this.time);
    if (this.mode === 'caught') drawCatchCard(ctx, this, this.time);
    if (this.mode === 'dayEnd' && !this.overlay) drawDayEnd(ctx, this, this.time);
    if (this.overlay === 'shop') drawShop(ctx, this);
    if (this.overlay === 'log') drawLogbook(ctx, this, this.time);
    if (this.overlay === 'pause') drawPause(ctx);
  }

  frame(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    if (!this.shot) this.update(dt);
    else if (this.bannerT > 0) this.bannerT -= dt;
    this.draw();
    requestAnimationFrame((t) => this.frame(t));
  }

  // Deterministic staged states for screenshots: real game state, real render.
  stageShot(name) {
    this.resetDay();
    const seedLog = (entries) => {
      for (const [id, kg, value] of entries) {
        const sp = SPECIES.find((s) => s.id === id);
        this.log.push({ name: sp.name, kg, value, rarity: sp.rarity });
        const rec = this.speciesLog[id] || { count: 0, bestKg: 0 };
        rec.count += 1;
        rec.bestKg = Math.max(rec.bestKg, kg);
        this.speciesLog[id] = rec;
        if (!this.best || kg > this.best.kg) this.best = { name: sp.name, kg };
      }
    };
    if (name === 'cover') {
      this.dayT = 0.8; this.dayLeft = 48; this.phase = phaseAt(this.dayT); this.palette = paletteAt(this.dayT);
      this.weather = 'breeze';
      this.score = 1240; this.coins = 386; this.caught = 7; this.streak = 3; this.bestStreak = 4;
      this.dayValue = 512;
      this.gear = { rod: 2, line: 1, lantern: 1, charm: 1 };
      this.bait = 1; this.baitUnlocked = 1;
      seedLog([['reedperch', 0.7, 14], ['embercheek', 1.4, 38], ['lilydarter', 1.1, 44], ['paperkoi', 2.8, 118], ['channelpike', 3.1, 72]]);
      const sp = SPECIES.find((s) => s.id === 'gildedhart');
      this.hooked = { species: sp, kg: 6.4, perfect: true };
      this.castSpot = SPOTS[1];
      this.mode = 'fight';
      this.tension = 68; this.reelProgress = 62;
      this.fishMood = 'run'; this.fishDir = 1;
      this.fishX = 838; this.fishY = 392; this.leapT = 0.5;
      this.bobber = { active: true, x: 884, y: 386 };
      this.splash(838, WATER_Y + 30, 30, '#ffffff');
      this.showBanner('LEGENDARY ON THE LINE!', 99);
      this.setPrompt('Hold to reel — let go before the line snaps');
    } else if (name === 'title') {
      this.dayT = 0.8; this.phase = phaseAt(this.dayT); this.palette = paletteAt(this.dayT);
      this.weather = 'breeze';
      this.mode = 'title';
      this.setPrompt('');
    } else if (name === 'bite') {
      this.dayT = 0.12; this.dayLeft = 211; this.phase = phaseAt(this.dayT); this.palette = paletteAt(this.dayT);
      this.weather = 'rain';
      this.score = 210; this.coins = 132; this.caught = 3; this.streak = 2; this.dayValue = 96;
      seedLog([['candlewick', 0.2, 7], ['mudbutton', 0.5, 18], ['reedperch', 0.8, 16]]);
      this.mode = 'waiting';
      this.castSpot = SPOTS[0];
      this.bobber = { active: true, x: 512, y: 548 };
      this.biteState = 'bite';
      this.splash(512, 552, 20, '#ffffff');
      this.setPrompt('NOW! Press SPACE or click to set the hook!');
    } else if (name === 'shop') {
      this.dayT = 0.45; this.dayLeft = 132; this.phase = phaseAt(this.dayT); this.palette = paletteAt(this.dayT);
      this.weather = 'clear';
      this.score = 860; this.coins = 428; this.caught = 6; this.streak = 2; this.dayValue = 390;
      this.gear = { rod: 1, line: 1, lantern: 0, charm: 1 };
      this.baitUnlocked = 1; this.bait = 1;
      this.shopIndex = 4;
      seedLog([['embercheek', 1.2, 34], ['channelpike', 2.6, 64], ['paperkoi', 2.2, 96]]);
      this.mode = 'aim';
      this.overlay = 'shop';
      this.setPrompt('');
    } else if (name === 'log') {
      this.dayT = 0.93; this.dayLeft = 17; this.phase = phaseAt(this.dayT); this.palette = paletteAt(this.dayT);
      this.weather = 'mist';
      this.score = 1980; this.coins = 640; this.caught = 11; this.streak = 4; this.dayValue = 910;
      this.gear = { rod: 2, line: 2, lantern: 2, charm: 1 };
      this.baitUnlocked = 2; this.bait = 2;
      seedLog([['candlewick', 0.2, 7], ['reedperch', 0.8, 16], ['embercheek', 1.6, 42], ['lilydarter', 1.3, 48],
        ['paperkoi', 3.2, 132], ['channelpike', 3.8, 84], ['bellcatfish', 5.6, 168], ['mistveil', 1.9, 118]]);
      this.mode = 'aim';
      this.overlay = 'log';
      this.setPrompt('');
    }
  }
}

const canvas = document.getElementById('game');
const game = new LanterntideGame(canvas);
// Track the mouse button as a held reel input.
canvas.addEventListener('mousedown', () => { game.mouseHeld = true; });
window.addEventListener('mouseup', () => { game.mouseHeld = false; });
window.__lanterntide = game;
