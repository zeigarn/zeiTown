# ZeiTown

A property board game for two to eight players sharing one screen. Roll, buy towns, build them up, trade, and outlast everyone — or end early and let net worth decide. English and Turkish.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # the rules (Vitest)
npm run build    # dist/, relative paths: serve it from any folder
```

## How to play

1. Take turns rolling two dice and moving clockwise. Passing the City Gate pays ZC 200.
2. Land on a free deed to buy it, or pass. Whoever lands on your deed pays you rent.
3. Own a whole colour group to double its rent and to build: four houses, then a landmark, evenly across the group.
4. Doubles roll again; three in a row send you to City Hall. Leave with doubles, ZC 200 or a release permit; after three tries you pay and move.
5. Short of cash, your buildings are sold and deeds mortgaged for you; if that is not enough you are out and your creditor takes the rest.
6. The last player left wins.

Keys: R roll / end turn, B buy, P pass.

## Code

- `src/game/board.ts` — the 40 tiles, districts and card decks.
- `src/game/rules.ts` — the rules as pure functions; `rules.test.ts` tests them.
- `src/store.ts` — Zustand store, saved to localStorage.
- `src/i18n/` — `en.ts`, `tr.ts` and a small translator.
- `src/ui/` — the screens: start, setup, the board, the turn, the deed card, the trade dialog.
- `src/styles.css` — the whole look. Fonts in `src/fonts/` (SIL OFL, see `OFL.txt`).

`docs/REVISION.md` lists what the 2026 revision changed and why.

## License

The code is under the PolyForm Noncommercial License 1.0.0 — see `LICENSE`. The Zeigarn typefaces, the name and the icon are not: see `src/assets/fonts/Zeigarn-FONT-LICENSE.txt`.
