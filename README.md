# Striker Cup — 11v11 Soccer: 3 Modes, 12 Teams, 12 Stadiums

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Absaa00/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Absaa00/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete 11v11 soccer game built for the [make.fun](https://make.fun)
bounty **best-soccer-game-20261207-1600** — "Make the best soccer game".
It runs in a desktop browser from static files, no network, played with
keyboard and mouse. An AI judge compares entries two at a time by their
screenshots and an outline of their source.

## What is in the game

- **11v11 full matches** on a 105×68 m pitch with two goals, a ball,
  a scoreboard and a clock. A match lasts 2:00 real time and shows
  90 match minutes; every match can end at full time.
- **3 modes**: Quick Match (one 90-minute half), Cup Final (two halves;
  a draw goes to a penalty shootout), Penalty Shootout (5 rounds each,
  then sudden death).
- **12 teams** with their own colours, ratings (82–92) and formations
  (4-4-2, 4-3-3, 3-5-2, 4-2-3-1): Azure Falcons, Crimson Wolves,
  Golden Eagles, Emerald Vipers, Violet Storm, Amber Comets,
  Silver Knights, Onyx Panthers, Coral Sharks, Jade Dragons,
  Scarlet Bulls and Royal Titans.
- **12 stadiums** with their own grass, crowd and capacity
  (41,200–68,200 seats); 6 of them play under floodlights at night.
- **Real play**: dribble, pass, shoot with power, sprint on a stamina
  bar, slide tackles (mistime one and it is a foul), goalkeeper dives,
  throw-ins, corners, goal kicks, free kicks, and a full-time stats
  panel (shots, on target, passes, possession, fouls).
- **Original everything**: idea, art, sounds and names. Sounds are
  synthesized live with WebAudio (whistle, kick, crowd) — no audio
  files, no assets, no network.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` over HTTP)
and click a mode, then pick a home team, an away team and a stadium.

- Move: WASD or arrow keys
- Pass: X, or click a spot on the pitch
- Shoot: Space (hold for power in the shootout, time the power bar)
- Sprint: Shift (drains stamina)
- Slide tackle: C (a mistimed tackle is a foul and a free kick)
- Switch player: Q or Tab
- Penalties: arrows aim, Space shoots
- R rematch, M menu

## How it is built

- `main.ts` (Node 22, standard library only) renders the 4 screenshots
  from the game's own drawing code through a small software canvas and
  writes `dossier.json` with the kit SDK. It is deterministic: run it
  twice and every output byte is identical.
- `game/soccer.mjs` — the whole match: 12 teams, 12 stadiums, 3 modes,
  physics, AI, and all drawing (one 5×7 pixel font, so the game looks
  the same in the browser and in the screenshots).
- `game/boot.mjs` — browser wiring: canvas, keyboard + mouse, WebAudio
  sounds, menus and the game loop.
- `game/index.html` — the playable game as static files.
- `screenshots/` — 4 real renders of the game's own code: kickoff,
  attack on goal, penalty shootout, full time.
- `vendor/makefun-game.ts` — copied from the kit, unchanged.

## License

MIT — see [LICENSE](LICENSE).
