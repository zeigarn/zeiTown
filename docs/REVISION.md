# ZeiTown — revision (2026-10)

Revised the way Focus Timer was, with the same approved defaults: its own calm identity (not the zeigarn pixel world), no claims the app cannot back up, nothing loaded from third parties. Branch `revision`.

## What was wrong

1. **Rules bugs**
   - A card that moved the player (Advance to the City Gate, Rail contract, Foggy pass, New tram line) never resolved the tile it moved them to: no rent, no offer to buy, no second card.
   - A "go to City Hall" card drawn after doubles still gave another roll; leaving City Hall with doubles did too.
   - Any shortfall was instant bankruptcy: a player with ZC 10 and four deeds was out without selling or mortgaging anything. When the last opponent went bankrupt paying rent, tax or the City Hall fee, the game carried on (the winner was declared on one code path only).
   - No end of turn: the turn passed as soon as a roll resolved, so the Actions panel (upgrade, mortgage, redeem) acted on the *next* player, and only on the tile they stood on.
   - A "Rehine Al" (take as pledge) button let the active player take any deed from anyone for free; its labels were hard-coded Turkish in the English UI.
   - The card decks were never shuffled: every game drew the same cards in the same order.
   - Buildings could not be sold and did not have to be built evenly.
   - React hooks ran after an early return in the board component; a reload lost the game.
   - Every card played `card-flip.wav`, which does not exist (404).
2. **Third parties**: Plus Jakarta Sans and Material Symbols from Google Fonts; the setup screen's background image from `lh3.googleusercontent.com` (382 KB). The portfolio demo also loaded the Tailwind development CDN on top of the compiled CSS.
3. **Weight**: eight 500 px token PNGs (1.1 MB) shown at 28–40 px.
4. **Phone**: the 11 × 11 board with 80 px corners squeezed into 390 px — labels on top of each other; then a long column of glass cards.
5. **Template look**: dark navy gradients, a blue primary, blurred glass cards with soft shadows, a centred hero card with glowing blobs.
6. **Copy**: "Offline Ready" (there is no service worker), "Story Mode Coming Soon", unused "Leaderboard" and "Settings"; the how-to named Monopoly; town names without Turkish letters (Cesme, Kas, Urgup); jail called "City Hall" in English but "Hapse Gir" in Turkish; several log lines only in English.
7. **Accessibility**: the 40 tiles were plain `div`s; no way to play from the keyboard; overlays were not dialogs; low-contrast 9 px labels.

## The new app

- **Rules** in `src/game/rules.ts`: pure functions (dice and shuffles come in as arguments), so they are tested without a browser. `npm test` runs 28 Vitest tests, including a 2,000-turn random game that checks money and ownership stay consistent.
- **Turn**: Roll → Buy or Pass → End turn, or roll again after doubles. On your turn you can build, sell a building, mortgage or redeem any of your deeds: pick its tile on the board or its chip in the player list. Three doubles in a row, a City Hall card or the corner send you to City Hall and end the turn. To leave: doubles (move, no extra roll), pay ZC 200, or a release permit; after three tries you pay and move.
- **Debts**: when cash runs short, buildings are sold (half price) and deeds mortgaged automatically; a player is out only when that is still not enough, and the creditor takes the rest. The last player left wins.
- **Cards** are shuffled per game; a card that moves you resolves where you land.
- **Trade**: the active player offers cash and deeds; the other player accepts or declines on the same screen. Deeds in a group with buildings cannot change hands.
- **End the game early** from the menu: the highest net worth wins.
- **Saved** on the device (localStorage, key `zeitown:v2`); the start screen offers Continue.
- **Look**: a printed board on warm paper — ink hairlines, flat district colours, square corners, no shadows or glass. The deed card is printed like one (colour header, rent table). Tokens are two-tone silhouettes printed in each seat's colour (eight colours). The start screen is the town price list.
- **Type**: Zilla Slab 600 for names, prices and titles, Libre Franklin 400/600 for the rest; both self-hosted (SIL OFL, from @fontsource). Picked from a rendered comparison of four pairings (Zilla Slab + Libre Franklin, Young Serif + Schibsted Grotesk, Rokkitt + Chivo, Josefin Sans + Alegreya Sans).
- **Phone**: the board fills the width with names hidden (a tap shows the deed), the dice sit in the middle of the board, the turn panel under it.
- **Keyboard**: R rolls or ends the turn, B buys, P passes. Tiles are buttons with full labels (name, price, owner, who stands there); the turn's buttons come before the tiles in tab order and keep focus as they change; trade and confirmations are native dialogs.
- **Copy**: no offline or "coming soon" claims, no brand names; Turkish town names written properly; City Hall / Belediye throughout; the log is stored as keys and translated when shown, so switching language translates the history too.
- **Stack**: React 19, TypeScript, Zustand, Vite. Removed Tailwind, i18next, ts-node, Google Fonts, Material Symbols and the remote image.
- **Weight**: 253 KB JS (82 KB gzip), 19 KB CSS, 106 KB fonts, 60 KB tokens, 68 KB sound; no request leaves the page's own origin.

## Not verified

- Real devices: checked in headless Chrome at 1440 × 900 and an emulated 390 × 844 phone, not on iOS Safari or Android.
- Screen readers: labels and roles were checked in the DOM, not with VoiceOver or NVDA.
