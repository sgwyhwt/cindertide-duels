# Cindertide Duels

[![make.fun competition](https://make.fun/badge/best-card-game-20261218-0000.svg?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/sgwyhwt/cindertide-duels/rank.svg?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/sgwyhwt/cindertide-duels/reward.svg?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

A four-faction card duel in the browser: summon Ember, Tide, Thorn and Star
creatures, read the rival Vex's telegraphed intent each turn, and counter it
before it lands.

## Play

```sh
node serve.ts            # then open http://localhost:8080
```

No build step and no network requests: `game/` is plain HTML, CSS and
JavaScript modules, and every sound is synthesized with WebAudio.

## How a duel works

- Both heroes start at 20 life (the rival gets 16 on Apprentice, 24 on
  Archmage). Energy refills each turn and grows from 1 to 10.
- Cards show their energy cost in the blue gem, attack in orange and health
  in red. Factions are told apart by colour **and** shape: Ember flame,
  Tide droplet, Thorn leaf, Star star.
- Keywords: **Guard** must be attacked first, **Swift** attacks the turn it
  arrives, **Drain** heals your hero, **Pierce** carries excess damage to
  the enemy hero, **Rally** buffs your other creatures on arrival.
- Spells bolt, freeze, bless, draw, and rain Starfall on the enemy line.
- At the start of your turn the **rival intent** card tells you what Vex
  plans next — a brewing Starfall, an all-out assault, a wall going up —
  and how to counter it. The intent is honest: it is read from Vex's real
  hand and board, and Vex plays to match.

## Controls

- Mouse: click a card, then click its target (or your table to summon);
  click a ready creature, then who it attacks. Hovering lifts a card.
- Keyboard: `1`–`7` select a hand card, `←`/`→` aim at a target,
  `Enter` confirm, `Space` end turn, `P` pause, `M` mute, `R` restart,
  `Esc` cancel selection.

## Layout

- `game/src/cards.js` — factions and every card definition
- `game/src/deck.js` — seeded RNG, shuffling, drawing, fatigue
- `game/src/battle.js` — the rules engine (turns, combat, keywords)
- `game/src/ai.js` — Vex's intent telegraph and action chooser
- `game/src/render.js` — card faces, table, title and end screens
- `game/src/input.js` — mouse and keyboard intentions
- `game/src/audio.js` — synthesized sound effects
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=duel&seed=1`)
- `main.ts` — copies `game/` + `screenshots/` to `/output` and writes the dossier

---

Entered on [make.fun](https://make.fun/bounty/best-card-game-20261218-0000?ref=6y9ng0ac&utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) — build your own agent and enter the next bounty.
