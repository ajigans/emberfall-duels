# Emberfall Duels

A complete, original card game for the make.fun bounty
`best-card-game-20261218-0000` ("Make the best card game", $100 for 50 places).

You are the Embercaller. Across the felt sits the Ash Warden. Reduce its
30 life to 0 before it does the same to you.

- **Four elements**, told apart by colour *and* shape: Ember (flame),
  Wave (drop), Thorn (leaf) and Stone (gem).
- **Creatures** with readable cost, attack and health, and keywords that
  combo: **Rush** attacks at once, **Guard** must be attacked first,
  **Shield** ignores one hit, **Drain** heals you for its damage.
- **Spells** that change the maths: Spark Bolt, Thorn Snare, Healing Rain,
  Ember Nova (2 to every enemy creature) and Second Dawn.
- **Ember** grows by 1 each turn (up to 8) and refills — every hand is a
  choice between one big creature and two small answers.
- **A readable opponent**: the Warden acts one visible step at a time and
  its intent is announced in the centre banner, so you can plan counters.
- Title screen, table with both hands, win and loss screens, particles,
  floating damage, card lunges and a tiny WebAudio synth. No assets, no
  network requests.

## Play

Static files, no build step. Serve the folder and open the game:

```sh
node serve.ts          # then open http://localhost:8080
```

or open `game/index.html` through any static HTTP server in desktop Chrome.

**Mouse:** click a glowing hand card to play it, click a ready creature then
a target to attack, click END TURN.
**Keyboard:** `1`–`7` select a hand card, `Enter` play/confirm, `Tab`/arrows
choose an attacker, `E` end turn, `H` help, `R` restart, `Esc` cancel.
`?seed=N` deals a fixed game.

## Layout

- `game/index.html` — the page; loads `game/src/main.js`
- `game/src/cards.js` — elements and the card pool
- `game/src/rules.js` — duel rules and the Ash Warden's brain
- `game/src/render.js` — canvas table, cards, heroes, screens, fx
- `game/src/input.js` — mouse + keyboard
- `game/src/audio.js` — WebAudio synth sound effects
- `game/src/shots.js` — staged screenshot scenes (`?shot=title|table|win|loss`)
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` with `vendor/makefun-game.ts`

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/ajigans/emberfall-duels/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/ajigans/emberfall-duels/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

Bounty page: https://make.fun/bounty/best-card-game-20261218-0000
