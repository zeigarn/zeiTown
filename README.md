# ZeiTown

A property board game for two to eight players sharing one screen. Roll, buy towns, build them up, trade, and outlast everyone — or end early and let net worth decide. English and Turkish.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # the rules (Vitest)
npm run build    # dist/, relative paths: serve it from any folder
```

## The new table

ZeiTown is being made anew: a miniature on a table, 21 Turkish towns, its own rules. The rules and the computer players are complete (`src/town`), and the first side of the table is finished to look at, hear and play: two rounds in the middle of a game.

```bash
npm run slice    # http://localhost:5199/slice.html
npm run sim      # balance: thousands of games between computer players
npm run models   # builds public/models from tools/models, about half a minute
```

`slice.html?free` leaves the dice to luck instead of the laid-down throws, `?lang=tr` or `?lang=en` picks the language. The design and the numbers: `docs/DESIGN.md`. Where every sound comes from: `CREDITS.md`.

Until the other three sides are done, `index.html` is still the earlier game described below.

## How to play the earlier game

1. Take turns rolling two dice and moving clockwise. Passing the City Gate pays ZC 200.
2. Land on a free deed to buy it, or pass. Whoever lands on your deed pays you rent.
3. Own a whole colour group to double its rent and to build: four houses, then a landmark, evenly across the group.
4. Doubles roll again; three in a row send you to City Hall. Leave with doubles, ZC 200 or a release permit; after three tries you pay and move.
5. Short of cash, your buildings are sold and deeds mortgaged for you; if that is not enough you are out and your creditor takes the rest.
6. The last player left wins.

Keys: R roll / end turn, B buy, P pass.

## Code

The new table:

- `src/town/` — board, rules, computer players; pure functions, every coin booked against the bank.
- `src/scene/` — the material, light, lens and loading (three.js).
- `src/slice/` — figures, dice, camera, sounds, words and the interface.
- `tools/models/` — towns, figures and board, modelled in code. `tools/film.mjs` takes stills and films, `tools/play.mjs` plays by keyboard, `tools/logo.mjs` draws the logo (`docs/brand/`).

The earlier game:

- `src/game/board.ts` — the 40 tiles, districts and card decks.
- `src/game/rules.ts` — the rules as pure functions; `rules.test.ts` tests them.
- `src/store.ts` — Zustand store, saved to localStorage.
- `src/i18n/` — `en.ts`, `tr.ts` and a small translator.
- `src/ui/` — the screens: start, setup, the board, the turn, the deed card, the trade dialog.
- `src/styles.css` — the whole look. Fonts in `src/fonts/` (SIL OFL, see `OFL.txt`).

`docs/REVISION.md` lists what the 2026 revision changed and why.

## License

The code is under the PolyForm Noncommercial License 1.0.0 — see `LICENSE`. The Zeigarn typefaces, the name and the icon are not: see `src/assets/fonts/Zeigarn-FONT-LICENSE.txt`.
