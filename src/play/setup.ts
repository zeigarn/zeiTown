// Two rounds in the middle of a game, on the finished side of the table. The throws are laid down here, so that
// everybody who tries the slice gets to buy a town; `?free` leaves everything to luck.
import { WEEK } from "../town/board";
import * as R from "../town/rules";
import { rngFrom } from "./rng";
import type { Words } from "./words";

export const THROWS: [number, number][] = [[1, 2], [1, 1], [1, 3], [2, 1]];
export function midGame(w: Words): R.Game {
  const g = R.newGame([{ name: w.figures.kangal, figure: "kangal" }, { name: w.figures.frog, figure: "frog", mind: "careful" }], "short", rngFrom(3));
  const [you, frog] = g.players;
  for (const d of Object.values(g.deeds)) Object.assign(d, { owner: null, level: 0, pawned: false });
  const give = (owner: string, deeds: Record<string, number>) => { for (const [id, level] of Object.entries(deeds)) Object.assign(g.deeds[id], { owner, level }); };
  give(you.id, { alacati: 4, bodrum: 2, kas: 2, urgup: 0, uchisar: 0 });
  give(frog.id, { safranbolu: 3, cumalikizik: 2, goynuk: 2, assos: 2, selcuk: 2, pamukkale: 1, ayvalik: 0 });
  Object.assign(you, { cash: 940, tea: 2, pos: 0 });
  Object.assign(frog, { cash: 1180, tea: 0, pos: 1 });
  g.bank = -(you.cash + frog.cash);
  g.day = 9;
  const i = WEEK.indexOf("rock");
  g.calendar = WEEK.map((_, k) => WEEK[(i + k) % 7]);
  g.log = [];
  return g;
}
