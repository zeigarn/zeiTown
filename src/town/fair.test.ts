import { describe, expect, it } from "vitest";
import type { Length } from "./rules";
import { playGame } from "./selfplay";

/** Many whole games between computer players. Five standard deviations are allowed, so luck alone does not fail it. */
const wins = (players: number, length: Length, games: number) => {
  const seat = Array.from({ length: players }, () => 0);
  let most = 0;
  for (let s = 1; s <= games; s += 1) {
    const { g, turns } = playGame(s * 7919, players, length);
    most = Math.max(most, turns);
    expect(g.stage).toBe("over");
    expect(g.bank + g.players.reduce((n, p) => n + p.cash, 0)).toBe(0);
    for (const w of g.winners) seat[g.players.findIndex((p) => p.id === w)] += 1 / g.winners.length;
  }
  return { seat, most };
};

describe("many whole games", () => {
  for (const [players, length] of [[2, "full"], [3, "full"], [4, "full"], [6, "full"], [8, "full"], [2, "short"], [4, "short"], [8, "short"]] as [number, Length][])
    it(`${players} players, ${length}: every game ends, and no seat is the better one`, () => {
      const games = 500;
      const { seat, most } = wins(players, length, games);
      const even = games / players;
      const luck = 5 * Math.sqrt(games * (1 / players) * (1 - 1 / players));
      for (const s of seat) expect(Math.abs(s - even)).toBeLessThan(luck);
      expect(most).toBeLessThan(400);
    }, 120000);
});
