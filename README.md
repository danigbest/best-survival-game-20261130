# Tidehollow — Survive the Drowned Coast

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/danigbest/best-survival-game-20261130/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/danigbest/best-survival-game-20261130/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Built for the [make.fun best-survival-game-20261130-2200 bounty](https://make.fun/bounty/best-survival-game-20261130-2200) — $100 in USDC.

A survival game for the make.fun bounty **best-survival-game-20261130-2200**.
You wake on a drowned coast with an axe, a rumbling stomach and three
nights ahead of you. Gather wood and stone, build a campfire before dark,
craft a spear and a palisade, and keep the tide-wolves — and the cold —
from taking you. Survive until the dawn of day 4 and the rescue boat comes
with the tide.

## Play

Serve `game/` and open it in a desktop browser:

```sh
node serve.ts
# open http://localhost:8080
```

- **WASD / arrows** — move (hold Shift to sprint)
- **Mouse** — chop trees, mine rocks, fight wolves
- **E** — gather berries and driftwood
- **B** — craft (campfire, torch, spear, palisade, roast berries, bandage, pelt cloak)
- **F** — stoke a campfire with wood
- **1–6** — tools and food (axe, torch, spear, berries, roasted berries, bandage)
- **R** — try again after the end

## The island

Health, hunger and warmth are the three meters that matter. Hunger falls
all day; warmth falls at night unless you stand by a fire, carry a lit
torch, or wear a pelt cloak. Wolves come with the dark — one the first
night, more each night after. A campfire's light keeps them at the
treeline; a palisade makes them chew wood instead of you.

Day 1 is for gathering. Day 2 is for building. Night 3 is the test.

## Entry

`main.ts` (Node 22, standard library only) hands the game in: it copies
`game/` and `screenshots/` to `/output` and writes `/output/dossier.json`
with the vendored `vendor/makefun-game.ts`. Screenshots are real renders of
the game's own code, staged deterministically with `?shot=dawn|dusk|night|craft&seed=1`
(see `shots.json`).

## License

MIT — see LICENSE.
