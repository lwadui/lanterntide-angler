// species.js — the lake's fish, the three casting spots, and the tackle shop catalogue.
// Every species prefers a spot, a time of day and a weather; reading those three
// signals (and picking the right bait) is how the rare ones are found.

export const SPOTS = [
  { id: 'reeds', name: 'Reed Shallows', x0: 370, x1: 610, hint: 'small, quick fish at dawn' },
  { id: 'lilies', name: 'Lily Drift', x0: 610, x1: 870, hint: 'colourful fish, calm water' },
  { id: 'deep', name: 'Deep Channel', x0: 870, x1: 1190, hint: 'heavy fish, hard fights' },
];

export function spotAt(x) {
  for (const s of SPOTS) if (x >= s.x0 && x < s.x1) return s;
  return x < SPOTS[0].x0 ? SPOTS[0] : SPOTS[SPOTS.length - 1];
}

// rarity: 0 common, 1 uncommon, 2 rare, 3 legendary
// shape: body proportions for the painter (length, depth, tail, fin, pattern)
export const SPECIES = [
  { id: 'candlewick', name: 'Candlewick Minnow', rarity: 0, spot: 'reeds', time: 'any', weather: 'any',
    kg: [0.05, 0.3], value: 6, fight: 0.35, body: '#f2c14e', belly: '#fff3cf', fin: '#d98a2b', pattern: 'stripe', len: 46, depth: 0.34 },
  { id: 'reedperch', name: 'Reed Perch', rarity: 0, spot: 'reeds', time: 'dawn', weather: 'any',
    kg: [0.2, 0.9], value: 12, fight: 0.5, body: '#7fb069', belly: '#e9f5db', fin: '#4c7a3f', pattern: 'bars', len: 62, depth: 0.42 },
  { id: 'mudbutton', name: 'Mudbutton Loach', rarity: 0, spot: 'reeds', time: 'any', weather: 'rain',
    kg: [0.15, 0.7], value: 14, fight: 0.45, body: '#9c6644', belly: '#e6ccb2', fin: '#7f5539', pattern: 'spots', len: 70, depth: 0.26 },
  { id: 'embercheek', name: 'Embercheek Bream', rarity: 1, spot: 'lilies', time: 'day', weather: 'clear',
    kg: [0.5, 1.8], value: 30, fight: 0.65, body: '#e07a5f', belly: '#ffe8d6', fin: '#b34a2e', pattern: 'cheek', len: 78, depth: 0.5 },
  { id: 'lilydarter', name: 'Lily Darter', rarity: 1, spot: 'lilies', time: 'day', weather: 'breeze',
    kg: [0.4, 1.4], value: 36, fight: 0.8, body: '#3d8bfd', belly: '#d6ecff', fin: '#1d5fb8', pattern: 'stripe', len: 84, depth: 0.32 },
  { id: 'paperkoi', name: 'Paperlantern Koi', rarity: 2, spot: 'lilies', time: 'golden', weather: 'clear',
    kg: [1.2, 3.6], value: 95, fight: 0.9, body: '#f6f1e7', belly: '#ffffff', fin: '#e4572e', pattern: 'patches', len: 104, depth: 0.4 },
  { id: 'channelpike', name: 'Channel Pike', rarity: 1, spot: 'deep', time: 'any', weather: 'any',
    kg: [1.0, 4.2], value: 55, fight: 1.15, body: '#5a7d5a', belly: '#dfe8cf', fin: '#33502f', pattern: 'spots', len: 118, depth: 0.28 },
  { id: 'bellcatfish', name: 'Bell Catfish', rarity: 2, spot: 'deep', time: 'night', weather: 'any',
    kg: [2.5, 8.0], value: 120, fight: 1.3, body: '#4a4e69', belly: '#c9cbe0', fin: '#2c2f45', pattern: 'whiskers', len: 126, depth: 0.36 },
  { id: 'raincloak', name: 'Raincloak Trout', rarity: 2, spot: 'deep', time: 'any', weather: 'rain',
    kg: [1.4, 4.8], value: 110, fight: 1.25, body: '#6a8eae', belly: '#eaf2f8', fin: '#3e5c76', pattern: 'spots', len: 112, depth: 0.34 },
  { id: 'mistveil', name: 'Mistveil Eel', rarity: 2, spot: 'lilies', time: 'dawn', weather: 'mist',
    kg: [0.8, 2.6], value: 105, fight: 1.05, body: '#a8dadc', belly: '#f1faee', fin: '#457b9d', pattern: 'stripe', len: 132, depth: 0.2 },
  { id: 'moonbell', name: 'Moonbell Drifter', rarity: 3, spot: 'deep', time: 'night', weather: 'mist',
    kg: [3.0, 7.5], value: 320, fight: 1.5, body: '#cdb4f6', belly: '#f5efff', fin: '#8e6cc8', pattern: 'glow', len: 120, depth: 0.44 },
  { id: 'gildedhart', name: 'Gilded Hart Carp', rarity: 3, spot: 'lilies', time: 'golden', weather: 'breeze',
    kg: [4.0, 9.5], value: 380, fight: 1.65, body: '#f4b942', belly: '#fff0c9', fin: '#c77d0a', pattern: 'glow', len: 128, depth: 0.42 },
];

