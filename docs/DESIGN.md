# ZeiTown: the design

A journey round 21 real towns of Turkey, made as a miniature on a table. You buy towns, raise them house by house and live off the visitors. The calendar ends the game, not exhaustion.

## The road

32 stops, counter-clockwise, so the side in front of you runs from left to right.

| Side | Corner | Stops |
|---|---|---|
| 1 | The Square (Meydan) | Safranbolu · Alaçatı · Göreme · **Ayvalık harbour** · Assos · Bodrum · Amasra |
| 2 | Tea Garden (Çay Bahçesi) | Ürgüp · Cumalıkızık · board · **Taşucu harbour** · Mardin · Kızkalesi · Ayder |
| 3 | Craftsmen's Inn (Ustalar Hanı) | Harran · Kaş · board · **Van harbour** · Pamukkale · Çamlıhemşin · Alanya |
| 4 | Bus Station (Otogar) | Göynük · Midyat · board · **Sinop harbour** · Uçhisar · Selçuk · Uzungöl |

**Families are what a town is built of**, and that is also their colour and their touch. They are strewn over the road, not laid in blocks, so every side looks different and no side is the dangerous one.

| Family | Towns | Price |
|---|---|---|
| Highland (Yayla) | Çamlıhemşin, Ayder, Uzungöl | 100–120 |
| Stone (Taş) | Harran, Midyat, Mardin | 130–150 |
| Timber (Ahşap) | Cumalıkızık, Safranbolu, Göynük | 150–160 |
| Rock (Kaya) | Ürgüp, Uçhisar, Göreme | 190–210 |
| Marble (Mermer) | Assos, Pamukkale, Selçuk | 220–230 |
| Castle (Kale) | Amasra, Kızkalesi, Alanya | 240–260 |
| White (Badana) | Kaş, Alaçatı, Bodrum | 270–300 |

Money is the *akçe*. All numbers are in `RULES`, `src/town/rules.ts`.

## A turn

1. **Throw.** The dice lie there and the stop is shown with what it would cost.
2. **Walk**, or give a glass of tea to go one step more or one less.
3. **The stop.** Free: buy it or leave it. Somebody's: pay. Harbour: also take the ferry to any other harbour for 30 (the sea does not pass the square, so no allowance). Board: read the notice.
4. **Your affairs**, as long as you like: build, sell, pawn, redeem, trade, invite the market. Then hand over.

Corners never punish. The square pays 150 whenever you reach or pass it, the tea garden pours a glass, the inn builds one house at half price, the bus station sells a ticket (80) to any town or harbour. There is no prison and no lost turn except "snowed in", one notice of 17.

**Building.** Two towns of a family carry up to two houses each; the whole family three and then the landmark. Rents: 12 % of the price bare (twice that for a whole family), 45 / 90 / 140 % with houses, 200 % with the landmark. A house costs half the price of the town, a landmark 90 %.

**Debts.** Short of cash, *you* choose what to pawn or sell, or let the game choose the least painful way. Only a debt higher than everything you own puts you out.

## What is our own

- **The market.** In Turkish towns the market comes on a fixed day. Seven families, seven days: each day one family has the market and its rents double. The calendar for the week lies open, so it decides where to build, when, and which step to avoid. For a glass of tea you may invite tomorrow's market to a family you own a town in, for your own rents or to pull it away from somebody's landmark.
- **Tea.** At most three glasses. One bends a throw by a step, or invites the market.
- **The ferry.** Half the road skipped, against half an allowance lost.
- **İmece.** On the first day of each week the village lends a hand to whoever has least: 150 and a glass of tea.

## Length

Four weeks with 4 or 5 players, 5 with three, 6 with two, 3 with six to eight. Whoever is worth most at the end wins. The short game is 2 weeks (3 for two or three players), and everybody starts with two towns at half price.

At 15 to 20 seconds a turn, the 110 turns of four players make about 28 to 37 minutes, the short game about 14 to 19. The seconds are an assumption until people have played it.

## Computer players

One way of judging a position, four temperaments: the **trader** asks for a deal nearly every turn and is content with little; the **builder** puts everything into houses; the **careful** one keeps cash for the worst rent ahead; the **daring** one pawns a deed to buy another. They see only what is on the table.

## Balance

`npm run sim` (3,000 games per line, computer players of random temperament, 31 December 2026).

| | turns, median | wins by seat | out | leader at half-time wins |
|---|---|---|---|---|
| 2 players | 84 | 52 / 48 % | 0.05 | 56 % |
| 3 | 104 | 36 / 34 / 30 % | 0.36 | 55 % |
| 4 | 110 | 27 / 27 / 23 / 23 % | 0.74 | 60 % |
| 6 | 119 | 19 / 18 / 16 / 16 / 17 / 15 % | 1.5 | 53 % |
| 8 | 153 | 9 to 14 % | 2.9 | 53 % |
| 4, short | 56 | 23 / 25 / 26 / 26 % | 0.23 | 56 % |

Later seats start with a little more cash (12 a seat with 3 to 5 players, more above); without it the first of eight won 17 %.

Four players, holding a whole family at the end, then winning: marble 47, rock 48, timber 45, highland 43, stone 43, castle 46, white 51 %; three harbours 44 %. No family is a trap and none decides the game.

Temperaments with four players: careful 24, trader 24, daring 26, builder 26 %.

**Do the own rules matter?** Four equal players, one goes without: without tea steps 18 % wins (25 would be even), without the ferry 23 %, without any of tea, ferry and invitation 12 %. The invitation by itself gains the computer players nothing (28 % without it): they spend the glass where a step would often have been worth more. For stage 2: teach them better, or make it worth more.

## The look

A small town on a table at night, one warm lamp. Every surface is something one wants to touch: oiled walnut, glazed clay, plaster, tuff, felt, brass, enamel.

- **A town for sale is unglazed clay.** Buying it fires the glaze: colour runs over the plot, lamps go on, the brass flag goes in. Houses click into sockets that are there from the start. The landmark is an event.
- **Name plates are enamel**, like the street signs and house numbers of Turkish towns: cobalt, convex, white letters, two brass screws. Once a town is owned, its sign says what a visitor pays today.
- **The camera goes with the figure** round the table, so whoever moves is always in front.
- **The dice fall first in physics, then in meaning:** the throw is computed ahead, and the die is turned before it leaves the hand so that it comes to rest on the number the rules have drawn.
- **The mark** is a porcelain die that lives under a Safranbolu roof: five pips, five windows, one of them lit. The app icon sets it on an enamel plate.
- **The sea** in the middle is carved in scales of waves and glazed.
- **The market** is a stall with a striped awning in each town of today's family; at a new day the stalls move on.
- **Nothing important on one press:** a deed is stamped by holding the button; assistive tools press twice.
- **Figures** are carved or glazed, each walks in its own way.

Type: Zeigarn Bold for names and big words, Zeigarn Text for everything one reads.
