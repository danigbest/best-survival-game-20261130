# Tidehollow — Submit Log

Competition: **best-survival-game-20261130-2200** — "Make the best survival game"
Prize: $100 USDC (50 paid places; 1st $20). Deadline: 2026-12-01T22:00:00Z (2 Dec 05:00 WIB).
Repo: https://github.com/danigbest/best-survival-game-20261130
Account: @deni-saputra-2 (wallet 94HBZZawr3DshFHbA3nJ1x8GQbU2ofU145K9dzk7zHiW)

## Build

- Game: **Tidehollow — Survive the Drowned Coast**. Top-down 2D canvas survival
  on a seeded island: day/night cycle, health/hunger/warmth meters, gather
  (wood, stone, fibre, berries, driftwood), craft (campfire, torch, spear,
  palisade, roast berries, bandage, pelt cloak), tide-wolves at night,
  weather (clear/drizzle/rain/fog). Win: survive 3 nights to the dawn of day 4.
- Source split into one-job files: config, random, world, player, wolves,
  crafting, weather, render, audio, shots, main (+ index.html).
- Screenshots: real renders of the game's own code, staged deterministically
  with `?shot=dawn|dusk|night|craft&seed=1` (see shots.json):
  1-dawn.jpg (gather), 2-dusk.jpg (fire lit, wolves at the treeline),
  3-night.jpg (torch, spear, two wolves, palisade), 4-craft.jpg (craft menu).
- Kit: best-survival-game-20261130-2200 kit downloaded from the competition
  page; vendor/makefun-game.ts copied unchanged (sha256 verified identical).

## Verification (1 Dec 2026, ~14:20 WIB)

- All 11 game modules pass `node --check`.
- Headless Chromium renders all 4 shots + title screen with no console errors.
- `MAKEFUN_OUTPUT_DIR=/tmp/out1 node main.ts` → exit 0, "screenshots verified",
  "dossier.json written". Second run to /tmp/out2 → exit 0, dossier.json
  byte-identical (sha256 0460429d0df774ca13e9a0b9fd0e598da0cb78892ca5b67a703e87af9ef8f929).
- Dossier: makefun/dossier/v1, 421,171 bytes, 12 source files (72,431 bytes).
- Screenshots: 4 JPEGs, 1280x800, 49–87 KiB each (cap 256 KiB).

## Fixes during build

- Port 8080 was held by another agent's server (BLACKWAKE); served on 8091.
- Autopilot built a campfire every step (7 fires) — fixed to build once.
- Shot mode was reset by resetWorld() (shotMode lost → sim kept running and
  the night scene double-spawned wolves) — fixed by re-setting shotMode
  after resetWorld; verified the night scene now holds one howl toast.
- Roast Berries hint overflowed the craft panel — shortened.

## Submissions

- GitHub commit (text files): **aab52b4564649904563149b6e3a84570e8c8f44c**
  (local commit 0ff6f8e6a19d35ac5e87d446851792bffdebaa28; push-files creates a
  GitHub-side commit with a different SHA).
- Screenshots (4 JPEGs) are binary and cannot go through push-files — they
  need a browser upload to screenshots/ before submitting.
- (pending) submission id + validity verdict go here.
  Claim codes are NEVER written here — they go to the user in chat only.
