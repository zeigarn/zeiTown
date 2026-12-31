import { describe, expect, it } from "vitest";
import type { Length } from "./rules";
import { playGame } from "./selfplay";

/** Many whole games between computer players. The seeds are fixed, so the answer is always the same: no seat may be more than 4 points of a hundred off. */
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
      const games = 1500;
      const { seat, most } = wins(players, length, games);
      for (const s of seat) expect(Math.abs(s / games - 1 / players) * 100).toBeLessThan(4);
      expect(most).toBeLessThan(400);
    }, 120000);
});
