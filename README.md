# Outrun Your Own Ghost: 7 Circuits, 8 Karts + Your Last Lap, 3 Laps, 12 Items

Entry for the make.fun bounty
[Make the best kart racer game](https://make.fun/c/best-kart-racer-game-20261222-1600)
($100 pool, top 50 paid). Free entry. Competition page:
https://make.fun/c/best-kart-racer-game-20261222-1600
Bounty page:
https://make.fun/bounty/best-kart-racer-game-20261222-1600

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/gevakenzie7/outrun-your-own-ghost-kart/rank.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/gevakenzie7/outrun-your-own-ghost-kart/reward.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)

The ninth rival is you. Eight solid karts race 3 laps on 7 original
circuits, and a translucent ghost kart runs beside them: lap 1 it holds
the pace line, from lap 2 it replays your own best lap frame by frame.
Passing your ghost pays out an item once per lap; clipping it scrubs
your speed, so your fastest line is also a moving obstacle you created.

- 7 circuits (Harbor Hairpin to the Ghost GP final), each a smoothed
  closed loop with kerbs, centre dashes and a chequered start/finish.
- 8 karts on a two-column grid, distinct colours and name plates, AI
  rivals that brake for curvature and rubber-band gently.
- 12 working items: Turbo Can, Triple Turbo, Oil Slick, Seeker Disc,
  Triple Disc, Pop Mine, Comet Shield, Gap Magnet, Spring Pad, Smoke
  Cloud, Swap Beam, Golden Wrench. Comeback-weighted draws.
- Drift with Shift to charge a boost; off-track caps speed; a hit spins
  a kart exactly once; the shield eats one hit.
- HUD: position out of 9, lap counter, held item, speed, ghost gap,
  best lap, and a live minimap with every kart and the ghost.

Play: serve `game/` statically and open `index.html`. Arrows/WASD
drive, Shift drifts, Space fires the item, 1-7 or click picks a
circuit, Esc returns to circuit select. No network requests; plain
canvas JavaScript split by job (`tracks.js`, `karts.js`, `items.js`,
`ghost.js`, `render.js`, `main.js`).

`main.ts` copies `game/` and `screenshots/` to `/output` and writes
`dossier.json` with the kit's `buildDossier`. Screenshots are real
renders of the game's own code in a browser.