export const RARITY_NAMES = ['Common', 'Uncommon', 'Rare', 'Legendary'];
export const RARITY_COLORS = ['#b8c4ce', '#7fd08c', '#6cb8ff', '#ffc94d'];

// Weighted pick: spot match is the base, time/weather/bait bend the odds toward rarity.
export function pickSpecies(rng, spotId, phase, weather, baitTier, luck) {
  const weights = SPECIES.map((sp) => {
    let w = [100, 42, 13, 3.2][sp.rarity];
    if (sp.spot === spotId) w *= 3.4; else w *= 0.35;
    if (sp.time === phase) w *= 2.6; else if (sp.time !== 'any') w *= 0.45;
    if (sp.weather === weather) w *= 2.4; else if (sp.weather !== 'any') w *= 0.5;
    if (sp.rarity >= 2) w *= 1 + baitTier * 0.85 + luck * 0.35;
    if (sp.rarity === 3 && baitTier < 2) w *= 0.25;
    return w;
  });
  let total = 0;
  for (const w of weights) total += w;
  let roll = rng() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[0];
}

export function rollWeight(rng, sp) {
  const t = Math.pow(rng(), 1.6); // big ones are rare even inside a species
  return sp.kg[0] + (sp.kg[1] - sp.kg[0]) * t;
}

export const BAITS = [
  { name: 'Worm', tier: 0, price: 0, biteSpeed: 1.0, desc: 'honest bait for honest fish' },
  { name: 'River Shrimp', tier: 1, price: 90, biteSpeed: 1.35, desc: 'bites come faster, rares notice' },
  { name: 'Glow Lure', tier: 2, price: 260, biteSpeed: 1.6, desc: 'legendaries cannot resist it' },
];

// Shop rows: level-based gear plus the two bait unlocks.
export const GEAR = [
  { id: 'rod', name: 'Rod', max: 4, prices: [0, 70, 160, 340],
    names: ['Bamboo Rod', 'Willow Rod', 'Carbon Rod', 'Lantern Rod'],
    desc: 'reel faster, wider hook window' },
  { id: 'line', name: 'Line', max: 4, prices: [0, 60, 140, 300],
    names: ['Twine Line', 'Braided Line', 'Silk Line', 'Moonthread Line'],
    desc: 'tension climbs slower, snaps later' },
  { id: 'lantern', name: 'Lantern', max: 3, prices: [0, 80, 200],
    names: ['No Lantern', 'Paper Lantern', 'Bright Lantern'],
    desc: 'night bites come quicker' },
  { id: 'charm', name: 'Luck Charm', max: 3, prices: [0, 110, 280],
    names: ['No Charm', 'Shell Charm', 'Jade Charm'],
    desc: 'rare fish weigh your odds kindly' },
];
