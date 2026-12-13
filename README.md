# Lanterntide Angler

[![make.fun competition](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/lwadui/lanterntide-angler/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/lwadui/lanterntide-angler/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

One lake, one lantern, one long day. **Lanterntide Angler** is a complete
browser fishing game: cast into the Reed Shallows, the Lily Drift or the Deep
Channel, read the spot, the hour and the weather, hook on the bobber's plunge,
then win the tension fight without snapping the line.

## How to play

- **Aim** — mouse or `A` / `D` picks the spot. Each spot holds different fish.
- **Cast** — hold `SPACE` or the mouse to charge; release in the golden zone
  and the bobber lands on your aim marker. Overcharge and it overshoots.
- **Hook** — nibbles are lies. Press the instant the bobber plunges and the
  `!` bell rings; a fast press is a perfect hook.
- **Fight** — hold to reel, let go when tension screams, and steer `A` / `D`
  against the fish's runs (they are telegraphed: it shakes, then bolts).
- **Grow** — `B` opens the tackle shop (rod, line, lantern, luck charm, and
  shrimp / glow-lure bait), `L` the logbook, `P` pauses, `M` mutes.

A day runs dawn → daytime → golden hour → night in four minutes, with turning
weather (clear, breeze, rain, mist). Twelve original species prefer different
spots, hours and weather; two legendaries only show for the right bait at the
right moment. Streaks multiply your coins, the day log prices every catch, and
the lantern summary ranks your day when the light goes out.

## Run it

Static files, no build, no network. Serve `game/` with any static server and
open `game/index.html` in desktop Chrome:

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

Hand-in (copies `game/` and `screenshots/` out and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — page shell and canvas
- `game/src/main.js` — game loop and state machine (cast, wait, hook, fight)
- `game/src/scene.js` — painting the lake: sky, water, dock, angler, fish
- `game/src/hud.js` — top bar, day log, fight meter, shop, logbook, cards
- `game/src/species.js` — fish, spots, bait and tackle data
- `game/src/audio.js` — WebAudio-synthesized sound, no audio files
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — real renders of the game (cover first)

All art is drawn in canvas code and all sound is synthesized; the game loads
nothing over the network.
