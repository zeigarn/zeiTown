[Türkçe](README.tr.md)

# ZeiTown

A board game for two to eight at one table: 21 real towns of Turkey, made as a miniature. You buy towns, raise them house by house and live off the visitors. The calendar ends the game, not exhaustion. People share one screen; computer players take the other seats. Turkish and English.

![The table](docs/stage-2/03-deed-1440x900.jpg)

[Play it in the browser](https://demirkaan.com/projects/zeitown)

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/, relative paths: serve it from any folder
npm test         # rules, ledger, kept games, words, dice, and 12,000 games for fairness (about a minute)
npm run lint
npm run sim      # balance: thousands of games between computer players
npm run models   # builds public/models from tools/models, about half a minute
```

Whole games by keyboard, on the built page (needs Google Chrome):

```bash
npm run build && npx vite preview --port 5198 &
npm run play
```

## How to play

1. Throw the dice and walk. A glass of tea makes it one step more or one less.
2. A free town is for sale: hold the button to stamp the deed. In somebody's town you pay.
3. Two towns of a family carry two houses each, all three carry three and then the landmark.
4. The market comes to another family every day; its rents double. A glass of tea invites it to yours for tomorrow, and the stallholders pay you for it.
5. Harbours have a ferry, the bus station a coach, the inn cheap craftsmen, the tea garden tea.
6. Short of cash, sell houses or pawn towns. Who cannot pay is out.
7. After the last day whoever is worth most wins.

The game is saved after every move, in the browser. `?lang=tr` or `?lang=en` picks the language.

The keyboard is enough: Tab and Enter, Escape closes a panel. The menu has sound, music, pace and less motion; it follows the system's setting for reduced motion at first.

## Code

- `src/town/` — board, rules, computer players, keeping a game; pure functions, every coin booked against the bank.
- `src/scene/` — the material, light, lens and loading (three.js).
- `src/play/` — figures, dice, camera, sounds, words and the interface. `table.ts` plays the log of the rules on the table.
- `tools/models/` — towns, figures and board, modelled in code. `tools/film.mjs` takes stills and films, `tools/play.mjs` plays by keyboard, `tools/sounds.mjs` cuts the recordings, `tools/logo.mjs` draws the logo (`docs/brand/`).
- `look.html` — a bench for looking at one town, side or figure.

The design and the numbers: `docs/DESIGN.md`. Where every sound comes from: `CREDITS.md`. `docs/REVISION.md` describes the earlier game (October 2026), which is in the history before this one.

## License

PolyForm Noncommercial License 1.0.0, see `LICENSE`: use, change and share the code for any noncommercial purpose. Selling it, or using it for a business, needs written permission. The Zeigarn typefaces, the name and the icon are not covered: see `src/assets/fonts/Zeigarn-FONT-LICENSE.txt`.
