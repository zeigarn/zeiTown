// Who sits at the table, and the colours of the town families: values shared by the screens.
import type { Family } from "../town/board";
import { MINDS } from "../town/minds";
import * as R from "../town/rules";
import type { FigureId } from "./figures";
import type { Words } from "./words";

export const FAMILY_COLOUR: Record<Family, string> = { timber: "#6b3f24", white: "#1f5f8f", rock: "#a85a35", stone: "#8f6420", marble: "#3f6f68", castle: "#2c5675", highland: "#40602b" };

export interface Seat { figure: FigureId; name: string; mind: boolean }
export const FIRST: Seat[] = [{ figure: "kangal", name: "", mind: false }, { figure: "frog", name: "", mind: true }, { figure: "bear", name: "", mind: true }];

/** Names are told apart by the game, so no two may be alike. */
export function seatsOf(seats: Seat[], w: Words, rnd: () => number): R.Seat[] {
  const taken = new Set<string>();
  const minds = Object.keys(MINDS);
  const from = Math.floor(rnd() * minds.length);
  return seats.map((s, i) => {
    const base = s.name.trim().replace(/\s+/g, " ").slice(0, 14) || w.figures[s.figure];
    let name = base;
    for (let k = 2; taken.has(name); k += 1) name = `${base} ${k}`;
    taken.add(name);
    return { name, figure: s.figure, mind: s.mind ? minds[(from + i) % minds.length] : null };
  });
}
