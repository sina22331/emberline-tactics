# Emberline — Lanterns of the Ashen Vale

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/sina22331/emberline-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/sina22331/emberline-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A turn-based tactics game: five lantern-keepers push the ash-wraiths back
across a burning vale. **6 maps · 5 classes · 9 abilities · endless skirmish.**

Every blow shows its odds before you commit — damage, hit %, crit %, and each
modifier itemised (forest cover, high ground, flank, mark, blessing, long
shot). Abilities combine: Sella marks prey for the whole warband, Odric soaks
wraiths in lantern oil and any fire ignites it, Wren shoves wraiths into
rivers and ember vents, Brann's Shield Wall guards her neighbours, and Mira
mends, blesses and blinds with lantern light. Enemy intent lines telegraph
whom each wraith means to strike, so the enemy phase is a plan you can read,
not a dice roll you endure. Fallen heroes always return — wounded, never
lost — and levels and relic gear persist across the campaign.

## Run it

Static files, no build step, no network. Serve the `game/` folder with any
static server and open it in desktop Chrome:

```
node serve.ts          # then open http://localhost:8080
```

`main.ts` is the make.fun entry program: it copies `game/` and
`screenshots/` to the output directory (`MAKEFUN_OUTPUT_DIR`, default
`/output`) and writes `dossier.json` via the vendored `buildDossier`.

Deterministic runs: append `?seed=20261213`. Screenshot poses:
`?shot=cover|preview|campaign|victory&seed=20261213`.

## Controls

- **Mouse**: click a hero, click a blue tile to move (terrain costs apply:
  forest and hills cost 2, rivers block), then **Attack** or an ability.
  Red outlines are reach; hover or click a wraith for the full damage
  preview, click again or press **Strike** to commit. **E** / End Turn
  hands over to the wraiths.
- **Keyboard**: arrows/WASD move the cursor, Enter selects and confirms,
  Tab cycles heroes, 1–3 trigger abilities, Space waits, Esc cancels,
  H help, M mute.

## How a battle works

Player phase: each hero may move once and act once, in any order. Then the
wraiths move and strike in speed order, following the intent they telegraphed
(they favour kills, the wounded, and your mender). Terrain matters: pinewood
gives −20% cover, ruins −10%, hills +15% hit, +2 damage and +1 range, ember
shrines heal and bless, ember vents burn whoever stands on them. Clear every
wraith (or silence the Ashen Cantor on map 6) to win; if the warband falls,
retry with levels and relics intact. After map 6, endless skirmish waves
scale forever.

## Layout

- `game/index.html` — the page; everything is drawn on one canvas.
- `game/src/classes-and-enemies.js` — 5 classes, 5 wraith kinds, 9 abilities, relics.
- `game/src/maps-and-terrain.js` — terrain rules, 6 hand-made maps, skirmish generator.
- `game/src/pathfinding.js` — Dijkstra move ranges with terrain costs, range rings.
- `game/src/combat-preview.js` — the itemised odds and miss reasons.
- `game/src/enemy-ai.js` — wraith planning and intent telegraphs.
- `game/src/render-board.js` / `render-units.js` / `render-ui.js` — vale, silhouettes, panels and screens.
- `game/src/campaign-and-roster.js` — roster, XP/levels, gear, spawning.
- `game/src/audio.js` — procedural WebAudio (no audio files). `input.js`, `main.js` — input and the conductor.

All art and sound are procedural; there are no external assets, fonts, or
network requests. MIT licensed.
