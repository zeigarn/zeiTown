import { MINDS, play, think } from "./minds";
import * as R from "./rules";

/** A generator with a seed, so every game can be played again. */
export const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** One whole game between computer players; seat number `plain` goes `without` some of tea, ferry and market. Throws if anybody ever makes a move the rules refuse. */
export function playGame(seed: number, players: number, length: R.Length, minds?: string[], after?: (g: R.Game, move: string) => void, plain = -1, without = "tea ferry market") {
  const rng = seeded(seed);
  const names = Object.keys(MINDS);
  const seats = Array.from({ length: players }, (_, i) => ({ name: `P${i + 1}`, figure: "dog", mind: minds?.[i] ?? names[Math.floor(rng() * names.length)] }));
  let g = R.newGame(seats, length, rng);
  let turns = 0;
  let asked = 0;
  while (g.stage !== "over") {
    let m = think(g, rng, asked);
    // A player who never touches tea, ferry or market: what are they worth?
    if (g.turn === plain) m = m.do === "go" && without.includes("tea") ? { do: "go", nudge: 0 } : m.do === "ferry" && without.includes("ferry") ? { do: "decline" } : m.do === "invite" && without.includes("market") ? think({ ...g, invited: true }, rng, asked) : m.do === "offer" && without.includes("trade") ? { do: "end" } : m;
    if (m.do === "roll") turns += 1;
    asked = m.do === "offer" ? asked + 1 : m.do === "end" ? 0 : asked;
    const next = play(g, m, rng);
    if (next === g && m.do !== "offer") throw new Error(`stuck: seed ${seed}, ${g.stage}, ${JSON.stringify(m)}`);
    after?.(next, next === g ? "refused" : m.do);
    g = next;
  }
  return { g, turns };
}
